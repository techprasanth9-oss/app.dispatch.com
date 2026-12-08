import { AlignCenter, AlignLeft, AlignRight, Link2, Unlink2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { Align, Spacing } from './document'

// Small, consistent form controls for the properties panel.

export const FONT_STACKS = [
    { label: 'Helvetica / Arial', value: 'Helvetica, Arial, sans-serif' },
    { label: 'Georgia', value: 'Georgia, Times, serif' },
    { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
    { label: 'Trebuchet', value: "'Trebuchet MS', Helvetica, sans-serif" },
    { label: 'Tahoma', value: 'Tahoma, Verdana, sans-serif' },
    { label: 'Times New Roman', value: "'Times New Roman', Times, serif" },
    { label: 'Courier', value: "'Courier New', Courier, monospace" },
    { label: 'System UI', value: "-apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" },
]

const input =
    'w-full h-8 px-2.5 text-[12.5px] bg-surface border border-line rounded-md text-ink placeholder:text-ink-subtle focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/15 hover:border-line-strong transition-colors'

export function Group({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="px-4 py-3 border-b border-line">
            <h4 className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-subtle mb-2.5">{title}</h4>
            <div className="space-y-3">{children}</div>
        </section>
    )
}

export function Field({ label, hint, children, as = 'label' }: { label: string; hint?: ReactNode; children: ReactNode; as?: 'label' | 'div' }) {
    // Use as="div" when the control contains several buttons: a <label> would forward clicks to its first control
    const Tag = as
    return (
        <Tag className="block">
            <span className="block text-[12px] font-medium text-ink mb-1">{label}</span>
            {children}
            {hint && <span className="block text-[11px] text-ink-muted mt-1 leading-snug">{hint}</span>}
        </Tag>
    )
}

export function TextField({
    value,
    onChange,
    placeholder,
    multiline,
    mono,
}: {
    value: string
    onChange: (v: string) => void
    placeholder?: string
    multiline?: boolean
    mono?: boolean
}) {
    if (multiline)
        return (
            <textarea
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder={placeholder}
                rows={6}
                className={`${input} h-auto py-2 leading-relaxed ${mono ? 'font-mono text-[11.5px]' : ''}`}
            />
        )
    return <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${input} ${mono ? 'font-mono' : ''}`} />
}

export function NumberField({
    value,
    onChange,
    min,
    max,
    step = 1,
    unit,
}: {
    value: number
    onChange: (v: number) => void
    min: number
    max: number
    step?: number
    unit?: string
}) {
    return (
        <div className="flex items-center gap-2">
            <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="flex-1 accent-[rgb(var(--color-accent))]"
            />
            <div className="relative w-[68px]">
                <input
                    type="number"
                    min={min}
                    max={max}
                    step={step}
                    value={value}
                    onChange={(e) => {
                        const n = Number(e.target.value)
                        if (!Number.isNaN(n)) onChange(Math.min(max, Math.max(min, n)))
                    }}
                    className={`${input} pr-6 text-right`}
                />
                {unit && <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[10.5px] text-ink-subtle pointer-events-none">{unit}</span>}
            </div>
        </div>
    )
}

export function ColorField({
    value,
    onChange,
    allowClear,
}: {
    value: string | undefined
    onChange: (v: string | undefined) => void
    allowClear?: boolean
}) {
    const [draft, setDraft] = useState<string | null>(null)
    const shown = draft ?? value ?? ''
    return (
        <div className="flex items-center gap-2">
            <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#ffffff'}
                onChange={(e) => onChange(e.target.value)}
                className="w-8 h-8 rounded-md border border-line bg-surface cursor-pointer p-0.5"
            />
            <input
                value={shown}
                placeholder={allowClear ? 'Default' : '#000000'}
                onChange={(e) => {
                    setDraft(e.target.value)
                    if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(e.target.value)) onChange(e.target.value)
                    if (allowClear && e.target.value === '') onChange(undefined)
                }}
                onBlur={() => setDraft(null)}
                className={`${input} font-mono flex-1`}
            />
            {allowClear && value && (
                <button type="button" onClick={() => onChange(undefined)} className="text-[11px] text-ink-muted hover:text-ink">
                    Reset
                </button>
            )}
        </div>
    )
}

export function SelectField<T extends string>({
    value,
    onChange,
    options,
}: {
    value: T
    onChange: (v: T) => void
    options: Array<{ label: string; value: T }>
}) {
    return (
        <select value={value} onChange={(e) => onChange(e.target.value as T)} className={input}>
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    )
}

export function Segmented<T extends string>({
    value,
    onChange,
    options,
}: {
    value: T
    onChange: (v: T) => void
    options: Array<{ label: ReactNode; value: T; title?: string }>
}) {
    return (
        <div className="flex p-0.5 bg-surface-sunken/60 border border-line rounded-md">
            {options.map((o) => (
                <button
                    type="button"
                    key={o.value}
                    title={o.title}
                    onClick={() => onChange(o.value)}
                    className={`flex-1 h-7 inline-flex items-center justify-center rounded text-[12px] font-medium transition-colors ${
                        value === o.value ? 'bg-surface text-ink shadow-sm border border-line' : 'text-ink-muted hover:text-ink border border-transparent'
                    }`}
                >
                    {o.label}
                </button>
            ))}
        </div>
    )
}

export function AlignField({ value, onChange }: { value: Align | undefined; onChange: (v: Align) => void }) {
    return (
        <Segmented
            value={value ?? 'left'}
            onChange={onChange}
            options={[
                { value: 'left', label: <AlignLeft className="w-3.5 h-3.5" />, title: 'Left' },
                { value: 'center', label: <AlignCenter className="w-3.5 h-3.5" />, title: 'Center' },
                { value: 'right', label: <AlignRight className="w-3.5 h-3.5" />, title: 'Right' },
            ]}
        />
    )
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
    return (
        <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-[12px] font-medium text-ink">{label}</span>
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className={`relative w-8 h-[18px] rounded-full transition-colors ${checked ? 'bg-accent' : 'bg-line-strong'}`}
            >
                <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[16px]' : 'translate-x-[2px]'}`} />
            </button>
        </label>
    )
}

export function SpacingField({ value, onChange }: { value: Spacing | undefined; onChange: (v: Spacing) => void }) {
    const v = value ?? { top: 0, right: 0, bottom: 0, left: 0 }
    const [linked, setLinked] = useState(v.top === v.right && v.right === v.bottom && v.bottom === v.left)
    const set = (side: keyof Spacing, n: number) => {
        const clamped = Math.min(200, Math.max(0, n || 0))
        onChange(linked ? { top: clamped, right: clamped, bottom: clamped, left: clamped } : { ...v, [side]: clamped })
    }
    return (
        <div className="flex items-center gap-1.5">
            {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                <div key={side} className="flex-1">
                    <input type="number" min={0} max={200} value={v[side]} onChange={(e) => set(side, Number(e.target.value))} className={`${input} px-1.5 text-center`} />
                    <span className="block text-center text-[9.5px] uppercase tracking-wider text-ink-subtle mt-0.5">{side[0]}</span>
                </div>
            ))}
            <button
                type="button"
                title={linked ? 'Unlink sides' : 'Link sides'}
                onClick={() => setLinked((l) => !l)}
                className={`w-7 h-8 -mt-4 inline-flex items-center justify-center rounded-md border ${linked ? 'border-accent text-accent bg-accent-soft/50' : 'border-line text-ink-muted'}`}
            >
                {linked ? <Link2 className="w-3.5 h-3.5" /> : <Unlink2 className="w-3.5 h-3.5" />}
            </button>
        </div>
    )
}
