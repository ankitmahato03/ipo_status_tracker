import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { createApiMiddleware, createRateLimiter, isAllowedOrigin } from './vite-plugin-api.js'

// Minimal stand-ins for Node's IncomingMessage / ServerResponse.
function request({ method = 'GET', url = '/', headers = {}, body } = {}) {
  const req = new EventEmitter()
  Object.assign(req, { method, url, headers: { host: 'localhost:5173', ...headers }, socket: { remoteAddress: '127.0.0.1' }, destroy() {} })
  queueMicrotask(() => {
    if (body !== undefined) req.emit('data', Buffer.from(body))
    req.emit('end')
  })
  return req
}

function response() {
  const res = { statusCode: 200, headers: {}, body: '' }
  res.setHeader = (name, value) => (res.headers[name.toLowerCase()] = value)
  res.end = (body) => {
    res.body = body
    res.done?.()
  }
  return res
}

async function call(middleware, req) {
  const res = response()
  const next = vi.fn()
  await new Promise((resolve) => {
    res.done = resolve
    middleware(req, res, () => {
      next()
      resolve()
    })
  })
  return { res, next, json: res.body ? JSON.parse(res.body) : null }
}

describe('createApiMiddleware', () => {
  const env = {}

  it('passes non-API requests on to Vite', async () => {
    const { next } = await call(createApiMiddleware(env), request({ url: '/faq/' }))
    expect(next).toHaveBeenCalled()
  })

  it('validates /api/ipo-status input and sets no-store', async () => {
    const req = request({ method: 'POST', url: '/api/ipo-status', headers: { 'content-type': 'application/json' }, body: '{"pan":"bad"}' })
    const { res, json } = await call(createApiMiddleware(env), req)
    expect(res.statusCode).toBe(400)
    expect(json.kind).toBe('validation')
    expect(res.headers['cache-control']).toBe('no-store')
  })

  it('rejects non-JSON, oversized and malformed bodies', async () => {
    const mw = createApiMiddleware(env)
    const post = (headers, body) => request({ method: 'POST', url: '/api/ipo-status', headers, body })
    expect((await call(mw, post({ 'content-type': 'text/plain' }, 'x'))).res.statusCode).toBe(415)
    expect((await call(mw, post({ 'content-type': 'application/json' }, 'x'.repeat(2000)))).res.statusCode).toBe(413)
    expect((await call(mw, post({ 'content-type': 'application/json' }, '{'))).res.statusCode).toBe(400)
  })

  it('serves a manual registrar’s IPO list without calling it', async () => {
    const { res, json } = await call(createApiMiddleware(env), request({ url: '/api/ipos?registrar=cameo' }))
    expect(res.statusCode).toBe(200)
    expect(json).toEqual({ data: [] })
  })

  it('blocks other sites', async () => {
    const req = request({ url: '/api/ipos?registrar=cameo', headers: { origin: 'https://evil.example' } })
    expect((await call(createApiMiddleware(env), req)).res.statusCode).toBe(403)
  })

  it('rate-limits per IP', async () => {
    const mw = createApiMiddleware({ RATE_LIMIT_PER_MINUTE: '1' })
    expect((await call(mw, request({ url: '/api/ipos?registrar=cameo' }))).res.statusCode).toBe(200)
    const { res } = await call(mw, request({ url: '/api/ipos?registrar=cameo' }))
    expect(res.statusCode).toBe(429)
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('answers unknown API paths and wrong methods', async () => {
    const mw = createApiMiddleware(env)
    expect((await call(mw, request({ url: '/api/nope' }))).res.statusCode).toBe(404)
    expect((await call(mw, request({ url: '/api/ipo-status' }))).res.statusCode).toBe(405)
  })
})

describe('isAllowedOrigin', () => {
  it('allows same-origin, missing and listed origins only', () => {
    expect(isAllowedOrigin(undefined, 'localhost:5173')).toBe(true)
    expect(isAllowedOrigin('http://localhost:5173', 'localhost:5173')).toBe(true)
    expect(isAllowedOrigin('https://other.example', 'localhost:5173')).toBe(false)
    expect(isAllowedOrigin('https://other.example', 'localhost:5173', ['https://other.example'])).toBe(true)
    expect(isAllowedOrigin('not a url', 'localhost:5173')).toBe(false)
  })
})

describe('createRateLimiter', () => {
  it('resets after a minute', () => {
    let t = 0
    const take = createRateLimiter(2, () => t)
    expect([take('a'), take('a'), take('a') > 0]).toEqual([0, 0, true])
    expect(take('b')).toBe(0)
    t = 60_000
    expect(take('a')).toBe(0)
  })
})
