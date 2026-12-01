import { useDraggable, useDroppable } from '@dnd-kit/core'
import { ArrowDown, ArrowUp, BookmarkPlus, Copy, EyeOff, GripVertical, Plus, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import BlockView from './BlockView'
import { useDropIndicator } from './dnd'
import { BLOCK_LABELS, type Block, type Column, type EmailDocument, type Section, type Spacing } from './document'
import type { EmailEditor } from './store'

const pad = (s: Spacing | undefined, fallback: string) =>
    s ? `${s.top}px ${s.right}px ${s.bottom}px ${s.left}px` : fallback

interface CanvasProps {
    editor: EmailEditor
    device: 'desktop' | 'mobile'
    variables: Array<{ slug: string; name: string }>
    onAddFirstSection: () => void
    onSaveSection: (section: Section) => void
}

export default function Canvas({ editor, device, variables, onAddFirstSection, onSaveSection }: CanvasProps) {
    const { doc } = editor
    const width = device === 'mobile' ? 375 : doc.settings.width

    return (
        <div
            className="min-h-full py-10 px-6 flex justify-center"
            style={{ backgroundColor: doc.settings.backgroundColor }}
            onClick={() => editor.select(null)}
        >
            <div
                style={{ width, maxWidth: '100%', direction: doc.settings.direction ?? 'ltr' }}
                className="transition-[width] duration-300"
            >
                {doc.sections.map((section, i) => (
                    <SectionView
                        key={section.id}
                        section={section}
                        index={i}
                        total={doc.sections.length}
                        doc={doc}
                        editor={editor}
                        device={device}
                        variables={variables}
                        onSave={() => onSaveSection(section)}
                    />
                ))}
                <CanvasEnd empty={doc.sections.length === 0} onAdd={onAddFirstSection} />
            </div>
        </div>
    )
}

function CanvasEnd({ empty, onAdd }: { empty: boolean; onAdd: () => void }) {
    const { setNodeRef, isOver } = useDroppable({ id: 'canvas-end' })
    return (
        <div
            ref={setNodeRef}
            className={[
                'mt-3 rounded-lg border-2 border-dashed flex flex-col items-center justify-center text-center transition-colors',
                empty ? 'h-64' : 'h-20',
                isOver ? 'border-accent bg-accent-soft/50' : 'border-ink/15 bg-surface/40',
            ].join(' ')}
            onClick={(e) => e.stopPropagation()}
        >
            {empty && (
                <>
                    <p className="font-serif text-[17px] text-ink mb-1">Start your email</p>
                    <p className="text-[12.5px] text-ink-muted mb-4 max-w-xs">
                        Drag a layout or block from the left panel, or start with a single column.
                    </p>
                </>
            )}
            <button
                type="button"
                onClick={onAdd}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-surface border border-line text-[12px] font-medium text-ink hover:border-line-strong"
            >
                <Plus className="w-3.5 h-3.5" /> Add section
            </button>
        </div>
    )
}

function Indicator({ id }: { id: string }) {
    const indicator = useDropIndicator()
    if (indicator?.overId !== id) return null
    return (
        <div
            className={`absolute left-0 right-0 h-[3px] bg-accent rounded-full z-20 pointer-events-none ${
                indicator.position === 'before' ? '-top-[2px]' : '-bottom-[2px]'
            }`}
        />
    )
}

function HiddenBadge({ hidden }: { hidden: boolean }) {
    if (!hidden) return null
    return (
        <span className="absolute top-1 right-1 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-ink/70 text-paper text-[10px]">
            <EyeOff className="w-3 h-3" /> Hidden on this device
        </span>
    )
}

interface SectionProps {
    section: Section
    index: number
    total: number
    doc: EmailDocument
    editor: EmailEditor
    device: 'desktop' | 'mobile'
    variables: Array<{ slug: string; name: string }>
    onSave: () => void
}

function SectionView({ section, index, total, doc, editor, device, variables, onSave }: SectionProps) {
    const dndId = `section:${section.id}`
    const drop = useDroppable({ id: dndId })
    const drag = useDraggable({ id: dndId })
    const selected = editor.selection?.kind === 'section' && editor.selection.id === section.id
    const hidden = section.hideOn === device
    const stack = device === 'mobile' && section.stackOnMobile !== false

    return (
        <div
            ref={drop.setNodeRef}
            className={`group/section relative ${drag.isDragging ? 'opacity-40' : ''}`}
            onClick={(e) => {
                e.stopPropagation()
                editor.select({ kind: 'section', id: section.id })
            }}
        >
            <Indicator id={dndId} />
            <HiddenBadge hidden={hidden} />

            {/* Section toolbar */}
            <div
                className={`absolute -left-11 top-0 z-20 flex flex-col gap-0.5 p-0.5 rounded-md bg-surface border border-line shadow-sm ${
                    selected ? 'opacity-100' : 'opacity-0 group-hover/section:opacity-100'
                } transition-opacity`}
                onClick={(e) => e.stopPropagation()}
            >
                <ToolButton title="Drag section" refFn={drag.setActivatorNodeRef} {...drag.listeners} {...drag.attributes}>
                    <GripVertical className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Move up" disabled={index === 0} onClick={() => editor.moveSection(index, index - 1)}>
                    <ArrowUp className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Move down" disabled={index === total - 1} onClick={() => editor.moveSection(index, index + 1)}>
                    <ArrowDown className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Save to saved sections" onClick={onSave}>
                    <BookmarkPlus className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Duplicate section" onClick={() => editor.duplicateSection(section.id)}>
                    <Copy className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Delete section" danger onClick={() => editor.removeSection(section.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                </ToolButton>
            </div>

            <div
                className={[
                    'relative outline-offset-0 transition-[outline-color]',
                    selected ? 'outline outline-2 outline-accent' : 'outline outline-1 outline-transparent group-hover/section:outline-accent/40',
                    hidden ? 'opacity-35' : '',
                ].join(' ')}
                style={{
                    backgroundColor: section.backgroundColor ?? doc.settings.contentBackgroundColor,
                    backgroundImage: section.backgroundImage ? `url(${section.backgroundImage})` : undefined,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    padding: pad(section.padding, '16px 24px'),
                    borderRadius: section.borderRadius,
                }}
            >
                <div className={stack ? 'flex flex-col' : 'flex'}>
                    {section.columns.map((col) => (
                        <ColumnView
                            key={col.id}
                            column={col}
                            width={stack ? 100 : col.width ?? 100 / section.columns.length}
                            doc={doc}
                            editor={editor}
                            device={device}
                            variables={variables}
                        />
                    ))}
                </div>
            </div>
        </div>
    )
}

interface ColumnProps {
    column: Column
    width: number
    doc: EmailDocument
    editor: EmailEditor
    device: 'desktop' | 'mobile'
    variables: Array<{ slug: string; name: string }>
}

function ColumnView({ column, width, doc, editor, device, variables }: ColumnProps) {
    const { setNodeRef, isOver } = useDroppable({ id: `column:${column.id}` })
    const empty = column.blocks.length === 0

    return (
        <div
            ref={setNodeRef}
            style={{
                width: `${width}%`,
                backgroundColor: column.backgroundColor,
                padding: column.padding ? pad(column.padding, '0') : undefined,
                alignSelf: { top: 'flex-start', middle: 'center', bottom: 'flex-end' }[column.verticalAlign ?? 'top'],
            }}
            className={`relative min-w-0 ${isOver && empty ? 'bg-accent-soft/60' : ''}`}
        >
            {empty ? (
                <div
                    className={`m-1 h-20 rounded border-2 border-dashed flex items-center justify-center text-[11.5px] ${
                        isOver ? 'border-accent text-accent' : 'border-ink/15 text-ink-subtle'
                    }`}
                >
                    Drop content here
                </div>
            ) : (
                column.blocks.map((block) => (
                    <BlockFrame
                        key={block.id}
                        block={block}
                        doc={doc}
                        editor={editor}
                        device={device}
                        variables={variables}
                    />
                ))
            )}
        </div>
    )
}

interface BlockFrameProps {
    block: Block
    doc: EmailDocument
    editor: EmailEditor
    device: 'desktop' | 'mobile'
    variables: Array<{ slug: string; name: string }>
}

function BlockFrame({ block, doc, editor, device, variables }: BlockFrameProps) {
    const dndId = `block:${block.id}`
    const drop = useDroppable({ id: dndId })
    const drag = useDraggable({ id: dndId })
    const selected = editor.selection?.kind === 'block' && editor.selection.id === block.id
    const hidden = block.hideOn === device

    return (
        <div
            ref={drop.setNodeRef}
            className={`group/block relative ${drag.isDragging ? 'opacity-30' : ''}`}
            onClick={(e) => {
                e.stopPropagation()
                editor.select({ kind: 'block', id: block.id })
            }}
        >
            <Indicator id={dndId} />
            <HiddenBadge hidden={hidden} />

            {/* Block toolbar */}
            <div
                className={`absolute -top-3 right-1 z-20 flex items-center gap-0.5 p-0.5 rounded-md bg-accent text-white shadow-sm ${
                    selected ? 'opacity-100' : 'opacity-0 group-hover/block:opacity-100'
                } transition-opacity`}
                onClick={(e) => e.stopPropagation()}
            >
                <span className="px-1.5 text-[10px] font-semibold uppercase tracking-wider">{BLOCK_LABELS[block.type]}</span>
                <ToolButton title="Drag" light refFn={drag.setActivatorNodeRef} {...drag.listeners} {...drag.attributes}>
                    <GripVertical className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Duplicate (⌘D)" light onClick={() => editor.duplicateBlock(block.id)}>
                    <Copy className="w-3.5 h-3.5" />
                </ToolButton>
                <ToolButton title="Delete (Del)" light onClick={() => editor.removeBlock(block.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                </ToolButton>
            </div>

            <div
                className={[
                    'relative',
                    selected ? 'outline outline-2 outline-accent' : 'outline outline-1 outline-transparent group-hover/block:outline-accent/50',
                    hidden ? 'opacity-35' : '',
                ].join(' ')}
            >
                <BlockView
                    block={block}
                    settings={doc.settings}
                    variables={variables}
                    onChange={(patch) => editor.updateBlock(block.id, patch)}
                />
            </div>
        </div>
    )
}

interface ToolButtonProps {
    title: string
    children: ReactNode
    onClick?: () => void
    disabled?: boolean
    danger?: boolean
    light?: boolean
    refFn?: (el: HTMLElement | null) => void
    [key: string]: unknown
}

function ToolButton({ title, children, onClick, disabled, danger, light, refFn, ...rest }: ToolButtonProps) {
    return (
        <button
            type="button"
            ref={refFn as any}
            title={title}
            aria-label={title}
            disabled={disabled}
            onClick={onClick}
            {...rest}
            className={[
                'w-6 h-6 inline-flex items-center justify-center rounded transition-colors disabled:opacity-30',
                light
                    ? 'text-white/85 hover:text-white hover:bg-white/15'
                    : danger
                      ? 'text-ink-muted hover:text-error hover:bg-error/10'
                      : 'text-ink-muted hover:text-ink hover:bg-surface-sunken',
                refFn ? 'cursor-grab active:cursor-grabbing' : '',
            ].join(' ')}
        >
            {children}
        </button>
    )
}
