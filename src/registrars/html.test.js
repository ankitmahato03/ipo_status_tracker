import { describe, expect, it } from 'vitest'
import { cookieHeader, fieldForLabel, readHiddenInput, readRecordTables, readSelectOptions, textOf } from './html.js'

describe('textOf', () => {
  it('drops tags, scripts and comments and decodes entities', () => {
    expect(textOf('<p>A &amp; B<script>x()</script><!-- c --> <b>C</b>&nbsp;</p>')).toBe('A & B C')
  })
})

describe('readSelectOptions', () => {
  it('reads options by id or name, skipping placeholders and comments', () => {
    const html = `<select name="company" id="company">
      <option value="">Select Company</option>
      <OPTION value="4573" >BLACK OPAL CONSULTANTS LIMITED</OPTION>
      <!-- <option value="1">OLD</option> -->
      <option value=2>BIO &amp; MEDICA</option>
    </select>`
    expect(readSelectOptions(html, 'company')).toEqual([
      { clientId: '4573', name: 'BLACK OPAL CONSULTANTS LIMITED' },
      { clientId: '2', name: 'BIO & MEDICA' },
    ])
    expect(readSelectOptions(html, 'other')).toEqual([])
  })
})

describe('readHiddenInput', () => {
  it('finds a hidden input regardless of attribute order', () => {
    expect(readHiddenInput('<input type="hidden" value="abc" name="csrf_token" id="x">', 'csrf_token')).toBe('abc')
    expect(readHiddenInput('<input name="other" value="1">', 'csrf_token')).toBeNull()
  })
})

describe('cookieHeader', () => {
  it('merges new cookies over previous ones', () => {
    const headers = new Headers()
    headers.append('set-cookie', 'PHPSESSID=new; path=/; HttpOnly')
    headers.append('set-cookie', 'b=2; path=/')
    expect(cookieHeader({ headers }, 'PHPSESSID=old; a=1')).toBe('PHPSESSID=new; a=1; b=2')
  })
})

describe('fieldForLabel', () => {
  it('maps common registrar labels', () => {
    expect(fieldForLabel('Application No.')).toBe('Appln_No')
    expect(fieldForLabel('Name of Applicant')).toBe('Name')
    expect(fieldForLabel('Shares Applied')).toBe('App_Shares')
    expect(fieldForLabel('Applied')).toBe('App_Shares')
    expect(fieldForLabel('Shares Allotted:')).toBe('All_Shares')
    expect(fieldForLabel('DPID/Client ID')).toBe('DP_CLID')
    expect(fieldForLabel('PAN')).toBe('Pan_No')
    expect(fieldForLabel('Category')).toBe('category')
    expect(fieldForLabel('Refund Amount')).toBe('Refund Amount')
  })
})

describe('readRecordTables', () => {
  it('reads a header row plus one row per application', () => {
    const html = `<table><tr><th>Application No</th><th>Name</th><th>Shares Applied</th><th>Shares Allotted</th></tr>
      <tr><td>101</td><td>JANE</td><td>1200</td><td>0</td></tr>
      <tr><td>102</td><td>JANE</td><td>1200</td><td>1200</td></tr></table>`
    expect(readRecordTables(html)).toEqual([
      { Appln_No: '101', Name: 'JANE', App_Shares: '1200', All_Shares: '0' },
      { Appln_No: '102', Name: 'JANE', App_Shares: '1200', All_Shares: '1200' },
    ])
  })

  it('reads label/value rows as one application', () => {
    const html = '<table><tr><td>Name</td><td>JANE</td></tr><tr><td>Shares Allotted</td><td>600</td></tr></table>'
    expect(readRecordTables(html)).toEqual([{ Name: 'JANE', All_Shares: '600' }])
  })

  it('ignores layout tables', () => {
    expect(readRecordTables('<table><tr><td>Home</td><td>About</td></tr><tr><td>Contact</td><td>FAQ</td></tr></table>')).toEqual([])
  })
})
