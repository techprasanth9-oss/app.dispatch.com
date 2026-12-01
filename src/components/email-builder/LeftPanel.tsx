import { useDraggable } from '@dnd-kit/core'
import {
    AlignLeft,
    Code2,
    Heading,
    Image as ImageIcon,
    Layers,
    LayoutGrid,
    List,
    Menu,
    Minus,
    MousePointerClick,
    MoveVertical,
    PanelsTopLeft,
    PlaySquare,
    Share2,
    Shapes,
    Bookmark,
    X,
    Table2,
    Ticket,
    Quote,
    UserRound,
    Gauge,
    Star,
    RectangleHorizontal,
    ListChecks,
    Tag,
    Scale,
    CalendarPlus,
    Timer,
    QrCode,
} from 'lucide-react'
import type { SavedSection } from '../../services/blockService'
import { useState, type ReactNode } from 'react'
import {
    BLOCK_LABELS,
    LAYOUT_PRESETS,
    createBlock,
    createSection,
    plainText,
    cloneWithNewIds,
    type Block,
    type BlockType,
    type BrandKit,
} from './document'
import { PREBUILT_SECTIONS } from './prebuilt'
import type { EmailEditor } from './store'

const BLOCK_ICONS: Record<BlockType, ReactNode> = {
    heading: <Heading className="w-4 h-4" />,
    text: <AlignLeft className="w-4 h-4" />,
    list: <List className="w-4 h-4" />,
    button: <MousePointerClick className="w-4 h-4" />,
    image: <ImageIcon className="w-4 h-4" />,
    video: <PlaySquare className="w-4 h-4" />,
    divider: <Minus className="w-4 h-4" />,
    spacer: <MoveVertical className="w-4 h-4" />,
    social: <Share2 className="w-4 h-4" />,
    menu: <Menu className="w-4 h-4" />,
    html: <Code2 className="w-4 h-4" />,
    table: <Table2 className="w-4 h-4" />,
    coupon: <Ticket className="w-4 h-4" />,
    quote: <Quote className="w-4 h-4" />,
    signature: <UserRound className="w-4 h-4" />,
    progress: <Gauge className="w-4 h-4" />,
    rating: <Star className="w-4 h-4" />,
    buttons: <RectangleHorizontal className="w-4 h-4" />,
    iconList: <ListChecks className="w-4 h-4" />,
    badge: <Tag className="w-4 h-4" />,
    footer: <Scale className="w-4 h-4" />,
    calendar: <CalendarPlus className="w-4 h-4" />,
    countdown: <Timer className="w-4 h-4" />,
    qrcode: <QrCode className="w-4 h-4" />,
}

const BLOCK_GROUPS: Array<{ label: string; types: BlockType[] }> = [
    { label: 'Basics', types: ['heading', 'text', 'image', 'button', 'buttons', 'list', 'divider', 'spacer'] },
    { label: 'Content', types: ['table', 'iconList', 'quote', 'badge', 'coupon', 'signature', 'progress'] },
    { label: 'Engagement', types: ['countdown', 'rating', 'calendar', 'qrcode'] },
    { label: 'Media & links', types: ['social', 'menu', 'video', 'footer', 'html'] },
]

type Tab = 'blocks' | 'sections' | 'layers'

interface LeftPanelProps {
    editor: EmailEditor
    brand: BrandKit | null
    savedSections: SavedSection[]
    onDeleteSaved: (id: string) => void
}

export default function LeftPanel({ editor, brand, savedSections, onDeleteSaved }: LeftPanelProps) {
    const [tab, setTab] = useState<Tab>('blocks')

    return (
        <aside className="w-[264px] flex-shrink-0 border-r border-line bg-surface flex flex-col overflow-hidden">
            <div className="flex border-b border-line">
                <TabButton active={tab === 'blocks'} onClick={() => setTab('blocks')} icon={<Shapes className="w-3.5 h-3.5" />}>
                    Content
                </TabButton>
                <TabButton active={tab === 'sections'} onClick={() => setTab('sections')} icon={<PanelsTopLeft className="w-3.5 h-3.5" />}>
                    Sections
                </TabButton>
                <TabButton active={tab === 'layers'} onClick={() => setTab('layers')} icon={<Layers className="w-3.5 h-3.5" />}>
                    Layers
                </TabButton>
            </div>

            <div className="flex-1 overflow-y-auto p-3">
                {tab === 'blocks' && <BlocksTab editor={editor} />}
                {tab === 'sections' && <SectionsTab editor={editor} brand={brand} saved={savedSections} onDeleteSaved={onDeleteSaved} />}
                {tab === 'layers' && <LayersTab editor={editor} />}
            </div>
        </aside>
    )
}

