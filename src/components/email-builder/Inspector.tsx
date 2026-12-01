import { AlertCircle, AlertTriangle, CheckCircle2, Info, Plus, SlidersHorizontal, Trash2, Upload, X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import { runChecks, type CheckLevel, type CheckResult, type RenderStats } from './checks'
import {
    BLOCK_LABELS,
    LAYOUT_PRESETS,
    SOCIAL_NETWORKS,
    findBlock,
    findColumn,
    brandKitFromSettings,
    type Block,
    type BrandKit,
    type ButtonBlock,
    type Column,
    type HideOn,
    type ImageBlock,
    type Section,
    type SocialNetwork,
    type TableBlock,
    type Align,
    type ButtonGroupBlock,
    type CalendarBlock,
    type CountdownBlock,
    type ListIcon,
    CALENDAR_LABELS,
    CALENDAR_PROVIDERS,
} from './document'
import {
    AlignField,
    ColorField,
    Field,
    FONT_STACKS,
    Group,
    NumberField,
    Segmented,
    SelectField,
    SpacingField,
    TextField,
    Toggle,
} from './fields'
import type { EmailEditor } from './store'

export interface BrandKitControls {
    kit: BrandKit | null
    canEdit: boolean
    onApply: () => void
    onSave: (kit: BrandKit) => Promise<void>
}

interface Props {
    editor: EmailEditor
    stats: RenderStats | null
    brand: BrandKitControls
}

export default function Inspector({ editor, stats, brand }: Props) {
    const [tab, setTab] = useState<'design' | 'checks'>('design')
    const checks = runChecks(editor.doc, stats)
    const errors = checks.filter((c) => c.level === 'error').length
    const warnings = checks.filter((c) => c.level === 'warning').length

    return (
        <aside className="w-[300px] flex-shrink-0 border-l border-line bg-surface flex flex-col overflow-hidden">
            <div className="flex border-b border-line">
                <button
                    type="button"
                    onClick={() => setTab('design')}
                    className={`flex-1 h-10 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border-b-2 -mb-px ${
                        tab === 'design' ? 'border-accent text-ink' : 'border-transparent text-ink-muted hover:text-ink'
                    }`}
                >
                    <SlidersHorizontal className="w-3.5 h-3.5" /> Design
                </button>
                <button
                    type="button"
                    onClick={() => setTab('checks')}
                    className={`flex-1 h-10 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border-b-2 -mb-px ${
                        tab === 'checks' ? 'border-accent text-ink' : 'border-transparent text-ink-muted hover:text-ink'
                    }`}
                >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Checks
                    {(errors > 0 || warnings > 0) && (
                        <span className={`min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-semibold text-white inline-flex items-center justify-center ${errors ? 'bg-error' : 'bg-warning'}`}>
                            {errors + warnings}
                        </span>
                    )}
                </button>
            </div>
            <div className="flex-1 overflow-y-auto">
                {tab === 'design' ? (
                    <DesignTab editor={editor} brand={brand} />
                ) : (
                    <ChecksTab
                        checks={checks}
                        onJump={(c) => {
                            if (c.target) editor.select(c.target)
                            setTab('design')
                        }}
                    />
                )}
            </div>
        </aside>
    )
}

// ── Design tab: routes to the right editor for the selection ────────

function DesignTab({ editor, brand }: { editor: EmailEditor; brand: BrandKitControls }) {
    const { doc, selection } = editor
    if (selection?.kind === 'block') {
        const loc = findBlock(doc, selection.id)
        if (loc) return <BlockInspector editor={editor} block={loc.block} />
    }
    if (selection?.kind === 'section') {
        const section = doc.sections.find((s) => s.id === selection.id)
        if (section) return <SectionInspector editor={editor} section={section} />
    }
    if (selection?.kind === 'column') {
        const loc = findColumn(doc, selection.id)
        if (loc) return <ColumnInspector editor={editor} column={loc.column} />
    }
    return <EmailSettings editor={editor} brand={brand} />
}

function Header({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose?: () => void }) {
    return (
        <div className="px-4 py-3 border-b border-line flex items-start justify-between gap-2">
            <div>
                <h3 className="font-serif text-[15px] font-semibold text-ink">{title}</h3>
                {subtitle && <p className="text-[11.5px] text-ink-muted mt-0.5">{subtitle}</p>}
            </div>
            {onClose && (
                <button type="button" onClick={onClose} title="Back to email settings" className="w-7 h-7 inline-flex items-center justify-center rounded text-ink-muted hover:text-ink hover:bg-surface-sunken">
                    <X className="w-4 h-4" />
                </button>
            )}
        </div>
    )
}

function VisibilityField({ value, onChange }: { value: HideOn | undefined; onChange: (v: HideOn) => void }) {
    return (
        <Field label="Show on">
            <Segmented
                // hideOn names where it's hidden; the control names where it's shown
                value={value === 'mobile' ? 'desktop' : value === 'desktop' ? 'mobile' : 'all'}
                onChange={(v) => onChange(v === 'all' ? null : v === 'mobile' ? 'desktop' : 'mobile')}
                options={[
                    { value: 'all', label: 'All' },
                    { value: 'desktop', label: 'Desktop only' },
                    { value: 'mobile', label: 'Mobile only' },
                ]}
            />
        </Field>
    )
}

// ── Email settings (nothing selected) ────────────────────────────────

function EmailSettings({ editor, brand }: { editor: EmailEditor; brand: BrandKitControls }) {
    const s = editor.doc.settings
    const set = editor.updateSettings
    return (
        <>
            <Header title="Email settings" subtitle="Applies to the whole email. Select an element to edit it." />
            <BrandKitGroup editor={editor} brand={brand} />
            <Group title="Inbox">
                <Field label="Preheader" hint="The preview text shown after the subject line in most inboxes. Aim for 40–100 characters.">
                    <TextField value={s.preheader ?? ''} onChange={(v) => set({ preheader: v }, 'preheader')} placeholder="A short summary that makes people open" />
                </Field>
            </Group>
            <Group title="Layout">
                <Field label="Content width">
                    <NumberField value={s.width} min={320} max={900} step={10} unit="px" onChange={(v) => set({ width: v }, 'width')} />
                </Field>
                <Field label="Page background">
                    <ColorField value={s.backgroundColor} onChange={(v) => v && set({ backgroundColor: v }, 'bg')} />
                </Field>
                <Field label="Content background">
                    <ColorField value={s.contentBackgroundColor} onChange={(v) => v && set({ contentBackgroundColor: v }, 'cbg')} />
                </Field>
                <Field label="Text direction">
                    <Segmented value={s.direction ?? 'ltr'} onChange={(v) => set({ direction: v })} options={[{ value: 'ltr', label: 'Left to right' }, { value: 'rtl', label: 'Right to left' }]} />
                </Field>
            </Group>
            <Group title="Typography">
                <Field label="Body font">
                    <SelectField value={s.fontFamily} onChange={(v) => set({ fontFamily: v })} options={withCurrent(FONT_STACKS, s.fontFamily)} />
                </Field>
                <Field label="Heading font">
                    <SelectField
                        value={s.headingFontFamily ?? ''}
                        onChange={(v) => set({ headingFontFamily: v || undefined })}
                        options={[{ label: 'Same as body', value: '' }, ...withCurrent(FONT_STACKS, s.headingFontFamily)]}
                    />
                </Field>
                <Field label="Base size">
                    <NumberField value={s.fontSize} min={10} max={24} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                </Field>
                <Field label="Line height">
                    <NumberField value={s.lineHeight} min={1} max={3} step={0.05} onChange={(v) => set({ lineHeight: v }, 'lh')} />
                </Field>
                <Field label="Text colour">
                    <ColorField value={s.textColor} onChange={(v) => v && set({ textColor: v }, 'tc')} />
                </Field>
                <Field label="Heading colour">
                    <ColorField value={s.headingColor} allowClear onChange={(v) => set({ headingColor: v }, 'hc')} />
                </Field>
                <Field label="Link & button colour">
                    <ColorField value={s.linkColor} onChange={(v) => v && set({ linkColor: v }, 'lc')} />
                </Field>
            </Group>
        </>
    )
}

function BrandKitGroup({ editor, brand }: { editor: EmailEditor; brand: BrandKitControls }) {
    const [editing, setEditing] = useState(false)
    const [draft, setDraft] = useState<BrandKit>(() => brandKitFromSettings(editor.doc.settings, brand.kit))
    const [busy, setBusy] = useState(false)

    const startEditing = () => {
        // Capture the email's current look; keep logo/footer details from the stored kit
        setDraft(brandKitFromSettings(editor.doc.settings, brand.kit))
        setEditing(true)
    }

    const save = async () => {
        setBusy(true)
        try {
            await brand.onSave(draft)
            setEditing(false)
        } finally {
            setBusy(false)
        }
    }

    const btn = 'flex-1 h-8 rounded-md border border-line text-[12px] font-medium text-ink hover:border-line-strong disabled:opacity-40'

    return (
        <Group title="Brand kit">
            {!editing ? (
                <>
                    <p className="text-[11.5px] text-ink-muted leading-snug">
                        {brand.kit
                            ? 'Your workspace colours, fonts, logo and footer. New emails start from it.'
                            : 'Save this email’s colours and fonts, plus your logo and footer details, to reuse in every email.'}
                    </p>
                    {brand.kit && (
                        <div className="flex items-center gap-1.5">
                            {[brand.kit.primaryColor, brand.kit.textColor, brand.kit.backgroundColor, brand.kit.contentBackgroundColor].map((c, i) => (
                                <span key={i} className="w-6 h-6 rounded-full border border-line" style={{ background: c }} title={c} />
                            ))}
                        </div>
                    )}
                    <div className="flex gap-1.5">
                        {brand.kit && (
                            <button type="button" className={btn} onClick={brand.onApply}>
                                Apply to email
                            </button>
                        )}
                        {brand.canEdit && (
                            <button type="button" className={btn} onClick={startEditing}>
                                {brand.kit ? 'Update kit' : 'Create kit'}
                            </button>
                        )}
                    </div>
                </>
            ) : (
                <>
                    <p className="text-[11.5px] text-ink-muted leading-snug">Colours and fonts come from this email’s settings below.</p>
                    <Field label="Logo URL">
                        <TextField value={draft.logoUrl ?? ''} onChange={(v) => setDraft({ ...draft, logoUrl: v || undefined })} placeholder="https://…/logo.png" />
                    </Field>
                    <Field label="Company name">
                        <TextField value={draft.companyName ?? ''} onChange={(v) => setDraft({ ...draft, companyName: v || undefined })} />
                    </Field>
                    <Field label="Postal address" hint="Required in marketing email footers (CAN-SPAM, GDPR).">
                        <TextField value={draft.address ?? ''} onChange={(v) => setDraft({ ...draft, address: v || undefined })} />
                    </Field>
                    <Field label="Button corner radius">
                        <NumberField value={draft.buttonRadius} min={0} max={50} unit="px" onChange={(v) => setDraft({ ...draft, buttonRadius: v })} />
                    </Field>
                    <div className="flex gap-1.5">
                        <button type="button" className={btn} onClick={() => setEditing(false)}>
                            Cancel
                        </button>
                        <button type="button" disabled={busy} onClick={save} className="flex-1 h-8 rounded-md bg-accent hover:bg-accent-hover text-white text-[12px] font-medium disabled:opacity-50">
                            {busy ? 'Saving…' : 'Save brand kit'}
                        </button>
                    </div>
                </>
            )}
        </Group>
    )
}

function withCurrent(options: Array<{ label: string; value: string }>, current?: string) {
    return current && !options.some((o) => o.value === current) ? [...options, { label: current, value: current }] : options
}

// ── Section / column ────────────────────────────────────────────────

function SectionInspector({ editor, section }: { editor: EmailEditor; section: Section }) {
    const set = (patch: Partial<Section>, key?: string) => editor.updateSection(section.id, patch, key && `section:${section.id}:${key}`)
    const currentLayout = Object.entries(LAYOUT_PRESETS).find(
        ([, p]) => p.widths.length === section.columns.length && p.widths.every((w, i) => Math.round(w) === Math.round(section.columns[i].width ?? 100 / section.columns.length)),
    )?.[0]

    return (
        <>
            <Header title="Section" subtitle={`${section.columns.length} column${section.columns.length > 1 ? 's' : ''}`} onClose={() => editor.select(null)} />
            <Group title="Columns">
                <div className="grid grid-cols-3 gap-1.5">
                    {Object.entries(LAYOUT_PRESETS).map(([key, p]) => (
                        <button
                            type="button"
                            key={key}
                            title={p.label}
                            onClick={() => editor.setColumnLayout(section.id, p.widths)}
                            className={`h-9 px-1.5 rounded-md border flex gap-0.5 items-center ${currentLayout === key ? 'border-accent bg-accent-soft/50 text-accent' : 'border-line text-ink-muted hover:border-line-strong'}`}
                        >
                            {p.widths.map((w, i) => (
                                <span key={i} className="h-4 rounded-[2px] bg-current opacity-50" style={{ width: `${w}%` }} />
                            ))}
                        </button>
                    ))}
                </div>
                {section.columns.length > 1 && (
                    <>
                        <Toggle checked={section.stackOnMobile !== false} onChange={(v) => set({ stackOnMobile: v })} label="Stack columns on mobile" />
                        <div className="flex flex-wrap gap-1.5">
                            {section.columns.map((c, i) => (
                                <button type="button" key={c.id} onClick={() => editor.select({ kind: 'column', id: c.id })} className="h-7 px-2.5 rounded-md border border-line text-[11.5px] text-ink hover:border-line-strong">
                                    Edit column {i + 1}
                                </button>
                            ))}
                        </div>
                    </>
                )}
            </Group>
            <Group title="Style">
                <Field label="Background colour">
                    <ColorField value={section.backgroundColor} allowClear onChange={(v) => set({ backgroundColor: v }, 'bg')} />
                </Field>
                <Field label="Background image URL" hint="Shown in most clients; Outlook on Windows falls back to the colour.">
                    <TextField value={section.backgroundImage ?? ''} onChange={(v) => set({ backgroundImage: v || undefined }, 'bgi')} placeholder="https://…" />
                </Field>
                <Field label="Padding">
                    <SpacingField value={section.padding} onChange={(v) => set({ padding: v }, 'pad')} />
                </Field>
                <Field label="Corner radius">
                    <NumberField value={section.borderRadius ?? 0} min={0} max={40} unit="px" onChange={(v) => set({ borderRadius: v }, 'radius')} />
                </Field>
                <Toggle checked={!!section.fullWidth} onChange={(v) => set({ fullWidth: v })} label="Full-width background" />
                <VisibilityField value={section.hideOn} onChange={(v) => set({ hideOn: v })} />
            </Group>
        </>
    )
}

function ColumnInspector({ editor, column }: { editor: EmailEditor; column: Column }) {
    const set = (patch: Partial<Column>, key?: string) => editor.updateColumn(column.id, patch, key && `column:${column.id}:${key}`)
    return (
        <>
            <Header title="Column" onClose={() => editor.select(null)} />
            <Group title="Style">
                <Field label="Background colour">
                    <ColorField value={column.backgroundColor} allowClear onChange={(v) => set({ backgroundColor: v }, 'bg')} />
                </Field>
                <Field label="Padding">
                    <SpacingField value={column.padding} onChange={(v) => set({ padding: v }, 'pad')} />
                </Field>
                <Field label="Vertical alignment">
                    <Segmented
                        value={column.verticalAlign ?? 'top'}
                        onChange={(v) => set({ verticalAlign: v })}
                        options={[{ value: 'top', label: 'Top' }, { value: 'middle', label: 'Middle' }, { value: 'bottom', label: 'Bottom' }]}
                    />
                </Field>
            </Group>
        </>
    )
}

// ── Blocks ───────────────────────────────────────────────────────────

function BlockInspector({ editor, block }: { editor: EmailEditor; block: Block }) {
    const set = (patch: Partial<Block>, key?: string) => editor.updateBlock(block.id, patch as any, key && `block:${block.id}:${key}`)

    return (
        <>
            <Header title={BLOCK_LABELS[block.type]} subtitle={block.type === 'text' || block.type === 'heading' ? 'Click the text on the canvas to edit it.' : undefined} onClose={() => editor.select(null)} />
            <BlockContent block={block} set={set} />
            <Group title="Spacing & visibility">
                {block.type !== 'spacer' && (
                    <Field label="Padding">
                        <SpacingField value={block.padding ?? { top: 8, right: 0, bottom: 8, left: 0 }} onChange={(v) => set({ padding: v }, 'pad')} />
                    </Field>
                )}
                <VisibilityField value={block.hideOn} onChange={(v) => set({ hideOn: v })} />
                <button
                    type="button"
                    onClick={() => editor.removeBlock(block.id)}
                    className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-line text-[12px] text-error hover:bg-error/5"
                >
                    <Trash2 className="w-3.5 h-3.5" /> Delete block
                </button>
            </Group>
        </>
    )
}

type SetBlock = (patch: Partial<Block>, key?: string) => void

function BlockContent({ block, set }: { block: Block; set: SetBlock }) {
    switch (block.type) {
        case 'text':
            return (
                <Group title="Text">
                    <Field label="Alignment">
                        <AlignField value={block.align} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 16} min={8} max={72} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Line height">
                        <NumberField value={block.lineHeight ?? 1.6} min={1} max={3} step={0.05} onChange={(v) => set({ lineHeight: v }, 'lh')} />
                    </Field>
                    <Field label="Colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                    <Field label="Font">
                        <SelectField value={block.fontFamily ?? ''} onChange={(v) => set({ fontFamily: v || undefined })} options={[{ label: 'Email default', value: '' }, ...FONT_STACKS]} />
                    </Field>
                </Group>
            )

        case 'heading':
            return (
                <Group title="Heading">
                    <Field label="Level" hint="One H1 per email; use H2/H3 below it for screen readers.">
                        <Segmented value={String(block.level) as '1'} onChange={(v) => set({ level: Number(v) as 1 })} options={[{ value: '1', label: 'H1' }, { value: '2', label: 'H2' }, { value: '3', label: 'H3' }]} />
                    </Field>
                    <Field label="Alignment">
                        <AlignField value={block.align} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? { 1: 32, 2: 24, 3: 20 }[block.level]} min={8} max={96} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Weight">
                        <SelectField
                            value={block.fontWeight ?? '700'}
                            onChange={(fontWeight) => set({ fontWeight })}
                            options={[{ label: 'Regular', value: '400' }, { label: 'Medium', value: '500' }, { label: 'Semibold', value: '600' }, { label: 'Bold', value: '700' }, { label: 'Extra bold', value: '800' }]}
                        />
                    </Field>
                    <Field label="Colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                </Group>
            )

        case 'list':
            return (
                <Group title="List">
                    <Field label="Style">
                        <Segmented value={block.ordered ? 'ol' : 'ul'} onChange={(v) => set({ ordered: v === 'ol' })} options={[{ value: 'ul', label: '• Bullets' }, { value: 'ol', label: '1. Numbers' }]} />
                    </Field>
                    <Field label="Items" hint="Edit the text on the canvas.">
                        <div className="flex gap-1.5">
                            <button type="button" onClick={() => set({ items: [...block.items, 'New item'] })} className="flex-1 h-8 inline-flex items-center justify-center gap-1 rounded-md border border-line text-[12px] text-ink hover:border-line-strong">
                                <Plus className="w-3.5 h-3.5" /> Add item
                            </button>
                            <button type="button" disabled={block.items.length <= 1} onClick={() => set({ items: block.items.slice(0, -1) })} className="flex-1 h-8 rounded-md border border-line text-[12px] text-ink hover:border-line-strong disabled:opacity-40">
                                Remove last
                            </button>
                        </div>
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 16} min={8} max={72} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                </Group>
            )

        case 'button':
            return <ButtonFields block={block} set={set} />

        case 'image':
            return <ImageFields block={block} set={set} />

        case 'video':
            return (
                <Group title="Video">
                    <Field label="Video URL" hint="Email clients can’t play video. Readers see a thumbnail that links to the video.">
                        <TextField value={block.href} onChange={(href) => set({ href }, 'href')} placeholder="https://youtube.com/watch?v=…" />
                    </Field>
                    <Field label="Thumbnail URL">
                        <TextField value={block.thumbnailUrl} onChange={(thumbnailUrl) => set({ thumbnailUrl }, 'thumb')} placeholder="https://…" />
                    </Field>
                    <Field label="Alt text">
                        <TextField value={block.alt} onChange={(alt) => set({ alt }, 'alt')} placeholder="Watch: product tour (2 min)" />
                    </Field>
                </Group>
            )

        case 'divider':
            return (
                <Group title="Divider">
                    <Field label="Style">
                        <Segmented value={block.style ?? 'solid'} onChange={(style) => set({ style })} options={[{ value: 'solid', label: 'Solid' }, { value: 'dashed', label: 'Dashed' }, { value: 'dotted', label: 'Dotted' }]} />
                    </Field>
                    <Field label="Thickness">
                        <NumberField value={block.thickness ?? 1} min={1} max={20} unit="px" onChange={(v) => set({ thickness: v }, 'th')} />
                    </Field>
                    <Field label="Width">
                        <NumberField value={block.width ?? 100} min={5} max={100} unit="%" onChange={(v) => set({ width: v }, 'w')} />
                    </Field>
                    <Field label="Colour">
                        <ColorField value={block.color ?? '#e4e4e7'} onChange={(color) => set({ color }, 'color')} />
                    </Field>
                </Group>
            )

        case 'spacer':
            return (
                <Group title="Spacer">
                    <Field label="Height">
                        <NumberField value={block.height} min={1} max={400} unit="px" onChange={(height) => set({ height }, 'h')} />
                    </Field>
                </Group>
            )

        case 'social':
            return (
                <Group title="Social links">
                    <Field label="Alignment">
                        <AlignField value={block.align} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Icon size">
                        <NumberField value={block.iconSize ?? 28} min={16} max={64} unit="px" onChange={(v) => set({ iconSize: v }, 'size')} />
                    </Field>
                    {block.links.map((link, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                            <select
                                value={link.network}
                                onChange={(e) => {
                                    const links = [...block.links]
                                    links[i] = { ...link, network: e.target.value as SocialNetwork }
                                    set({ links })
                                }}
                                className="h-8 w-[96px] px-1.5 text-[12px] bg-surface border border-line rounded-md"
                            >
                                {SOCIAL_NETWORKS.map((n) => (
                                    <option key={n} value={n}>
                                        {n}
                                    </option>
                                ))}
                            </select>
                            <div className="flex-1">
                                <TextField
                                    value={link.href}
                                    onChange={(href) => {
                                        const links = [...block.links]
                                        links[i] = { ...link, href }
                                        set({ links }, `link${i}`)
                                    }}
                                />
                            </div>
                            <button type="button" title="Remove" onClick={() => set({ links: block.links.filter((_, j) => j !== i) })} className="w-7 h-8 inline-flex items-center justify-center text-ink-muted hover:text-error">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ))}
                    <button type="button" onClick={() => set({ links: [...block.links, { network: 'web', href: 'https://' }] })} className="w-full h-8 inline-flex items-center justify-center gap-1 rounded-md border border-dashed border-line text-[12px] text-ink-muted hover:text-ink hover:border-line-strong">
                        <Plus className="w-3.5 h-3.5" /> Add link
                    </button>
                </Group>
            )

        case 'menu':
            return (
                <Group title="Menu">
                    <Field label="Alignment">
                        <AlignField value={block.align} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 14} min={8} max={48} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                    {block.items.map((item, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                            <div className="w-[96px]">
                                <TextField
                                    value={item.label}
                                    onChange={(label) => {
                                        const items = [...block.items]
                                        items[i] = { ...item, label }
                                        set({ items }, `label${i}`)
                                    }}
                                />
                            </div>
                            <div className="flex-1">
                                <TextField
                                    value={item.href}
                                    onChange={(href) => {
                                        const items = [...block.items]
                                        items[i] = { ...item, href }
                                        set({ items }, `href${i}`)
                                    }}
                                />
                            </div>
                            <button type="button" title="Remove" onClick={() => set({ items: block.items.filter((_, j) => j !== i) })} className="w-7 h-8 inline-flex items-center justify-center text-ink-muted hover:text-error">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    ))}
                    <button type="button" onClick={() => set({ items: [...block.items, { label: 'Link', href: 'https://' }] })} className="w-full h-8 inline-flex items-center justify-center gap-1 rounded-md border border-dashed border-line text-[12px] text-ink-muted hover:text-ink hover:border-line-strong">
                        <Plus className="w-3.5 h-3.5" /> Add item
                    </button>
                </Group>
            )

        case 'table':
            return <TableFields block={block} set={set} />

        case 'coupon':
            return (
                <Group title="Coupon">
                    <Field label="Code">
                        <TextField value={block.code} onChange={(code) => set({ code: code.toUpperCase() }, 'code')} placeholder="SAVE20" />
                    </Field>
                    <Field label="Label (optional)">
                        <TextField value={block.label ?? ''} onChange={(label) => set({ label: label || undefined }, 'label')} placeholder="Use this code at checkout" />
                    </Field>
                    <Field label="Alignment">
                        <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Code size">
                        <NumberField value={block.fontSize ?? 24} min={10} max={48} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Border colour">
                        <ColorField value={block.borderColor} allowClear onChange={(borderColor) => set({ borderColor }, 'bc')} />
                    </Field>
                    <Field label="Background">
                        <ColorField value={block.backgroundColor} allowClear onChange={(backgroundColor) => set({ backgroundColor }, 'bg')} />
                    </Field>
                    <Field label="Text colour">
                        <ColorField value={block.textColor} allowClear onChange={(textColor) => set({ textColor }, 'tc')} />
                    </Field>
                </Group>
            )

        case 'quote':
            return (
                <Group title="Quote">
                    <Field label="Attribution" hint="Edit the quote itself on the canvas.">
                        <TextField value={block.citation ?? ''} onChange={(citation) => set({ citation: citation || undefined }, 'cite')} placeholder="Name, Role at Company" />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 18} min={10} max={40} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Accent colour">
                        <ColorField value={block.accentColor} allowClear onChange={(accentColor) => set({ accentColor }, 'ac')} />
                    </Field>
                    <Field label="Text colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                </Group>
            )

        case 'signature':
            return (
                <Group title="Signature">
                    <Field label="Name">
                        <TextField value={block.name} onChange={(name) => set({ name }, 'name')} />
                    </Field>
                    <Field label="Title">
                        <TextField value={block.title ?? ''} onChange={(title) => set({ title: title || undefined }, 'title')} placeholder="Founder, Acme" />
                    </Field>
                    <Field label="Photo URL" hint="Square images work best; shown as a circle.">
                        <TextField value={block.imageUrl ?? ''} onChange={(imageUrl) => set({ imageUrl: imageUrl || undefined }, 'img')} placeholder="https://…" />
                    </Field>
                    <Field label="Alignment">
                        <Segmented value={block.align ?? 'left'} onChange={(align) => set({ align })} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }]} />
                    </Field>
                </Group>
            )

        case 'progress':
            return (
                <Group title="Progress bar">
                    <Field label="Value">
                        <NumberField value={block.value} min={0} max={100} unit="%" onChange={(value) => set({ value }, 'v')} />
                    </Field>
                    <Field label="Label (optional)">
                        <TextField value={block.label ?? ''} onChange={(label) => set({ label: label || undefined }, 'label')} placeholder="Step 2 of 5" />
                    </Field>
                    <Field label="Height">
                        <NumberField value={block.height ?? 8} min={2} max={40} unit="px" onChange={(height) => set({ height }, 'h')} />
                    </Field>
                    <Field label="Bar colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                    <Field label="Track colour">
                        <ColorField value={block.trackColor} allowClear onChange={(trackColor) => set({ trackColor }, 'track')} />
                    </Field>
                </Group>
            )

        case 'rating':
            return (
                <Group title="Rating">
                    <Field label="Style">
                        <Segmented
                            value={block.mode}
                            onChange={(mode) => set({ mode })}
                            options={[
                                { value: 'stars', label: '★ Stars' },
                                { value: 'numbers', label: '1–5' },
                                { value: 'nps', label: 'NPS 0–10' },
                            ]}
                        />
                    </Field>
                    <Field label="Question">
                        <TextField value={block.question ?? ''} onChange={(question) => set({ question: question || undefined }, 'q')} placeholder="How likely are you to recommend us?" />
                    </Field>
                    <Field label="Response link" hint="Each choice links here with ?score=N added, e.g. your survey tool or {{survey_url}}.">
                        <TextField value={block.url} onChange={(url) => set({ url }, 'url')} placeholder="https://… or {{survey_url}}" />
                    </Field>
                    <div className="flex gap-2">
                        <Field label="Low label">
                            <TextField value={block.lowLabel ?? ''} onChange={(lowLabel) => set({ lowLabel: lowLabel || undefined }, 'low')} placeholder="Not likely" />
                        </Field>
                        <Field label="High label">
                            <TextField value={block.highLabel ?? ''} onChange={(highLabel) => set({ highLabel: highLabel || undefined }, 'high')} placeholder="Very likely" />
                        </Field>
                    </div>
                    <Field label="Alignment">
                        <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                </Group>
            )

        case 'buttons':
            return <ButtonGroupFields block={block} set={set} />

        case 'iconList':
            return (
                <Group title="Icon list">
                    <Field label="Icon">
                        <SelectField
                            value={block.icon}
                            onChange={(icon) => set({ icon: icon as ListIcon })}
                            options={[
                                { value: 'check', label: '✓ Check' },
                                { value: 'cross', label: '✕ Cross' },
                                { value: 'star', label: '★ Star' },
                                { value: 'arrow', label: '→ Arrow' },
                                { value: 'dot', label: '• Dot' },
                                { value: 'number', label: '1 2 3 Numbers' },
                            ]}
                        />
                    </Field>
                    <Field label="Items" hint="Edit the text on the canvas.">
                        <div className="flex gap-1.5">
                            <button type="button" onClick={() => set({ items: [...block.items, 'New item'] })} disabled={block.items.length >= 30} className="flex-1 h-8 inline-flex items-center justify-center gap-1 rounded-md border border-line text-[12px] text-ink hover:border-line-strong disabled:opacity-40">
                                <Plus className="w-3.5 h-3.5" /> Add item
                            </button>
                            <button type="button" disabled={block.items.length <= 1} onClick={() => set({ items: block.items.slice(0, -1) })} className="flex-1 h-8 rounded-md border border-line text-[12px] text-ink hover:border-line-strong disabled:opacity-40">
                                Remove last
                            </button>
                        </div>
                    </Field>
                    <Field label="Icon background">
                        <ColorField value={block.iconBackground} allowClear onChange={(iconBackground) => set({ iconBackground }, 'ibg')} />
                    </Field>
                    <Field label="Icon colour">
                        <ColorField value={block.iconColor ?? '#ffffff'} onChange={(iconColor) => set({ iconColor }, 'ic')} />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 16} min={8} max={32} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Text colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                </Group>
            )

        case 'badge':
            return (
                <Group title="Badge">
                    <Field label="Text">
                        <TextField value={block.text} onChange={(text) => set({ text }, 'text')} placeholder="New" />
                    </Field>
                    <Field label="Alignment">
                        <AlignField value={block.align ?? 'left'} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Background">
                        <ColorField value={block.backgroundColor} allowClear onChange={(backgroundColor) => set({ backgroundColor }, 'bg')} />
                    </Field>
                    <Field label="Text colour">
                        <ColorField value={block.textColor ?? '#ffffff'} onChange={(textColor) => set({ textColor }, 'tc')} />
                    </Field>
                    <Field label="Corner radius">
                        <NumberField value={block.borderRadius ?? 40} min={0} max={40} unit="px" onChange={(v) => set({ borderRadius: v }, 'r')} />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 11} min={8} max={24} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                </Group>
            )

        case 'footer':
            return (
                <Group title="Footer">
                    <Field label="Company name">
                        <TextField value={block.companyName ?? ''} onChange={(companyName) => set({ companyName: companyName || undefined }, 'co')} />
                    </Field>
                    <Field label="Postal address" hint="Required for marketing email in the US (CAN-SPAM) and expected under GDPR.">
                        <TextField value={block.address ?? ''} onChange={(address) => set({ address: address || undefined }, 'addr')} />
                    </Field>
                    <Field label="Note">
                        <TextField value={block.note ?? ''} onChange={(note) => set({ note: note || undefined }, 'note')} placeholder="Why the reader gets this email" />
                    </Field>
                    <Toggle checked={block.showUnsubscribe} onChange={(showUnsubscribe) => set({ showUnsubscribe })} label="Unsubscribe link" />
                    <Toggle checked={block.showPreferences} onChange={(showPreferences) => set({ showPreferences })} label="Email preferences link" />
                    <Toggle checked={block.showViewInBrowser} onChange={(showViewInBrowser) => set({ showViewInBrowser })} label="View in browser link" />
                    <p className="text-[11px] text-ink-muted leading-snug">
                        Links use <code className="font-mono">{'{{unsubscribe_url}}'}</code>, <code className="font-mono">{'{{preferences_url}}'}</code> and{' '}
                        <code className="font-mono">{'{{view_in_browser_url}}'}</code>; your sending platform fills them in.
                    </p>
                    <Field label="Alignment">
                        <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Font size">
                        <NumberField value={block.fontSize ?? 12} min={8} max={20} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
                    </Field>
                    <Field label="Text colour">
                        <ColorField value={block.color} allowClear onChange={(color) => set({ color }, 'color')} />
                    </Field>
                    <Field label="Link colour">
                        <ColorField value={block.linkColor} allowClear onChange={(linkColor) => set({ linkColor }, 'lc')} />
                    </Field>
                </Group>
            )

        case 'calendar':
            return <CalendarFields block={block} set={set} />

        case 'countdown':
            return <CountdownFields block={block} set={set} />

        case 'qrcode':
            return (
                <Group title="QR code">
                    <Field label="Content" hint="A link or text. Merge tags work, e.g. https://site.com/ticket/{{ticket_id}}, giving each reader their own code.">
                        <TextField value={block.data} onChange={(data) => set({ data }, 'data')} placeholder="https://…" />
                    </Field>
                    <Field label="Alt text">
                        <TextField value={block.alt} onChange={(alt) => set({ alt }, 'alt')} placeholder="QR code for your ticket" />
                    </Field>
                    <Field label="Caption (optional)">
                        <TextField value={block.caption ?? ''} onChange={(caption) => set({ caption: caption || undefined }, 'cap')} placeholder="Scan at the entrance" />
                    </Field>
                    <Field label="Size">
                        <NumberField value={block.size ?? 160} min={64} max={400} unit="px" onChange={(size) => set({ size }, 'size')} />
                    </Field>
                    <Field label="Alignment">
                        <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
                    </Field>
                    <Field label="Colour" hint="Keep it dark on a light background so phones can scan it.">
                        <ColorField value={block.color ?? '#000000'} onChange={(color) => set({ color }, 'color')} />
                    </Field>
                    <Field label="Background">
                        <ColorField value={block.backgroundColor ?? '#ffffff'} onChange={(backgroundColor) => set({ backgroundColor }, 'bg')} />
                    </Field>
                </Group>
            )

        case 'html':
            return (
                <Group title="Custom HTML">
                    <Field label="HTML" hint="Scripts, forms, iframes and event handlers are removed when the email is built.">
                        <TextField multiline mono value={block.html} onChange={(html) => set({ html }, 'html')} />
                    </Field>
                </Group>
            )
    }
}

