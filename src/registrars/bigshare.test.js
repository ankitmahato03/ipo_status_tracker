import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_BIGSHARE_PAGE_URL, DEFAULT_BIGSHARE_URL, bigshare, extractIpoList, parseResult } from './bigshare.js'

const HEADINGS = { H_APPLICATION_NO: 'Application No', H_DPID: 'DP ID/CL ID or Folio', H_Name: 'NAME', H_APPLIED: 'Applied', H_ALLOTED: 'Alloted' }

const NOT_FOUND = {
  __type: 'Data+Company',
  APPLICATION_NO: '',
  DPID: 'No data found',
  Name: '',
  APPLIED: '',
  ALLOTED: '',
  ...HEADINGS,
  Status: 'NOTFOUND',
  Message: 'No data found',
  MatchCount: 0,
  Records: [],
}

const ONE = {
  APPLICATION_NO: '1234567',
  DPID: '1203320000000001',
  Name: 'JANE DOE',
  APPLIED: '1600',
  ALLOTED: '0',
  ...HEADINGS,
  Status: 'OK',
  Message: '',
  MatchCount: 1,
  Records: [],
}

function response(status, body) {
  return { status, ok: status >= 200 && status < 300, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) }
}

describe('parseResult', () => {
  it('maps a single match to app fields', () => {
    expect(parseResult(ONE)).toEqual([
      { Appln_No: '1234567', DP_CLID: '1203320000000001', Name: 'JANE DOE', App_Shares: '1600', All_Shares: '0' },
    ])
  })

  it('returns every record when there are several matches', () => {
    const records = [
      { APPLICATION_NO: '1', DPID: 'a', Name: 'JANE', APPLIED: '1600', ALLOTED: '0' },
      { APPLICATION_NO: '2', DPID: 'b', Name: 'JANE', APPLIED: '1600', ALLOTED: '1600' },
    ]
    expect(parseResult({ ...ONE, MatchCount: 2, Records: records }).map((r) => r.Appln_No)).toEqual(['1', '2'])
  })

  it('treats NOTFOUND as no record', () => {
    expect(parseResult(NOT_FOUND)).toEqual([])
  })

  it('maps RATELIMIT and WARMING to retryable errors', () => {
    expect(() => parseResult({ Status: 'RATELIMIT', Message: 'Slow down' })).toThrow(expect.objectContaining({ kind: 'rate_limited' }))
    expect(() => parseResult({ Status: 'WARMING', Message: 'Starting' })).toThrow(expect.objectContaining({ kind: 'server' }))
  })

  it('surfaces other registrar messages', () => {
    expect(() => parseResult({ Status: 'INVALID', Message: 'Invalid company' })).toThrow(/Invalid company/)
    expect(() => parseResult({ ...ONE, Status: undefined, DPID: 'Please Enter Valid Pan No' })).toThrow(/Valid Pan No/)
  })

  it('rejects a missing d', () => {
    expect(() => parseResult(undefined)).toThrow(/unexpected format/)
  })
})

describe('extractIpoList', () => {
  it('reads open IPOs and skips the placeholder and commented-out ones', () => {
    const html = `<select id="ddlCompany">
      <option>--Select Company--</option>
      <option value="9056">MONOMARK ENGINEERING (INDIA) LIMITED</option>
      <option value="9055">MATANGI  RUBBER &amp; CO</option>
      <!--<option value="610">ANTALA INDUSTRIES LIMITED</option>
      <option value="609">CARVER ROBOWELD LIMITED</option>
      <option value="9049">JINDAL SUPREME (INDIA) LIMITED</option>-->
    </select>
    <select id="ddllang"><option value="1">ENGLISH</option></select>`
    expect(extractIpoList(html)).toEqual([
      { clientId: '9056', name: 'MONOMARK ENGINEERING (INDIA) LIMITED' },
      { clientId: '9055', name: 'MATANGI RUBBER & CO' },
    ])
  })

  it('returns nothing when the select is missing', () => {
    expect(extractIpoList('<html></html>')).toEqual([])
  })
})

describe('bigshare.query', () => {
  it('posts a PAN search to the page method', async () => {
    const fetch = vi.fn(async () => response(200, { d: ONE }))
    const records = await bigshare.query({ pan: 'ABCDE1234F', clientId: '9056' }, { fetch })

    expect(records).toHaveLength(1)
    const [[url, init]] = fetch.mock.calls
    expect(url).toBe(DEFAULT_BIGSHARE_URL)
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({
      Applicationno: '',
      Company: '9056',
      SelectionType: 'PN',
      PanNo: 'ABCDE1234F',
      txtcsdl: '',
      txtDPID: '',
      txtClId: '',
      ddlType: '0',
      lang: 'en',
    })
  })

  it('maps HTTP errors', async () => {
    const fetch = vi.fn(async () => response(429, ''))
    await expect(bigshare.query({ pan: 'ABCDE1234F', clientId: '1' }, { fetch })).rejects.toMatchObject({ kind: 'rate_limited' })
  })

  it('flags a non-JSON body', async () => {
    const fetch = vi.fn(async () => response(200, '<html>error</html>'))
    await expect(bigshare.query({ pan: 'ABCDE1234F', clientId: '1' }, { fetch })).rejects.toMatchObject({ kind: 'malformed' })
  })
})

describe('bigshare.listIpos', () => {
  it('reads the list from the status page', async () => {
    const fetch = vi.fn(async () => response(200, '<select id="ddlCompany"><option value="9056">MONOMARK</option></select>'))
    await expect(bigshare.listIpos({ fetch })).resolves.toEqual([{ clientId: '9056', name: 'MONOMARK' }])
    expect(fetch.mock.calls[0][0]).toBe(DEFAULT_BIGSHARE_PAGE_URL)
  })

  it('fails when the page has no IPOs', async () => {
    const fetch = vi.fn(async () => response(200, '<html></html>'))
    await expect(bigshare.listIpos({ fetch })).rejects.toMatchObject({ kind: 'malformed' })
  })
})