function TabButton({ active, onClick, icon, children }: { active: boolean; onClick: () => void; icon: ReactNode; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`flex-1 h-10 inline-flex items-center justify-center gap-1.5 text-[12px] font-medium border-b-2 -mb-px transition-colors ${
                active ? 'border-accent text-ink' : 'border-transparent text-ink-muted hover:text-ink'
            }`}
        >
            {icon}
            {children}
        </button>
    )
}

function GroupLabel({ children }: { children: ReactNode }) {
    return <h4 className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-subtle mb-2 mt-1">{children}</h4>
}

/** Adds to the selected column, else to the last section, else a new section. */
function addBlockSmart(editor: EmailEditor, type: BlockType) {
    const block = createBlock(type)
    const { doc, selection } = editor
    if (selection?.kind === 'block') {
        for (const s of doc.sections)
            for (const c of s.columns) {
                const i = c.blocks.findIndex((b) => b.id === selection.id)
                if (i !== -1) return editor.insertBlock(block, c.id, i + 1)
            }
    }
    if (selection?.kind === 'column') return editor.insertBlock(block, selection.id)
    if (selection?.kind === 'section') {
        const s = doc.sections.find((x) => x.id === selection.id)
        if (s) return editor.insertBlock(block, s.columns[0].id)
    }
    const section = createSection('1', [block])
    editor.insertSection(section)
    editor.select({ kind: 'block', id: block.id })
}

function BlocksTab({ editor }: { editor: EmailEditor }) {
    return (
        <>
            <p className="text-[11.5px] text-ink-muted mb-3 leading-snug">Drag onto the canvas, or click to add below the selection.</p>
            {BLOCK_GROUPS.map((group) => (
                <div key={group.label}>
                    <GroupLabel>{group.label}</GroupLabel>
                    <div className="grid grid-cols-2 gap-2 mb-5">
                        {group.types.map((type) => (
                            <PaletteTile key={type} id={`new-block:${type}`} icon={BLOCK_ICONS[type]} label={BLOCK_LABELS[type]} onClick={() => addBlockSmart(editor, type)} />
                        ))}
                    </div>
                </div>
            ))}

            <GroupLabel>Layouts</GroupLabel>
            <div className="grid grid-cols-2 gap-2">
                {Object.entries(LAYOUT_PRESETS).map(([key, preset]) => (
                    <PaletteTile
                        key={key}
                        id={`new-section:${key}`}
                        label={preset.label}
                        icon={
                            <div className="flex gap-0.5 w-12 h-5">
                                {preset.widths.map((w, i) => (
                                    <div key={i} className="h-full rounded-[2px] bg-current opacity-40" style={{ width: `${w}%` }} />
                                ))}
                            </div>
                        }
                        onClick={() => editor.insertSection(createSection(key))}
                    />
                ))}
            </div>
        </>
    )
}

