import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_MAASHITLA_URL, MAASHITLA_LIST_URL, maashitla, parseCheck, parseDirectory } from './maashitla.js'

const response = (status, body) => ({ status, ok: status >= 200 && status < 300, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) })

describe('parseCheck', () => {
  it('maps a record and treats {} or a null name as no record', () => {
    expect(parseCheck({ name: 'JANE DOE', shares_applied: 1200, shares_allotted: 0 })).toEqual([
      { Name: 'JANE DOE', App_Shares: '1200', All_Shares: '0' },
    ])
    expect(parseCheck({})).toEqual([])
    expect(parseCheck({ name: null })).toEqual([])
  })

  it('omits missing share counts instead of guessing', () => {
    expect(parseCheck({ name: 'JANE' })).toEqual([{ Name: 'JANE' }])
  })
})

describe('parseDirectory', () => {
  it('lists companies by slug, newest first', () => {
    const companies = [
      { company_name: 'Old Co', company_slug: 'old-co', created_at: '2026-01-01T00:00:00Z' },
      { company_name: 'New  Co', company_slug: 'new-co', created_at: '2026-11-01T00:00:00Z' },
      { company_name: 'No slug' },
    ]
    expect(parseDirectory({ companies })).toEqual([
      { clientId: 'new-co', name: 'New Co' },
      { clientId: 'old-co', name: 'Old Co' },
    ])
  })

  it('rejects an unexpected shape', () => {
    expect(() => parseDirectory({})).toThrow(/unexpected format/)
  })
})

describe('maashitla.query', () => {
  it('GETs the check URL with the slug and PAN', async () => {
    const fetch = vi.fn(async () => response(200, { name: 'JANE', shares_applied: '100', shares_allotted: '100' }))
    await expect(maashitla.query({ pan: 'ABCDE1234F', clientId: 'acme-ltd' }, { fetch })).resolves.toHaveLength(1)
    expect(fetch.mock.calls[0][0]).toBe(`${DEFAULT_MAASHITLA_URL}/acme-ltd?pan=ABCDE1234F`)
    expect(fetch.mock.calls[0][1].method).toBe('GET')
  })

  it('treats 404 as no record and maps other errors', async () => {
    await expect(maashitla.query({ pan: 'ABCDE1234F', clientId: 'x' }, { fetch: async () => response(404, '') })).resolves.toEqual([])
    await expect(maashitla.query({ pan: 'ABCDE1234F', clientId: 'x' }, { fetch: async () => response(503, '') })).rejects.toMatchObject({
      kind: 'server',
    })
  })
})

describe('maashitla.listIpos', () => {
  it('reads the company directory', async () => {
    const fetch = vi.fn(async () => response(200, { companies: [{ company_name: 'Acme', company_slug: 'acme' }] }))
    await expect(maashitla.listIpos({ fetch })).resolves.toEqual([{ clientId: 'acme', name: 'Acme' }])
    expect(fetch.mock.calls[0][0]).toBe(MAASHITLA_LIST_URL)
  })
})
