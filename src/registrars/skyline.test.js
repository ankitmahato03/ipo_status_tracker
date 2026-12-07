import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_SKYLINE_URL, SKYLINE_PAGE_URL, parseResultPage, skyline } from './skyline.js'

function response(status, html, cookies = []) {
  const headers = new Headers()
  for (const c of cookies) headers.append('set-cookie', c)
  return { status, ok: status >= 200 && status < 300, headers, text: async () => html }
}

const SEARCH_FORM = `<form name="display_application">
  <input type="text" name="pan">
  <input type="hidden" name="csrf_token" id="csrf_token" value="tok123">
  <input type="hidden" name="company" value="4573">
</form>`

const NO_RECORD = '<div class="alert">No record found. We could not find any application matching the details entered.</div>'

const FOUND = `<table><tr><th>Application No</th><th>Name</th><th>DPID/Client ID</th><th>Shares Applied</th><th>Shares Allotted</th></tr>
  <tr><td>9001</td><td>JANE DOE</td><td>1203320000000001</td><td>1600</td><td>1600</td></tr></table>`

describe('parseResultPage', () => {
  it('reads "No record found" as no record', () => {
    expect(parseResultPage(NO_RECORD)).toEqual([])
  })

  it('reads a result table', () => {
    expect(parseResultPage(FOUND)).toEqual([
      { Appln_No: '9001', Name: 'JANE DOE', DP_CLID: '1203320000000001', App_Shares: '1600', All_Shares: '1600' },
    ])
  })

  it('flags a page it does not understand', () => {
    expect(() => parseResultPage('<html><body>Maintenance</body></html>')).toThrow(/unexpected format/)
  })
})

describe('skyline.query', () => {
  it('selects the company, then searches with the csrf token and session cookie', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(200, SEARCH_FORM, ['PHPSESSID=s1; path=/']))
      .mockResolvedValueOnce(response(200, NO_RECORD))
    await expect(skyline.query({ pan: 'ABCDE1234F', clientId: '4573' }, { fetch })).resolves.toEqual([])

    const [[url1, init1], [url2, init2]] = fetch.mock.calls
    expect(url1).toBe(DEFAULT_SKYLINE_URL)
    expect(new URLSearchParams(init1.body).get('company')).toBe('4573')
    expect(url2).toBe(DEFAULT_SKYLINE_URL)
    expect(init2.headers.Cookie).toBe('PHPSESSID=s1')
    expect(Object.fromEntries(new URLSearchParams(init2.body))).toEqual({
      client_id: '',
      application_no: '',
      pan: 'ABCDE1234F',
      csrf_token: 'tok123',
      company: '4573',
      action: 'search',
    })
  })

  it('flags a missing csrf token', async () => {
    const fetch = vi.fn(async () => response(200, '<html></html>'))
    await expect(skyline.query({ pan: 'ABCDE1234F', clientId: '1' }, { fetch })).rejects.toMatchObject({ kind: 'malformed' })
  })
})

describe('skyline.listIpos', () => {
  it('reads the company select on ipo.php', async () => {
    const html = '<select name="company" id="company"><option value="">Select Company</option><OPTION value="4573" >BLACK OPAL</OPTION></select>'
    const fetch = vi.fn(async () => response(200, html))
    await expect(skyline.listIpos({ fetch })).resolves.toEqual([{ clientId: '4573', name: 'BLACK OPAL' }])
    expect(fetch.mock.calls[0][0]).toBe(SKYLINE_PAGE_URL)
  })
})