function SectionsTab({
    editor,
    brand,
    saved,
    onDeleteSaved,
}: {
    editor: EmailEditor
    brand: BrandKit | null
    saved: SavedSection[]
    onDeleteSaved: (id: string) => void
}) {
    return (
        <>
            <GroupLabel>Saved sections</GroupLabel>
            {saved.length === 0 ? (
                <p className="text-[11.5px] text-ink-muted mb-4 leading-snug">
                    Hover a section on the canvas and click the bookmark to reuse it in any email in this workspace.
                </p>
            ) : (
                <div className="space-y-2 mb-5">
                    {saved.map((s) => (
                        <div key={s._id} className="relative group/saved">
                            <PaletteTile
                                id={`new-saved:${s._id}`}
                                wide
                                icon={<Bookmark className="w-4 h-4" />}
                                label={s.name}
                                description={s.scope === 'global' ? 'Shared by Mailix' : 'Saved in this workspace'}
                                onClick={() => {
                                    const section = s.editorData.sections?.[0]
                                    if (section) editor.insertSection(cloneWithNewIds(section))
                                }}
                            />
                            {s.scope === 'workspace' && (
                                <button
                                    type="button"
                                    title="Delete saved section"
                                    onClick={() => onDeleteSaved(s._id)}
                                    className="absolute top-1.5 right-1.5 w-6 h-6 inline-flex items-center justify-center rounded text-ink-subtle hover:text-error hover:bg-error/10 opacity-0 group-hover/saved:opacity-100"
                                >
                                    <X className="w-3.5 h-3.5" />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}

            <GroupLabel>Ready-made sections</GroupLabel>
            {brand && <p className="text-[11.5px] text-ink-muted mb-2">Using your brand kit’s logo, footer and social links.</p>}
            <div className="space-y-2">
                {Object.entries(PREBUILT_SECTIONS).map(([key, preset]) => (
                    <PaletteTile
                        key={key}
                        id={`new-prebuilt:${key}`}
                        wide
                        icon={<LayoutGrid className="w-4 h-4" />}
                        label={preset.label}
                        description={preset.description}
                        onClick={() => editor.insertSection(preset.create(brand))}
                    />
                ))}
            </div>
        </>
    )
}

function PaletteTile({
    id,
    icon,
    label,
    description,
    wide,
    onClick,
}: {
    id: string
    icon: ReactNode
    label: string
    description?: string
    wide?: boolean
    onClick: () => void
}) {
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id })
    return (
        <button
            type="button"
            ref={setNodeRef}
            {...listeners}
            {...attributes}
            onClick={onClick}
            className={[
                'w-full rounded-md border bg-surface text-ink-muted transition-all cursor-grab active:cursor-grabbing',
                'hover:border-accent/40 hover:text-accent hover:shadow-[0_2px_8px_-4px_rgba(20,20,20,0.12)]',
                wide ? 'flex items-center gap-3 p-3 text-left' : 'flex flex-col items-center justify-center gap-1.5 h-[68px]',
                isDragging ? 'opacity-40 border-accent' : 'border-line',
            ].join(' ')}
        >
            <span className={wide ? 'w-8 h-8 rounded bg-surface-sunken flex items-center justify-center flex-shrink-0' : ''}>{icon}</span>
            <span className="min-w-0">
                <span className={`block text-ink font-medium ${wide ? 'text-[12.5px]' : 'text-[11.5px]'}`}>{label}</span>
                {description && <span className="block text-[11px] text-ink-muted truncate">{description}</span>}
            </span>
        </button>
    )
}

function blockSummary(block: Block): string {
    switch (block.type) {
        case 'text':
        case 'heading':
            return plainText(block.html) || BLOCK_LABELS[block.type]
        case 'button':
            return block.text
        case 'image':
            return block.alt || 'Image'
        case 'list':
            return plainText(block.items[0] ?? '') || 'List'
        case 'quote':
            return plainText(block.html) || 'Quote'
        case 'coupon':
            return block.code || 'Coupon'
        case 'signature':
            return block.name || 'Signature'
        case 'badge':
            return block.text || 'Badge'
        case 'calendar':
            return block.title || 'Calendar'
        default:
            return BLOCK_LABELS[block.type]
    }
}

function LayersTab({ editor }: { editor: EmailEditor }) {
    const { doc, selection } = editor
    if (!doc.sections.length) return <p className="text-[12px] text-ink-muted p-2">Nothing here yet.</p>

    const row = (active: boolean) =>
        `w-full flex items-center gap-2 px-2 h-7 rounded text-left text-[12px] truncate ${
            active ? 'bg-accent-soft text-accent font-medium' : 'text-ink hover:bg-surface-sunken'
        }`

    return (
        <div className="space-y-1">
            {doc.sections.map((section, si) => (
                <div key={section.id}>
                    <button type="button" className={row(selection?.kind === 'section' && selection.id === section.id)} onClick={() => editor.select({ kind: 'section', id: section.id })}>
                        <PanelsTopLeft className="w-3.5 h-3.5 flex-shrink-0 opacity-60" />
                        Section {si + 1}
                        <span className="ml-auto text-[10.5px] text-ink-subtle">{section.columns.length} col</span>
                    </button>
                    {section.columns.map((col, ci) => (
                        <div key={col.id} className="ml-3 border-l border-line pl-2">
                            {section.columns.length > 1 && (
                                <button type="button" className={row(selection?.kind === 'column' && selection.id === col.id)} onClick={() => editor.select({ kind: 'column', id: col.id })}>
                                    <span className="text-ink-muted">Column {ci + 1}</span>
                                </button>
                            )}
                            {col.blocks.map((block) => (
                                <button
                                    type="button"
                                    key={block.id}
                                    className={row(selection?.kind === 'block' && selection.id === block.id)}
                                    onClick={() => editor.select({ kind: 'block', id: block.id })}
                                >
                                    <span className="flex-shrink-0 opacity-60">{BLOCK_ICONS[block.type]}</span>
                                    <span className="truncate">{blockSummary(block)}</span>
                                </button>
                            ))}
                        </div>
                    ))}
                </div>
            ))}
        </div>
    )
}
