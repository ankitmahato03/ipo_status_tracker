// Serves the app's own API from Vite, in `npm run dev` and in `npm start`
// (vite preview):
//
//   POST /api/ipo-status   { registrar, pan, clientId } -> { data: [records] } | { error, kind }
//   GET  /api/ipos?registrar=<id>                        -> { data: [{ clientId, name }], updatedAt }
//
// Registrars that block browser calls (MUFG Intime, Skyline, Purva) can only be
// reached from here. The logic is in src/registrars/proxyCore.js; this file is the
// HTTP side: same-origin check, per-IP rate limit, body limit, no-store. It never
// logs request contents (PANs).
import { loadEnv } from 'vite'
import { handleIpos, handleStatus, readUpstreamUrls } from '../src/registrars/proxyCore.js'

const MAX_BODY_BYTES = 1024
const WINDOW_MS = 60_000

class HttpError extends Error {
  constructor(status, message, kind) {
    super(message)
    this.status = status
    this.kind = kind
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json\b/i.test(req.headers['content-type'] ?? '')) {
      reject(new HttpError(415, 'Send JSON', 'validation'))
      return
    }
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        reject(new HttpError(413, 'Request too large', 'validation'))
        req.destroy()
      } else chunks.push(chunk)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null'))
      } catch {
        reject(new HttpError(400, 'Invalid JSON', 'validation'))
      }
    })
    req.on('error', reject)
  })
}

// Fixed one-minute window per client IP. Bulk checks send ~40 requests a minute.
export function createRateLimiter(limit, now = Date.now) {
  const hits = new Map()
  return function take(key) {
    const t = now()
    if (hits.size > 10_000) for (const [k, v] of hits) if (t - v.start >= WINDOW_MS) hits.delete(k)
    let entry = hits.get(key)
    if (!entry || t - entry.start >= WINDOW_MS) {
      entry = { start: t, count: 0 }
      hits.set(key, entry)
    }
    entry.count += 1
    return entry.count <= limit ? 0 : Math.ceil((entry.start + WINDOW_MS - t) / 1000)
  }
}

// Requests without an Origin header (same-origin GETs, curl) are allowed; a
// cross-site Origin is not. Extra origins can be allowed with ALLOWED_ORIGINS.
export function isAllowedOrigin(origin, host, allowed = []) {
  if (!origin) return true
  if (allowed.includes(origin)) return true
  try {
    return new URL(origin).host === host
  } catch {
    return false
  }
}

export function createApiMiddleware(env) {
  const take = createRateLimiter(Number(env.RATE_LIMIT_PER_MINUTE) || 60)
  const allowedOrigins = String(env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)

  return async function apiMiddleware(req, res, next) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (!url.pathname.startsWith('/api/')) return next()

    const send = (status, body, headers = {}) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Cache-Control', 'no-store')
      res.setHeader('X-Content-Type-Options', 'nosniff')
      for (const [name, value] of Object.entries(headers)) res.setHeader(name, value)
      res.end(JSON.stringify(body))
    }

    if (!isAllowedOrigin(req.headers.origin, req.headers.host, allowedOrigins)) {
      return send(403, { error: 'Origin not allowed', kind: 'forbidden' })
    }
    const retryAfter = take(req.socket?.remoteAddress ?? 'unknown')
    if (retryAfter) return send(429, { error: 'Too many requests', kind: 'rate_limited' }, { 'Retry-After': String(retryAfter) })

    try {
      if (url.pathname === '/api/ipo-status') {
        if (req.method !== 'POST') return send(405, { error: 'Use POST' }, { Allow: 'POST' })
        const { status, body } = await handleStatus(await readJsonBody(req), env)
        return send(status, body)
      }
      if (url.pathname === '/api/ipos') {
        if (req.method !== 'GET') return send(405, { error: 'Use GET' }, { Allow: 'GET' })
        const { status, body } = await handleIpos(url.searchParams.get('registrar'), env)
        return send(status, body)
      }
      return send(404, { error: 'Not found' })
    } catch (err) {
      if (err instanceof HttpError) return send(err.status, { error: err.message, kind: err.kind })
      console.error(`API request failed: ${err?.name ?? 'Error'}`)
      return send(500, { error: 'Internal error' })
    }
  }
}

export default function apiPlugin() {
  let env = process.env
  return {
    name: 'ipo-api',
    configResolved(config) {
      // All variables from .env files (not only VITE_ ones); they stay on the server.
      env = { ...loadEnv(config.mode, config.envDir ?? config.root, ''), ...process.env }
      readUpstreamUrls(env) // fail fast on a non-https upstream URL
    },
    configureServer(server) {
      server.middlewares.use(createApiMiddleware(env))
    },
    configurePreviewServer(server) {
      server.middlewares.use(createApiMiddleware(env))
    },
  }
}
