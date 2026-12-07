import { errorForStatus, malformed } from './errors.js'

/*
 * Maashitla Securities contract, as used by https://maashitla.com/allotment-status/public-issues
 * (read from its JS bundle on 2026-12-07):
 *
 *   GET https://z1dpqsxxrj.execute-api.ap-south-1.amazonaws.com/prod/check/<company_slug>?pan=<PAN>
 *   200 -> { name, shares_applied, shares_allotted }   (or {} / name null: no record)
 *   404 -> no record
 *
 *   GET https://api.maashitla.com/api/company-directory
 *   200 -> { companies: [ { company_name, company_slug, created_at, … } ] }
 *
 * Both send CORS headers that allow other origins, and there is no token or
 * CAPTCHA. IPOs are identified by their slug, not a number.
 */
export const DEFAULT_MAASHITLA_URL = 'https://z1dpqsxxrj.execute-api.ap-south-1.amazonaws.com/prod/check'
export const MAASHITLA_LIST_URL = 'https://api.maashitla.com/api/company-directory'

function present(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

export function parseCheck(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw malformed()
  if (!present(body.name)) return []
  const record = { Name: String(body.name).trim() }
  if (present(body.shares_applied)) record.App_Shares = String(body.shares_applied).trim()
  if (present(body.shares_allotted)) record.All_Shares = String(body.shares_allotted).trim()
  return [record]
}

// Newest first, like the official page.
export function parseDirectory(body) {
  const companies = Array.isArray(body?.companies) ? body.companies : null
  if (!companies) throw malformed()
  const time = (value) => {
    const t = value ? Date.parse(value) : NaN
    return Number.isNaN(t) ? -Infinity : t
  }
  return [...companies]
    .filter((c) => typeof c?.company_slug === 'string' && c.company_slug && typeof c.company_name === 'string' && c.company_name.trim())
    .sort((a, b) => time(b.created_at) - time(a.created_at) || a.company_name.localeCompare(b.company_name))
    .map((c) => ({ clientId: c.company_slug, name: c.company_name.replace(/\s+/g, ' ').trim() }))
}

async function readJson(response) {
  const text = await response.text()
  if (!response.ok) throw errorForStatus(response.status)
  if (!text.trim()) return {}
  try {
    return JSON.parse(text)
  } catch {
    throw malformed()
  }
}

export const maashitla = {
  id: 'maashitla',
  name: 'Maashitla Securities',
  officialUrl: 'https://maashitla.com/allotment-status/public-issues',
  defaultUrl: DEFAULT_MAASHITLA_URL,
  browserDirect: true,
  ipos: [],

  async query({ pan, clientId }, { url = DEFAULT_MAASHITLA_URL, fetch, signal }) {
    const response = await fetch(`${url.replace(/\/+$/, '')}/${encodeURIComponent(clientId)}?${new URLSearchParams({ pan })}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      signal,
    })
    if (response.status === 404) return []
    return parseCheck(await readJson(response))
  },

  async listIpos({ fetch, signal, listUrl = MAASHITLA_LIST_URL }) {
    const response = await fetch(listUrl, { method: 'GET', headers: { Accept: 'application/json' }, cache: 'no-store', signal })
    return parseDirectory(await readJson(response))
  },
}
