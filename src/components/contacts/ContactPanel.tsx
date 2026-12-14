import { useState } from 'react'
import { Loader2, Plus, Trash2, X } from 'lucide-react'
import {
  createContact,
  updateContact,
  CONTACT_STATUSES,
  type Contact,
  type ContactList,
  type ContactStatus,
} from '../../services/audienceService'
import { FIELD_KEY_RE } from '../../lib/csv'
import { formatDateTime } from '../../lib/datetime'
import ListPicker from './ListPicker'
import { errMsg, ghostBtn, inputClass, labelClass, primaryBtn } from '../common/ui'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Slide-over panel to add or edit a single contact. */
export default function ContactPanel({
  contact,
  lists,
  defaultListId,
  onClose,
  onSaved,
}: {
  contact: Contact | null
  lists: ContactList[]
  defaultListId?: string
  onClose: () => void
  onSaved: (c: Contact, created: boolean) => void
}) {
  const isNew = !contact
  const [email, setEmail] = useState(contact?.email ?? '')
  const [firstName, setFirstName] = useState(contact?.firstName ?? '')
  const [lastName, setLastName] = useState(contact?.lastName ?? '')
  const [status, setStatus] = useState<ContactStatus>(contact?.status ?? 'subscribed')
  const [listIds, setListIds] = useState<string[]>(contact?.listIds ?? (defaultListId ? [defaultListId] : []))
  const [fields, setFields] = useState<{ key: string; value: string }[]>(
    Object.entries(contact?.fields ?? {}).map(([key, value]) => ({ key, value: String(value) })),
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const badKeys = fields.filter((f) => f.key && !FIELD_KEY_RE.test(f.key))
  const dupKeys = fields.map((f) => f.key).filter((k, i, a) => k && a.indexOf(k) !== i)

  async function save() {
    setError(null)
    if (!EMAIL_RE.test(email.trim())) return setError('Enter a valid email address.')
    if (badKeys.length) return setError(`Field keys must start with a letter or _ and use only letters, numbers and _ (max 40): ${badKeys.map((f) => f.key).join(', ')}`)
    if (dupKeys.length) return setError(`Duplicate field key: ${dupKeys[0]}`)
    const fieldObj: Record<string, string> = {}
    for (const f of fields) if (f.key.trim()) fieldObj[f.key.trim()] = f.value
    const body = {
      email: email.trim(),
      firstName: firstName.trim() || null,
      lastName: lastName.trim() || null,
      status,
      listIds,
      fields: fieldObj,
    }
    setSaving(true)
    try {
      const saved = isNew ? await createContact(body) : await updateContact(contact._id, body)
      onSaved(saved, isNew)
    } catch (err) {
      setError(errMsg(err, 'Could not save contact'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/30 backdrop-blur-[2px]" onMouseDown={onClose}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={isNew ? 'Add contact' : 'Edit contact'}
        onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md h-full bg-surface border-l border-line flex flex-col shadow-[0_0_60px_-20px_rgba(20,20,20,0.3)]"
      >
        <div className="flex items-start justify-between px-6 pt-6 pb-4 border-b border-line">
          <div className="min-w-0">
            <h2 className="font-serif text-[22px] font-semibold text-ink tracking-tight truncate">{isNew ? 'Add contact' : contact.email}</h2>
            {!isNew && (
              <p className="text-[12px] text-ink-muted mt-0.5">
                Added {formatDateTime(contact.createdAt)} via {contact.source}
                {contact.unsubscribedAt && ` · unsubscribed ${formatDateTime(contact.unsubscribedAt)}`}
              </p>
            )}
          </div>
          <button onClick={onClose} className="w-8 h-8 -mr-2 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <label className={labelClass} htmlFor="c-email">Email</label>
            <input id="c-email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoFocus={isNew} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="c-first">First name</label>
              <input id="c-first" className={inputClass} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="c-last">Last name</label>
              <input id="c-last" className={inputClass} value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="c-status">Status</label>
            <select id="c-status" className={inputClass} value={status} onChange={(e) => setStatus(e.target.value as ContactStatus)}>
              {CONTACT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <p className="text-[11.5px] text-ink-subtle mt-1">Only subscribed contacts receive campaigns.</p>
          </div>
          <div>
            <span className={labelClass}>Lists</span>
            <ListPicker lists={lists} value={listIds} onChange={setListIds} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[12px] font-medium text-ink">Custom fields</span>
              <button type="button" className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline" onClick={() => setFields([...fields, { key: '', value: '' }])}>
                <Plus className="w-3 h-3" /> Add field
              </button>
            </div>
            {fields.length === 0 ? (
              <p className="text-[12px] text-ink-subtle">
                No custom fields. Use them as merge tags, e.g. <code className="font-mono">{'{{company}}'}</code>.
              </p>
            ) : (
              <div className="space-y-2">
                {fields.map((f, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      aria-label="Field key"
                      className={`${inputClass} font-mono text-[12.5px] ${f.key && !FIELD_KEY_RE.test(f.key) ? 'border-error' : ''}`}
                      placeholder="key"
                      value={f.key}
                      onChange={(e) => setFields(fields.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))}
                    />
                    <input
                      aria-label="Field value"
                      className={inputClass}
                      placeholder="value"
                      value={f.value}
                      onChange={(e) => setFields(fields.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                    />
                    <button type="button" className="w-9 h-9 flex-shrink-0 flex items-center justify-center rounded-md text-ink-muted hover:text-error hover:bg-error/5" aria-label="Remove field" onClick={() => setFields(fields.filter((_, j) => j !== i))}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
          {error && <p className="text-[12.5px] text-error" role="alert">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-line flex justify-end gap-2">
          <button onClick={onClose} className={ghostBtn}>Cancel</button>
          <button onClick={save} disabled={saving} className={primaryBtn}>
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {isNew ? 'Add contact' : 'Save changes'}
          </button>
        </div>
      </aside>
    </div>
  )
}
