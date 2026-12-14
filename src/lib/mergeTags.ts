export interface MergeTag {
  tag: string
  label: string
}

/** Merge tags usable in subject lines / preheaders (contact data). */
export const CONTACT_MERGE_TAGS: MergeTag[] = [
  { tag: '{{first_name|there}}', label: 'First name, or “there”' },
  { tag: '{{first_name}}', label: 'First name' },
  { tag: '{{last_name}}', label: 'Last name' },
  { tag: '{{email}}', label: 'Email address' },
]

/** Filled automatically per recipient; useful inside templates. */
export const SYSTEM_MERGE_TAGS: MergeTag[] = [
  { tag: '{{unsubscribe_url}}', label: 'Unsubscribe link' },
  { tag: '{{preferences_url}}', label: 'Preferences link' },
  { tag: '{{view_in_browser_url}}', label: 'View in browser link' },
]

/**
 * Insert `text` into `value`, replacing the [start, end) selection.
 * Returns the new value and caret position after the inserted text.
 */
export function insertAtSelection(
  value: string,
  text: string,
  start: number | null | undefined,
  end: number | null | undefined,
): { value: string; caret: number } {
  const s = Math.max(0, Math.min(start ?? value.length, value.length))
  const e = Math.max(s, Math.min(end ?? s, value.length))
  return { value: value.slice(0, s) + text + value.slice(e), caret: s + text.length }
}

/** Parse "a@x.com, b@y.com; c@z.com" into a trimmed, de-duplicated list. */
export function parseEmailList(input: string): string[] {
  return Array.from(new Set(input.split(/[\s,;]+/).map((s) => s.trim()).filter(Boolean)))
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