function TableFields({ block, set }: { block: TableBlock; set: SetBlock }) {
    const cols = Math.max(...block.rows.map((r) => r.length))
    const small = 'flex-1 h-8 inline-flex items-center justify-center gap-1 rounded-md border border-line text-[12px] text-ink hover:border-line-strong disabled:opacity-40'

    const addRow = () => set({ rows: [...block.rows, Array(cols).fill('')] })
    const removeRow = () => set({ rows: block.rows.slice(0, -1) })
    const addColumn = () =>
        set({
            rows: block.rows.map((r) => [...r, '']),
            columnAlign: [...(block.columnAlign ?? []), 'left'],
        })
    const removeColumn = () =>
        set({
            rows: block.rows.map((r) => r.slice(0, -1)),
            columnAlign: block.columnAlign?.slice(0, cols - 1),
        })
    const setAlign = (i: number, a: Align) => {
        const columnAlign = Array.from({ length: cols }, (_, j) => block.columnAlign?.[j] ?? 'left')
        columnAlign[i] = a
        set({ columnAlign })
    }

    return (
        <Group title="Table">
            <Field label={`Size: ${block.rows.length} rows × ${cols} columns`} hint="Click a cell on the canvas to edit it. Cells support bold, links and merge tags.">
                <div className="space-y-1.5">
                    <div className="flex gap-1.5">
                        <button type="button" className={small} onClick={addRow} disabled={block.rows.length >= 60}>
                            <Plus className="w-3.5 h-3.5" /> Row
                        </button>
                        <button type="button" className={small} onClick={removeRow} disabled={block.rows.length <= 1}>
                            Remove row
                        </button>
                    </div>
                    <div className="flex gap-1.5">
                        <button type="button" className={small} onClick={addColumn} disabled={cols >= 8}>
                            <Plus className="w-3.5 h-3.5" /> Column
                        </button>
                        <button type="button" className={small} onClick={removeColumn} disabled={cols <= 1}>
                            Remove column
                        </button>
                    </div>
                </div>
            </Field>
            <Toggle checked={!!block.headerRow} onChange={(headerRow) => set({ headerRow })} label="Header row" />
            <Toggle checked={!!block.striped} onChange={(striped) => set({ striped })} label="Striped rows" />
            <Toggle checked={!!block.bordered} onChange={(bordered) => set({ bordered })} label="Cell borders" />
            <Field label="Column alignment">
                <div className="space-y-1.5">
                    {Array.from({ length: cols }, (_, i) => (
                        <div key={i} className="flex items-center gap-2">
                            <span className="w-14 text-[11.5px] text-ink-muted">Col {i + 1}</span>
                            <div className="flex-1">
                                <AlignField value={block.columnAlign?.[i] ?? 'left'} onChange={(a) => setAlign(i, a)} />
                            </div>
                        </div>
                    ))}
                </div>
            </Field>
            <Field label="Font size">
                <NumberField value={block.fontSize ?? 14} min={8} max={32} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
            </Field>
            <Field label="Cell padding">
                <NumberField value={block.cellPadding ?? 10} min={0} max={40} unit="px" onChange={(v) => set({ cellPadding: v }, 'cp')} />
            </Field>
            <Field label="Border colour">
                <ColorField value={block.borderColor} allowClear onChange={(borderColor) => set({ borderColor }, 'bc')} />
            </Field>
            {block.headerRow && (
                <>
                    <Field label="Header background">
                        <ColorField value={block.headerBackgroundColor} allowClear onChange={(headerBackgroundColor) => set({ headerBackgroundColor }, 'hbg')} />
                    </Field>
                    <Field label="Header text colour">
                        <ColorField value={block.headerTextColor} allowClear onChange={(headerTextColor) => set({ headerTextColor }, 'htc')} />
                    </Field>
                </>
            )}
            {block.striped && (
                <Field label="Stripe colour">
                    <ColorField value={block.stripeColor} allowClear onChange={(stripeColor) => set({ stripeColor }, 'sc')} />
                </Field>
            )}
            <Field label="Text colour">
                <ColorField value={block.textColor} allowClear onChange={(textColor) => set({ textColor }, 'tc')} />
            </Field>
        </Group>
    )
}

