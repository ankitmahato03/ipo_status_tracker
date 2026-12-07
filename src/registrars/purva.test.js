import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_PURVA_URL, parseResultPage, purva } from './purva.js'

function response(status, html, cookies = []) {
  const headers = new Headers()
  for (const c of cookies) headers.append('set-cookie', c)
  return { status, ok: status >= 200 && status < 300, headers, text: async () => html }
}

const PAGE = `<form method='POST' id='ipo-query'>
  <input type="hidden" name="csrfmiddlewaretoken" value="mid123">
  <select name="company_id" id="company_id" required>
    <option value="" selected disabled>Choose a company...</option>
    <option value="77">ACME SME LIMITED</option>
  </select>
</form>`

describe('parseResultPage', () => {
  it('reads a result table, or no record', () => {
    const found = '<table><tr><td>Name</td><td>JANE</td></tr><tr><td>Shares Applied</td><td>1000</td></tr><tr><td>Shares Allotted</td><td>0</td></tr></table>'
    expect(parseResultPage(found)).toEqual([{ Name: 'JANE', App_Shares: '1000', All_Shares: '0' }])
    expect(parseResultPage(`${PAGE}<p>No record found</p>`)).toEqual([])
  })
})

describe('purva.query', () => {
  it('loads the form, then posts with the csrf token, cookie and Referer', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(response(200, PAGE, ['csrftoken=c1; Path=/; SameSite=Lax']))
      .mockResolvedValueOnce(response(200, '<p>No records found.</p>'))
    await expect(purva.query({ pan: 'ABCDE1234F', clientId: '77' }, { fetch })).resolves.toEqual([])

    const [, [url, init]] = fetch.mock.calls
    expect(url).toBe(DEFAULT_PURVA_URL)
    expect(init.method).toBe('POST')
    expect(init.headers).toMatchObject({ Cookie: 'csrftoken=c1', Referer: DEFAULT_PURVA_URL })
    expect(Object.fromEntries(new URLSearchParams(init.body))).toEqual({
      csrfmiddlewaretoken: 'mid123',
      company_id: '77',
      applicationNumber: '',
      panNumber: 'ABCDE1234F',
    })
  })
})

describe('purva.listIpos', () => {
  it('reads the company select, and an empty one is a valid empty list', async () => {
    await expect(purva.listIpos({ fetch: async () => response(200, PAGE) })).resolves.toEqual([{ clientId: '77', name: 'ACME SME LIMITED' }])
    const empty = '<select name="company_id"><option value="" selected disabled>Choose a company...</option></select>'
    await expect(purva.listIpos({ fetch: async () => response(200, empty) })).resolves.toEqual([])
  })

  it('flags a page without the form', async () => {
    await expect(purva.listIpos({ fetch: async () => response(200, '<html></html>') })).rejects.toMatchObject({ kind: 'malformed' })
  })
})
