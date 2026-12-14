import { describe, expect, it } from 'vitest'
import { insertAtSelection, parseEmailList } from '../mergeTags'

describe('insertAtSelection', () => {
  it('inserts at the caret', () => {
    expect(insertAtSelection('Hi !', '{{first_name}}', 3, 3)).toEqual({ value: 'Hi {{first_name}}!', caret: 17 })
  })
  it('replaces a selection and appends when there is no caret', () => {
    expect(insertAtSelection('Hi you', '{{email}}', 3, 6).value).toBe('Hi {{email}}')
    expect(insertAtSelection('Hi ', 'X', null, null)).toEqual({ value: 'Hi X', caret: 4 })
  })
})

describe('parseEmailList', () => {
  it('splits on commas, semicolons and whitespace and dedupes', () => {
    expect(parseEmailList(' a@x.com, b@x.com;a@x.com\nc@x.com ')).toEqual(['a@x.com', 'b@x.com', 'c@x.com'])
  })
})
