// Small HTML readers for registrars whose status pages are server-rendered forms
// (Skyline, Purva) or that list IPOs in a <select> (Bigshare). Regex-based so
// they run in Node without a DOM; they only need to handle simple, flat markup.

export function decodeHtml(text) {
  return String(text)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

// Visible text of an HTML fragment, whitespace collapsed.
export function textOf(html) {
  return decodeHtml(
    String(html)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim()
}

// Options of <select id|name="…">, skipping commented-out and empty-value ones.
export function readSelectOptions(html, field) {
  const select = new RegExp(`<select\\b[^>]*\\b(?:id|name)=["']${field}["'][^>]*>([\\s\\S]*?)</select>`, 'i').exec(String(html))
  if (!select) return []
  const body = select[1].replace(/<!--[\s\S]*?-->/g, '')
  const seen = new Set()
  const options = []
  for (const [, value, label] of body.matchAll(/<option\b[^>]*\bvalue=["']?([^"'\s>]+)["']?[^>]*>([\s\S]*?)<\/option>/gi)) {
    const name = textOf(label)
    if (!value || !name || seen.has(value)) continue
    seen.add(value)
    options.push({ clientId: value, name })
  }
  return options
}

export function readHiddenInput(html, name) {
  for (const [tag] of String(html).matchAll(/<input\b[^>]*>/gi)) {
    if (new RegExp(`\\bname=["']${name}["']`, 'i').test(tag)) return decodeHtml(/\bvalue=["']([^"']*)["']/i.exec(tag)?.[1] ?? '')
  }
  return null
}

// Cookies a response sets, as a Cookie request header value.
export function cookieHeader(response, previous = '') {
  const set = response.headers?.getSetCookie?.() ?? [response.headers?.get?.('set-cookie')].filter(Boolean)
  const jar = new Map(
    String(previous)
      .split(';')
      .map((pair) => pair.trim())
      .filter(Boolean)
      .map((pair) => [pair.split('=')[0], pair]),
  )
  for (const cookie of set) {
    const pair = cookie.split(';')[0].trim()
    if (pair) jar.set(pair.split('=')[0], pair)
  }
  return [...jar.values()].join('; ')
}

// Registrar column/row labels -> app record fields. Checked in order, so
// "allotted" wins over "applied", and "applied" over "application".
const LABELS = [
  [/allot/i, 'All_Shares'],
  [/(shares?|qty|quantity)\s*appl|appl\w*\s*(shares?|qty|quantity)|^applied$/i, 'App_Shares'],
  [/appl\w*\s*(no|num|number)|^application$|caf/i, 'Appln_No'],
  [/\bpan\b/i, 'Pan_No'],
  [/dp\s*id|client\s*id|folio|beneficiary|dpid/i, 'DP_CLID'],
  [/categ/i, 'category'],
  [/name/i, 'Name'],
]

export function fieldForLabel(label) {
  const clean = textOf(label).replace(/[:*]+$/, '').trim()
  return LABELS.find(([pattern]) => pattern.test(clean))?.[1] ?? clean
}

const KNOWN_FIELDS = new Set(LABELS.map(([, field]) => field))

function rowsOf(table) {
  return [...table.matchAll(/<tr\b[\s\S]*?<\/tr>/gi)].map(([row]) =>
    [...row.matchAll(/<t([hd])\b[^>]*>([\s\S]*?)<\/t\1>/gi)].map(([, kind, cell]) => ({ header: kind.toLowerCase() === 'h', text: textOf(cell) })),
  )
}

/*
 * Reads application records out of result tables, in either layout:
 *   - a header row then one row per application, or
 *   - label/value rows ("Name | JANE DOE") describing one application.
 * Labels are mapped with fieldForLabel; a table only counts if it yields at
 * least two known fields, so layout tables around the page are ignored.
 */
export function readRecordTables(html) {
  const records = []
  for (const [table] of String(html).matchAll(/<table\b[\s\S]*?<\/table>/gi)) {
    const rows = rowsOf(table).filter((cells) => cells.length && cells.some((c) => c.text))
    if (!rows.length) continue

    const pairRows = rows.filter((cells) => cells.length === 2)
    if (pairRows.length === rows.length && pairRows.length >= 2) {
      const record = Object.fromEntries(pairRows.map(([label, value]) => [fieldForLabel(label.text), value.text]))
      if (Object.keys(record).filter((key) => KNOWN_FIELDS.has(key)).length >= 2) records.push(record)
      continue
    }

    const [head, ...body] = rows
    const fields = head.map((cell) => fieldForLabel(cell.text))
    if (fields.filter((field) => KNOWN_FIELDS.has(field)).length < 2) continue
    for (const cells of body) {
      if (cells.length !== fields.length) continue
      const record = Object.fromEntries(fields.map((field, i) => [field, cells[i].text]).filter(([field]) => field))
      if (Object.values(record).some(Boolean)) records.push(record)
    }
  }
  return records
}
