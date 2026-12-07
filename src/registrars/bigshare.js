import { IpoApiError, errorForStatus, malformed } from './errors.js'
import { readSelectOptions } from './html.js'

/*
 * Bigshare Services contract, as used by https://ipo.bigshareonline.com/IPO_Status.html
 * (read from that page's inline script on 2026-12-07). One ASP.NET page method:
 *
 *   POST https://ipo.bigshareonline.com/Data.aspx/FetchIpodetails
 *     { Applicationno: "", Company: <IPO id>, SelectionType: "PN", PanNo: <PAN>,
 *       txtcsdl: "", txtDPID: "", txtClId: "", ddlType: "0", lang: "en" }
 *   -> { "d": { Status, Message, MatchCount, Records: [...],
 *               APPLICATION_NO, DPID, Name, APPLIED, ALLOTED, H_… (headings) } }
 *
 *   Status "OK"        record found; the top-level fields hold the first match and,
 *                      when MatchCount > 1, Records holds every match
 *   Status "NOTFOUND"  no record
 *   Status "RATELIMIT" / "WARMING" / anything else: Message explains
 *   HTTP 429 / 503     throttled or busy (Retry-After)
 *
 * No token, cookie or CAPTCHA, and no CORS headers, so browsers can't call it.
 *
 * Not usable: Bigshare answers HTTP 403 to every request that doesn't come from a
 * web browser (tested 2026-12-07), and this app does not disguise itself as one.
 * So Bigshare is marked manual and users are sent to its own page. The code below
 * is kept for when Bigshare allows server access; delete the manual line then.
 *
 * IPO list: there is no list endpoint. The status page hard-codes the IPOs as
 * <option>s of <select id="ddlCompany">, with closed IPOs commented out.
 */
export const DEFAULT_BIGSHARE_URL = 'https://ipo.bigshareonline.com/Data.aspx/FetchIpodetails'
export const DEFAULT_BIGSHARE_PAGE_URL = 'https://ipo.bigshareonline.com/IPO_Status.html'

// Bigshare field -> app field. Headings (H_…) and status fields are dropped.
const FIELD_MAP = { APPLICATION_NO: 'Appln_No', DPID: 'DP_CLID', Name: 'Name', APPLIED: 'App_Shares', ALLOTED: 'All_Shares' }

// Snapshot of the status page on 2026-12-07, used only if the live list can't load.
const IPOS = [
  { clientId: '9056', name: 'MONOMARK ENGINEERING (INDIA) LIMITED' },
  { clientId: '9055', name: 'MATANGI RUBBER LIMITED' },
]

function toAppRecord(row) {
  const record = {}
  for (const [from, to] of Object.entries(FIELD_MAP)) {
    if (row?.[from] !== undefined && row[from] !== null) record[to] = String(row[from]).trim()
  }
  return record
}

// Turns the page method's "d" object into records, or throws the registrar's message.
export function parseResult(d) {
  if (d === null || typeof d !== 'object' || Array.isArray(d)) throw malformed()
  const status = String(d.Status ?? '').toUpperCase()
  const message = String(d.Message ?? '').trim()

  if (status === 'NOTFOUND') return []
  if (status === 'RATELIMIT') {
    throw new IpoApiError('rate_limited', message || 'Too many requests. Please wait a minute and try again.')
  }
  if (status === 'WARMING') {
    throw new IpoApiError('server', message || 'The registrar’s service is starting up. Please try again shortly.')
  }
  if (status && status !== 'OK') throw new IpoApiError('registrar', `The registrar says: ${message || status}`)

  // Older responses carried validation errors in DPID instead of a Status.
  if (/^Please Enter Valid/i.test(String(d.DPID ?? ''))) throw new IpoApiError('registrar', `The registrar says: ${d.DPID}`)

  const rows = Array.isArray(d.Records) && d.Records.length ? d.Records : [d]
  return rows.map(toAppRecord).filter((record) => record.Appln_No || record.Name)
}

// Reads the open IPOs from the status page's company <select>, skipping the
// commented-out ones and the "--Select Company--" placeholder.
export function extractIpoList(html) {
  return readSelectOptions(html, 'ddlCompany').filter((ipo) => /^\d{1,20}$/.test(ipo.clientId))
}

export const bigshare = {
  id: 'bigshare',
  name: 'Bigshare Services',
  officialUrl: DEFAULT_BIGSHARE_PAGE_URL,
  defaultUrl: DEFAULT_BIGSHARE_URL,
  browserDirect: false,
  manual: 'Bigshare blocks lookups from other websites, so its allotment status can only be checked on Bigshare’s own website.',
  ipos: IPOS,

  async query({ pan, clientId }, { url = DEFAULT_BIGSHARE_URL, fetch, signal }) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json' },
      body: JSON.stringify({
        Applicationno: '',
        Company: clientId,
        SelectionType: 'PN',
        PanNo: pan,
        txtcsdl: '',
        txtDPID: '',
        txtClId: '',
        ddlType: '0',
        lang: 'en',
      }),
      cache: 'no-store',
      signal,
    })
    const text = await response.text()
    if (!response.ok) throw errorForStatus(response.status)
    let d
    try {
      d = JSON.parse(text).d
    } catch {
      throw malformed()
    }
    return parseResult(d)
  },

  // Runs on the proxy only. The status page sits next to Data.aspx on the same host.
  async listIpos({ fetch, signal, pageUrl = DEFAULT_BIGSHARE_PAGE_URL }) {
    const response = await fetch(pageUrl, { method: 'GET', cache: 'no-store', signal })
    const html = await response.text()
    if (!response.ok) throw errorForStatus(response.status)
    const ipos = extractIpoList(html)
    if (!ipos.length) throw malformed()
    return ipos
  },
}
