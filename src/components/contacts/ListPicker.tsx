import { Check, Users } from 'lucide-react'
import type { ContactList } from '../../services/audienceService'

/** Checkbox list of contact lists. Used by contacts, import, forms and campaigns. */
export default function ListPicker({
  lists,
  value,
  onChange,
  disabled,
  showCounts = true,
  emptyHint = 'No lists yet. Create one from the Contacts page.',
}: {
  lists: ContactList[]
  value: string[]
  onChange: (ids: string[]) => void
  disabled?: boolean
  showCounts?: boolean
  emptyHint?: string
}) {
  if (!lists.length) {
    return <p className="text-[12.5px] text-ink-muted italic">{emptyHint}</p>
  }
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id])
  return (
    <div className="border border-line rounded-md bg-surface divide-y divide-line max-h-56 overflow-y-auto">
      {lists.map((l) => {
        const on = value.includes(l._id)
        return (
          <label
            key={l._id}
            className={`flex items-center gap-2.5 px-3 h-10 text-[13px] ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-surface-sunken/40'}`}
          >
            <input type="checkbox" className="sr-only" checked={on} disabled={disabled} onChange={() => toggle(l._id)} />
            <span
              aria-hidden
              className={`w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 ${on ? 'bg-accent border-accent' : 'bg-surface border-line-strong'}`}
            >
              {on && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
            </span>
            <span className="flex-1 truncate text-ink">{l.name}</span>
            {showCounts && (
              <span className="inline-flex items-center gap-1 text-[11.5px] text-ink-subtle">
                <Users className="w-3 h-3" />
                {l.subscribedCount.toLocaleString()}
              </span>
            )}
          </label>
        )
      })}
    </div>
  )
}
