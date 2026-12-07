import { IpoApiError, errorForStatus, malformed } from './errors.js'
import { cookieHeader, readHiddenInput, readRecordTables, readSelectOptions, textOf } from './html.js'

/*
 * Purva Sharegistry contract, as used by https://www.purvashare.com/investor-service/ipo-query
 * (read from the page on 2026-12-07). A Django form:
 *
 *   1. GET  ipo-query  -> csrftoken cookie, hidden csrfmiddlewaretoken,
 *                         and the IPO list in <select name="company_id">
 *   2. POST ipo-query  csrfmiddlewaretoken, company_id, applicationNumber="", panNumber
 *                      (Django also requires the Referer header on HTTPS)
 *      -> HTML with the result
 *
 * No CAPTCHA. No CORS headers, so it only works server-side (the /api routes).
 *
 * Unverified: on 2026-12-07 Purva had no open IPOs, so the layout of a result
 * page could not be checked. Results are read from its table(s) by label.
 */
export const DEFAULT_PURVA_URL = 'https://www.purvashare.com/investor-service/ipo-query'

const NO_RECORD = /no (?:record|records|data|details|application)s? (?:were )?found|not found|does not exist/i

export function parseResultPage(html) {
  const records = readRecordTables(html)
  if (records.length) return records
  const text = textOf(html)
  if (NO_RECORD.test(text)) return []
  const message = /(invalid[^.]{0,120}\.|please enter[^.]{0,120}\.)/i.exec(text)?.[1]
  if (message) throw new IpoApiError('registrar', `The registrar says: ${message}`)
  throw malformed()
}

async function getPage(url, { fetch, signal }) {
  const response = await fetch(url, { method: 'GET', headers: { Accept: 'text/html' }, cache: 'no-store', signal })
  const html = await response.text()
  if (!response.ok) throw errorForStatus(response.status)
  return { html, cookie: cookieHeader(response) }
}

export const purva = {
  id: 'purva',
  name: 'Purva Sharegistry',
  officialUrl: DEFAULT_PURVA_URL,
  defaultUrl: DEFAULT_PURVA_URL,
  browserDirect: false,
  ipos: [],

  async query({ pan, clientId }, { url = DEFAULT_PURVA_URL, fetch, signal }) {
    const page = await getPage(url, { fetch, signal })
    const csrf = readHiddenInput(page.html, 'csrfmiddlewaretoken')
    if (!csrf) throw malformed()
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'text/html',
        Referer: url,
        ...(page.cookie ? { Cookie: page.cookie } : {}),
      },
      body: new URLSearchParams({ csrfmiddlewaretoken: csrf, company_id: clientId, applicationNumber: '', panNumber: pan }).toString(),
      cache: 'no-store',
      signal,
    })
    const html = await response.text()
    if (!response.ok) throw errorForStatus(response.status)
    return parseResultPage(html)
  },

  // An empty list is valid: Purva often has no open IPOs.
  async listIpos({ url = DEFAULT_PURVA_URL, fetch, signal }) {
    const { html } = await getPage(url, { fetch, signal })
    if (!/name=["']company_id["']/.test(html)) throw malformed()
    return readSelectOptions(html, 'company_id')
  },
}
