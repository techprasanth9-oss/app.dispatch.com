import { describe, expect, it } from 'vitest'
import { autoMapColumns, buildImportRows, chunk, parseCsv, slugifyFieldKey, FIELD_KEY_RE } from '../csv'
import { localInputToIso, toLocalInputValue } from '../datetime'

describe('parseCsv', () => {
  it('parses simple rows', () => {
    expect(parseCsv('a,b\n1,2\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ])
  })

  it('handles quotes, escaped quotes, embedded commas and newlines', () => {
    const csv = 'name,note\n"Doe, Jane","She said ""hi""\nthen left"\n'
    expect(parseCsv(csv)).toEqual([
      ['name', 'note'],
      ['Doe, Jane', 'She said "hi"\nthen left'],
    ])
  })

  it('handles CRLF, a BOM, blank lines and a missing trailing newline', () => {
    const csv = '﻿email,first\r\na@x.com,Ann\r\n\r\nb@x.com,\r\nc@x.com,Cy'
    expect(parseCsv(csv)).toEqual([
      ['email', 'first'],
      ['a@x.com', 'Ann'],
      ['b@x.com', ''],
      ['c@x.com', 'Cy'],
    ])
  })

  it('keeps empty trailing fields and detects semicolons', () => {
    expect(parseCsv('a;b;c\n1;;\n')).toEqual([
      ['a', 'b', 'c'],
      ['1', '', ''],
    ])
  })
})

describe('slugifyFieldKey', () => {
  it('produces keys that satisfy the server pattern', () => {
    for (const h of ['Company Name', '2nd Phone #', 'Ünïcode-Stuff', '   ', 'x'.repeat(80)]) {
      const k = slugifyFieldKey(h)
      expect(k).toMatch(FIELD_KEY_RE)
    }
    expect(slugifyFieldKey('Company Name')).toBe('company_name')
    expect(slugifyFieldKey('2nd Phone #')).toBe('_2nd_phone')
  })
})

describe('autoMapColumns', () => {
  it('maps obvious headers and turns the rest into custom fields', () => {
    const m = autoMapColumns(['E-mail Address', 'First Name', 'Surname', 'Company', 'Company'])
    expect(m).toEqual([
      { kind: 'email' },
      { kind: 'firstName' },
      { kind: 'lastName' },
      { kind: 'field', key: 'company' },
      { kind: 'field', key: 'company_2' },
    ])
  })

  it('finds the email column from sample values when headers are unhelpful', () => {
    const m = autoMapColumns(['col1', 'col2'], [
      ['Ann', 'ann@x.com'],
      ['Bob', 'bob@x.com'],
    ])
    expect(m[1]).toEqual({ kind: 'email' })
  })
})

describe('buildImportRows', () => {
  it('applies the mapping, lowercases email and drops rows without one', () => {
    const rows = buildImportRows(
      [
        ['ANN@X.COM', 'Ann', 'Acme', 'skip'],
        ['', 'NoEmail', 'X', ''],
      ],
      [{ kind: 'email' }, { kind: 'firstName' }, { kind: 'field', key: 'company' }, { kind: 'ignore' }],
    )
    expect(rows).toEqual([{ email: 'ann@x.com', firstName: 'Ann', fields: { company: 'Acme' } }])
  })
})

describe('chunk', () => {
  it('splits into fixed-size pieces', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })
})

describe('datetime-local helpers', () => {
  it('round-trips local input values through ISO', () => {
    const iso = localInputToIso('2027-03-04T09:30')!
    expect(toLocalInputValue(new Date(iso))).toBe('2027-03-04T09:30')
    expect(localInputToIso('nope')).toBeNull()
  })
})