/** ISO (UTC) ↔ the browser's local "YYYY-MM-DDTHH:mm" for datetime-local inputs. */
function toLocalInput(iso: string): string {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return ''
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function DateTimeField({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return (
        <>
            <input
                type="datetime-local"
                value={toLocalInput(value)}
                onChange={(e) => {
                    const d = new Date(e.target.value)
                    if (!Number.isNaN(d.getTime())) onChange(d.toISOString())
                }}
                className="w-full h-8 px-2.5 text-[12.5px] bg-surface border border-line rounded-md text-ink focus:outline-none focus:border-accent"
            />
            <span className="block text-[11px] text-ink-muted mt-1">Your time zone ({zone}). Readers everywhere see the same moment.</span>
        </>
    )
}

function CountdownFields({ block, set }: { block: CountdownBlock; set: SetBlock }) {
    const presets: Array<[string, number]> = [
        ['+1 day', 1],
        ['+3 days', 3],
        ['+1 week', 7],
    ]
    const ended = new Date(block.endsAt).getTime() < Date.now()
    return (
        <Group title="Countdown timer">
            <Field label="Ends at">
                <DateTimeField value={block.endsAt} onChange={(endsAt) => set({ endsAt }, 'end')} />
            </Field>
            <div className="flex gap-1.5">
                {presets.map(([label, days]) => (
                    <button
                        type="button"
                        key={label}
                        onClick={() => set({ endsAt: new Date(Date.now() + days * 86400e3).toISOString() })}
                        className="flex-1 h-7 rounded-md border border-line text-[11.5px] text-ink hover:border-line-strong"
                    >
                        {label}
                    </button>
                ))}
            </div>
            {ended && <p className="text-[11.5px] text-warning">This time has passed, so the timer shows 00:00:00:00.</p>}
            <p className="text-[11px] text-ink-muted leading-snug">
                The timer is an image our server redraws each time the email is opened, so it counts down live in every inbox.
            </p>
            <Field label="Width">
                <NumberField value={block.width ?? 354} min={160} max={600} unit="px" onChange={(width) => set({ width }, 'w')} />
            </Field>
            <Field label="Alignment">
                <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
            </Field>
            <Field label="Background">
                <ColorField value={block.backgroundColor ?? '#18181b'} onChange={(backgroundColor) => set({ backgroundColor }, 'bg')} />
            </Field>
            <Field label="Digits colour">
                <ColorField value={block.textColor ?? '#ffffff'} onChange={(textColor) => set({ textColor }, 'tc')} />
            </Field>
        </Group>
    )
}

function CalendarFields({ block, set }: { block: CalendarBlock; set: SetBlock }) {
    const toggle = (p: (typeof CALENDAR_PROVIDERS)[number]) => {
        const providers = block.providers.includes(p) ? block.providers.filter((x) => x !== p) : CALENDAR_PROVIDERS.filter((x) => x === p || block.providers.includes(x))
        if (providers.length) set({ providers })
    }
    return (
        <Group title="Add to calendar">
            <Field label="Event title">
                <TextField value={block.title} onChange={(title) => set({ title }, 'title')} />
            </Field>
            <Field label="Starts">
                <DateTimeField value={block.start} onChange={(start) => set({ start }, 'start')} />
            </Field>
            <Field label="Duration">
                <SelectField
                    value={String(block.durationMinutes)}
                    onChange={(v) => set({ durationMinutes: Number(v) })}
                    options={withCurrent(
                        [
                            { label: '15 minutes', value: '15' },
                            { label: '30 minutes', value: '30' },
                            { label: '45 minutes', value: '45' },
                            { label: '1 hour', value: '60' },
                            { label: '1.5 hours', value: '90' },
                            { label: '2 hours', value: '120' },
                            { label: '3 hours', value: '180' },
                            { label: 'All day (8 hours)', value: '480' },
                        ],
                        String(block.durationMinutes),
                    )}
                />
            </Field>
            <Field label="Location">
                <TextField value={block.location ?? ''} onChange={(location) => set({ location: location || undefined }, 'loc')} placeholder="Online, or an address" />
            </Field>
            <Field label="Details">
                <TextField value={block.details ?? ''} onChange={(details) => set({ details: details || undefined }, 'details')} placeholder="Joining link, agenda…" />
            </Field>
            <Field label="Calendars">
                <div className="flex flex-wrap gap-1.5">
                    {CALENDAR_PROVIDERS.map((p) => (
                        <button
                            type="button"
                            key={p}
                            onClick={() => toggle(p)}
                            className={`h-7 px-2.5 rounded-md border text-[11.5px] ${block.providers.includes(p) ? 'border-accent bg-accent-soft/50 text-accent' : 'border-line text-ink-muted hover:text-ink'}`}
                        >
                            {CALENDAR_LABELS[p]}
                        </button>
                    ))}
                </div>
            </Field>
            <Field label="Label above buttons">
                <TextField value={block.label ?? ''} onChange={(label) => set({ label: label || undefined }, 'label')} placeholder="Add to your calendar" />
            </Field>
            <Field label="Alignment">
                <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
            </Field>
            <Field label="Button colour">
                <ColorField value={block.backgroundColor} allowClear onChange={(backgroundColor) => set({ backgroundColor }, 'bg')} />
            </Field>
        </Group>
    )
}

function ButtonGroupFields({ block, set }: { block: ButtonGroupBlock; set: SetBlock }) {
    const update = (i: number, patch: Partial<ButtonGroupBlock['buttons'][number]>, key?: string) => {
        const buttons = block.buttons.map((b, j) => (j === i ? { ...b, ...patch } : b))
        set({ buttons }, key && `${key}${i}`)
    }
    return (
        <Group title="Buttons">
            {block.buttons.map((b, i) => (
                <div key={i} className="rounded-md border border-line p-2.5 space-y-2">
                    <div className="flex items-center justify-between">
                        <span className="text-[11.5px] font-medium text-ink">Button {i + 1}</span>
                        {block.buttons.length > 1 && (
                            <button type="button" title="Remove" onClick={() => set({ buttons: block.buttons.filter((_, j) => j !== i) })} className="text-ink-muted hover:text-error">
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    <TextField value={b.text} onChange={(text) => update(i, { text }, 'text')} placeholder="Label" />
                    <TextField value={b.href} onChange={(href) => update(i, { href }, 'href')} placeholder="https://" />
                    <Segmented value={b.variant} onChange={(variant) => update(i, { variant })} options={[{ value: 'filled', label: 'Filled' }, { value: 'outline', label: 'Outline' }]} />
                    <ColorField value={b.backgroundColor} allowClear onChange={(backgroundColor) => update(i, { backgroundColor }, 'bg')} />
                </div>
            ))}
            {block.buttons.length < 3 && (
                <button
                    type="button"
                    onClick={() => set({ buttons: [...block.buttons, { text: 'Button', href: 'https://', variant: 'outline' }] })}
                    className="w-full h-8 inline-flex items-center justify-center gap-1 rounded-md border border-dashed border-line text-[12px] text-ink-muted hover:text-ink hover:border-line-strong"
                >
                    <Plus className="w-3.5 h-3.5" /> Add button
                </button>
            )}
            <Field label="Alignment">
                <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
            </Field>
            <Field label="Corner radius">
                <NumberField value={block.borderRadius ?? 6} min={0} max={100} unit="px" onChange={(v) => set({ borderRadius: v }, 'r')} />
            </Field>
            <Field label="Font size">
                <NumberField value={block.fontSize ?? 15} min={8} max={32} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
            </Field>
        </Group>
    )
}

function ButtonFields({ block, set }: { block: ButtonBlock; set: SetBlock }) {
    return (
        <Group title="Button">
            <Field label="Label">
                <TextField value={block.text} onChange={(text) => set({ text }, 'text')} />
            </Field>
            <Field label="Link" hint="https://, mailto:, tel: or a merge tag such as {{cta_url}}">
                <TextField value={block.href} onChange={(href) => set({ href }, 'href')} placeholder="https://" />
            </Field>
            <Field label="Alignment">
                <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
            </Field>
            <Toggle checked={!!block.fullWidth} onChange={(fullWidth) => set({ fullWidth })} label="Full width" />
            <Field label="Button colour">
                <ColorField value={block.backgroundColor} allowClear onChange={(backgroundColor) => set({ backgroundColor }, 'bg')} />
            </Field>
            <Field label="Text colour">
                <ColorField value={block.textColor ?? '#ffffff'} onChange={(textColor) => set({ textColor }, 'tc')} />
            </Field>
            <Field label="Font size">
                <NumberField value={block.fontSize ?? 16} min={8} max={48} unit="px" onChange={(v) => set({ fontSize: v }, 'fs')} />
            </Field>
            <Field label="Corner radius">
                <NumberField value={block.borderRadius ?? 6} min={0} max={100} unit="px" onChange={(v) => set({ borderRadius: v }, 'radius')} />
            </Field>
            <Field label="Inner padding">
                <SpacingField value={block.innerPadding ?? { top: 12, right: 24, bottom: 12, left: 24 }} onChange={(innerPadding) => set({ innerPadding }, 'ipad')} />
            </Field>
        </Group>
    )
}

const MAX_INLINE_IMAGE_BYTES = 1024 * 1024

function ImageFields({ block, set }: { block: ImageBlock; set: SetBlock }) {
    const fileRef = useRef<HTMLInputElement>(null)
    const [error, setError] = useState<string | null>(null)

    const onFile = (file: File) => {
        setError(null)
        if (!/^image\/(png|jpe?g|gif|webp)$/.test(file.type)) return setError('Use a PNG, JPG, GIF or WebP image.')
        if (file.size > MAX_INLINE_IMAGE_BYTES) return setError('Images over 1MB make emails slow and get clipped. Compress it, or host it and paste the URL.')
        const reader = new FileReader()
        reader.onload = () => set({ src: String(reader.result) })
        reader.readAsDataURL(file)
    }

    return (
        <Group title="Image">
            <Field label="Image URL" hint="Hosted images keep emails small. Uploads are embedded in the HTML.">
                <TextField value={block.src.startsWith('data:') ? '' : block.src} onChange={(src) => set({ src }, 'src')} placeholder={block.src.startsWith('data:') ? 'Embedded upload' : 'https://…'} />
            </Field>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
            <button type="button" onClick={() => fileRef.current?.click()} className="w-full h-8 inline-flex items-center justify-center gap-1.5 rounded-md border border-line text-[12px] text-ink hover:border-line-strong">
                <Upload className="w-3.5 h-3.5" /> Upload image
            </button>
            {error && <p className="text-[11.5px] text-error">{error}</p>}
            <Field label="Alt text" hint="Describe the image. Shown when images are blocked and read aloud by screen readers.">
                <TextField value={block.alt} onChange={(alt) => set({ alt }, 'alt')} placeholder="e.g. Woman holding the new blue backpack" />
            </Field>
            <Field label="Link (optional)">
                <TextField value={block.href ?? ''} onChange={(href) => set({ href: href || undefined }, 'href')} placeholder="https://" />
            </Field>
            <Toggle checked={!block.width} onChange={(full) => set({ width: full ? null : 300 })} label="Fill column width" />
            {block.width ? (
                <Field label="Width">
                    <NumberField value={block.width} min={16} max={1200} unit="px" onChange={(width) => set({ width }, 'w')} />
                </Field>
            ) : null}
            <Field label="Alignment">
                <AlignField value={block.align ?? 'center'} onChange={(align) => set({ align })} />
            </Field>
            <Field label="Corner radius">
                <NumberField value={block.borderRadius ?? 0} min={0} max={200} unit="px" onChange={(v) => set({ borderRadius: v }, 'radius')} />
            </Field>
        </Group>
    )
}

// ── Checks tab ───────────────────────────────────────────────────────

const LEVEL_ICON: Record<CheckLevel, ReactNode> = {
    error: <AlertCircle className="w-4 h-4 text-error flex-shrink-0" />,
    warning: <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0" />,
    info: <Info className="w-4 h-4 text-ink-subtle flex-shrink-0" />,
}

function ChecksTab({ checks, onJump }: { checks: CheckResult[]; onJump: (c: CheckResult) => void }) {
    if (!checks.length)
        return (
            <div className="p-6 text-center">
                <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-2" />
                <p className="font-serif text-[15px] text-ink">All checks passed</p>
                <p className="text-[12px] text-ink-muted mt-1">Links, accessibility, size and deliverability look good.</p>
            </div>
        )
    return (
        <ul className="divide-y divide-line">
            {checks.map((c) => (
                <li key={c.id}>
                    <button type="button" onClick={() => onJump(c)} disabled={!c.target} className="w-full text-left px-4 py-3 flex gap-2.5 hover:bg-surface-sunken/60 disabled:hover:bg-transparent disabled:cursor-default">
                        {LEVEL_ICON[c.level]}
                        <span className="min-w-0">
                            <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-subtle">{c.category}</span>
                            <span className="block text-[12.5px] text-ink leading-snug mt-0.5">{c.message}</span>
                            {c.target && <span className="block text-[11px] text-accent mt-1">Show me →</span>}
                        </span>
                    </button>
                </li>
            ))}
        </ul>
    )
}
