import { IpoApiError, errorForStatus, malformed } from './errors.js'
import { cookieHeader, readHiddenInput, readRecordTables, readSelectOptions, textOf } from './html.js'

/*
 * Skyline Financial Services contract, as used by https://www.skylinerta.com/ipo.php
 * (read from the page on 2026-12-07). A plain HTML form in two steps:
 *
 *   1. POST display_application.php   company=<id>
 *      -> search form with a session cookie and a hidden csrf_token
 *   2. POST display_application.php   client_id, application_no, pan,
 *                                     csrf_token, company, action=search
 *      -> HTML: "No record found." or the application details
 *
 * No CAPTCHA. No CORS headers, so it only works server-side (the /api routes).
 * IPO list: the <select name="company"> on ipo.php.
 *
 * Unverified: the layout of a page with a real record. Results are read from
 * its table(s) by column/row label (see readRecordTables).
 */
export const DEFAULT_SKYLINE_URL = 'https://www.skylinerta.com/display_application.php'
export const SKYLINE_PAGE_URL = 'https://www.skylinerta.com/ipo.php'

const FORM = 'application/x-www-form-urlencoded'
const NO_RECORD = /no record found|no records? (?:were )?found|could not find any application/i

export function parseResultPage(html) {
  const text = textOf(html)
  if (NO_RECORD.test(text)) return []
  const records = readRecordTables(html)
  if (records.length) return records
  const message = /(invalid[^.]{0,120}\.|please [^.]{0,120}\.)/i.exec(text)?.[1]
  if (message) throw new IpoApiError('registrar', `The registrar says: ${message}`)
  throw malformed()
}

async function post(url, body, { fetch, signal, cookie }) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': FORM, Accept: 'text/html', ...(cookie ? { Cookie: cookie } : {}) },
    body: new URLSearchParams(body).toString(),
    cache: 'no-store',
    signal,
  })
  const html = await response.text()
  if (!response.ok) throw errorForStatus(response.status)
  return { html, cookie: cookieHeader(response, cookie) }
}

export const skyline = {
  id: 'skyline',
  name: 'Skyline Financial Services',
  officialUrl: SKYLINE_PAGE_URL,
  defaultUrl: DEFAULT_SKYLINE_URL,
  browserDirect: false,
  ipos: [],

  async query({ pan, clientId }, { url = DEFAULT_SKYLINE_URL, fetch, signal }) {
    const step1 = await post(url, { company: clientId }, { fetch, signal })
    const csrf = readHiddenInput(step1.html, 'csrf_token')
    if (!csrf) throw malformed()
    const step2 = await post(
      url,
      { client_id: '', application_no: '', pan, csrf_token: csrf, company: clientId, action: 'search' },
      { fetch, signal, cookie: step1.cookie },
    )
    return parseResultPage(step2.html)
  },

  async listIpos({ fetch, signal, pageUrl = SKYLINE_PAGE_URL }) {
    const response = await fetch(pageUrl, { method: 'GET', headers: { Accept: 'text/html' }, cache: 'no-store', signal })
    const html = await response.text()
    if (!response.ok) throw errorForStatus(response.status)
    const ipos = readSelectOptions(html, 'company')
    if (!ipos.length) throw malformed()
    return ipos
  },
}
