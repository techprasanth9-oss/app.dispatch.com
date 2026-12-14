/**
 * Small, dependency-free CSV tooling for the contact import wizard.
 *
 * parseCsv handles RFC 4180 style input: quoted fields, escaped quotes (""),
 * commas and newlines inside quotes, CRLF / LF / CR line endings and a leading
 * UTF-8 BOM. It also auto-detects ';' or tab delimiters when the header line
 * contains no commas (common for spreadsheet exports in some locales).
 */

export function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r\n|\n|\r/, 1)[0] ?? ''
  const count = (ch: string) => firstLine.split(ch).length - 1
  const candidates = [',', ';', '\t']
  let best = ','
  let bestCount = 0
  for (const c of candidates) {
    const n = count(c)
    if (n > bestCount) {
      best = c
      bestCount = n
    }
  }
  return best
}

export function parseCsv(input: string, delimiter?: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const delim = delimiter ?? detectDelimiter(text)
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let i = 0

  const endField = () => {
    row.push(field)
    field = ''
  }
  const endRow = () => {
    endField()
    rows.push(row)
    row = []
  }

  while (i < text.length) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += ch
      i++
      continue
    }
    if (ch === '"' && field === '') {
      inQuotes = true
      i++
      continue
    }
    if (ch === delim) {
      endField()
      i++
      continue
    }
    if (ch === '\r') {
      endRow()
      i += text[i + 1] === '\n' ? 2 : 1
      continue
    }
    if (ch === '\n') {
      endRow()
      i++
      continue
    }
    field += ch
    i++
  }
  // Flush the last row unless the file ended with a newline.
  if (field !== '' || row.length > 0) endRow()

  // Drop fully blank lines.
  return rows.filter((r) => r.some((c) => c.trim() !== ''))
}

// ── Column mapping ─────────────────────────────────────────────────────────

export type ColumnTarget =
  | { kind: 'email' }
  | { kind: 'firstName' }
  | { kind: 'lastName' }
  | { kind: 'field'; key: string }
  | { kind: 'ignore' }

export const FIELD_KEY_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,39}$/

/** Turn an arbitrary header into a valid custom field key. */
export function slugifyFieldKey(header: string): string {
  let s = header
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  if (!s) s = 'field'
  if (/^[0-9]/.test(s)) s = `_${s}`
  return s.slice(0, 40)
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z0-9]/g, '')

const EMAIL_HEADERS = new Set(['email', 'emailaddress', 'mail', 'email1', 'emailid'])
const FIRST_HEADERS = new Set(['firstname', 'first', 'fname', 'givenname', 'forename', 'name1'])
const LAST_HEADERS = new Set(['lastname', 'last', 'lname', 'surname', 'familyname'])
const IGNORE_FIELD_KEYS = new Set(['first_name', 'last_name', 'email'])

const EMAIL_LIKE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Guess a target for every column. Uses header names first; if no email
 * header is found, falls back to the column whose sample values look most
 * like email addresses. Each of email / first / last is assigned at most once.
 */
export function autoMapColumns(headers: string[], sampleRows: string[][] = []): ColumnTarget[] {
  const result: ColumnTarget[] = headers.map(() => ({ kind: 'ignore' }))
  const taken = { email: false, firstName: false, lastName: false }

  headers.forEach((h, i) => {
    const n = norm(h)
    if (!taken.email && (EMAIL_HEADERS.has(n) || (n.includes('email') && !n.includes('optin')))) {
      result[i] = { kind: 'email' }
      taken.email = true
    } else if (!taken.firstName && FIRST_HEADERS.has(n)) {
      result[i] = { kind: 'firstName' }
      taken.firstName = true
    } else if (!taken.lastName && LAST_HEADERS.has(n)) {
      result[i] = { kind: 'lastName' }
      taken.lastName = true
    }
  })

  if (!taken.email && sampleRows.length) {
    let bestIdx = -1
    let bestScore = 0
    headers.forEach((_, i) => {
      if (result[i].kind !== 'ignore') return
      const score = sampleRows.filter((r) => EMAIL_LIKE.test((r[i] ?? '').trim())).length
      if (score > bestScore) {
        bestScore = score
        bestIdx = i
      }
    })
    if (bestIdx >= 0 && bestScore / sampleRows.length >= 0.5) {
      result[bestIdx] = { kind: 'email' }
      taken.email = true
    }
  }

  // Remaining named columns become custom fields with unique keys.
  const used = new Set<string>()
  headers.forEach((h, i) => {
    if (result[i].kind !== 'ignore' || !h.trim()) return
    let key = slugifyFieldKey(h)
    if (IGNORE_FIELD_KEYS.has(key)) return
    const base = key
    let n = 2
    while (used.has(key)) key = `${base.slice(0, 37)}_${n++}`
    used.add(key)
    result[i] = { kind: 'field', key }
  })

  return result
}

export interface MappedRow {
  email: string
  firstName?: string
  lastName?: string
  fields?: Record<string, string>
}

/** Apply a column mapping to data rows; drops rows with no email value. */
export function buildImportRows(rows: string[][], mapping: ColumnTarget[]): MappedRow[] {
  const out: MappedRow[] = []
  for (const r of rows) {
    const row: MappedRow = { email: '' }
    const fields: Record<string, string> = {}
    mapping.forEach((t, i) => {
      const v = (r[i] ?? '').trim()
      if (!v) return
      switch (t.kind) {
        case 'email':
          row.email = v.toLowerCase()
          break
        case 'firstName':
          row.firstName = v
          break
        case 'lastName':
          row.lastName = v
          break
        case 'field':
          if (FIELD_KEY_RE.test(t.key)) fields[t.key] = v
          break
      }
    })
    if (!row.email) continue
    if (Object.keys(fields).length) row.fields = fields
    out.push(row)
  }
  return out
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size))
  return out
}
