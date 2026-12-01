import {
    DndContext,
    DragOverlay,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
    type DragMoveEvent,
    type DragStartEvent,
} from '@dnd-kit/core'
import { useRouter } from '@tanstack/react-router'
import {
    ArrowLeft,
    Braces,
    Check,
    ChevronDown,
    CloudUpload,
    Download,
    Eye,
    FileCode,
    History,
    Loader2,
    Monitor,
    Redo2,
    Send,
    Smartphone,
    Undo2,
    Upload,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth } from '../../store/authContext'
import {
    createTemplate,
    exportTemplate,
    getTemplate,
    renderDocument,
    sendTestEmail,
    updateTemplate,
    type TemplateVariable,
} from '../../services/templateService'
import { getWorkspace, updateWorkspace } from '../../services/workspaceService'
import { deleteSavedSection, listSavedSections, saveSection, type SavedSection } from '../../services/blockService'
import Toast from '../common/Toast'
import SendTestEmailDialog from './SendTestEmailDialog'
import VariablesPanel from './VariablesPanel'
import VersionHistoryPanel from './VersionHistoryPanel'
import Canvas from './Canvas'
import type { RenderStats } from './checks'
import { collisionDetection, DropIndicatorContext, isSectionDrag, type DropIndicator } from './dnd'
import {
    BLOCK_LABELS,
    LAYOUT_PRESETS,
    applyBrandKit,
    cloneWithNewIds,
    createBrandedDocument,
    createBlock,
    createDocument,
    createSection,
    findBlock,
    findColumn,
    toDocument,
    uid,
    type Block,
    type BlockType,
    type BrandKit,
    type Section,
} from './document'
import Inspector from './Inspector'
import LeftPanel from './LeftPanel'
import { PREBUILT_SECTIONS } from './prebuilt'
import PreviewDialog from './PreviewDialog'
import { useEmailEditor } from './store'

const AUTOSAVE_MS = 3000
const STATS_MS = 1500

type Clip = { kind: 'block'; block: Block } | { kind: 'section'; section: Section }

function isTyping(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null
    return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

function download(name: string, content: string, mime: string) {
    const url = URL.createObjectURL(new Blob([content], { type: mime }))
    const a = Object.assign(document.createElement('a'), { href: url, download: name })
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
}

export default function EmailBuilder({ templateId: initialTemplateId }: { templateId?: string }) {
    const router = useRouter()
    const { workspaceId } = useAuth()
    const editor = useEmailEditor()
    const { doc } = editor

    const [templateId, setTemplateId] = useState<string | null>(initialTemplateId ?? null)
    const [name, setName] = useState('Untitled email')
    const [subject, setSubject] = useState('')
    const [variables, setVariables] = useState<TemplateVariable[]>([])
    const [version, setVersion] = useState(1)
    const [loading, setLoading] = useState(!!initialTemplateId)
    const [saving, setSaving] = useState(false)
    const [savedSnapshot, setSavedSnapshot] = useState<string>(() => JSON.stringify(createDocument()))
    const [savedMeta, setSavedMeta] = useState({ name: 'Untitled email', subject: '' })

    const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
    const [stats, setStats] = useState<RenderStats | null>(null)
    const [detectedVars, setDetectedVars] = useState<Array<{ slug: string; name: string }>>([])

    const [showPreview, setShowPreview] = useState(false)
    const [showTestSend, setShowTestSend] = useState(false)
    const [showVariables, setShowVariables] = useState(false)
    const [showHistory, setShowHistory] = useState(false)
    const [showImport, setShowImport] = useState(false)
    const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

    const [brandKit, setBrandKit] = useState<BrandKit | null>(null)
    const [canEditBrand, setCanEditBrand] = useState(false)
    const [savedSections, setSavedSections] = useState<SavedSection[]>([])

    const clipboard = useRef<Clip | null>(null)
    const savingRef = useRef(false)

    const dirty = JSON.stringify(doc) !== savedSnapshot || name !== savedMeta.name || subject !== savedMeta.subject

    // ── Load ─────────────────────────────────────────────────────────
    useEffect(() => {
        // After the first save the URL gains ?id= for the template we already hold
        if (!initialTemplateId || (initialTemplateId === templateId && !loading)) return
        setLoading(true)
        let cancelled = false
        getTemplate(initialTemplateId)
            .then(({ data }) => {
                if (cancelled) return
                const loaded = toDocument(data.editorData)
                editor.reset(loaded)
                setTemplateId(data._id)
                setName(data.name)
                setSubject(data.subjectLine ?? '')
                setVariables(data.variables ?? [])
                setVersion(data.version ?? 1)
                setSavedSnapshot(JSON.stringify(loaded))
                setSavedMeta({ name: data.name, subject: data.subjectLine ?? '' })
            })
            .catch((err: Error) => setToast({ message: err.message || 'Could not load template', type: 'error' }))
            .finally(() => !cancelled && setLoading(false))
        return () => {
            cancelled = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialTemplateId])

    // ── Workspace brand kit + saved sections ─────────────────────────
    useEffect(() => {
        if (!workspaceId) return
        getWorkspace(workspaceId)
            .then(({ data }) => {
                setBrandKit(data.brandKit ?? null)
                setCanEditBrand(data.role === 'owner' || data.role === 'admin')
            })
            .catch(() => {})
        listSavedSections()
            .then(setSavedSections)
            .catch(() => {})
    }, [workspaceId])

    // A brand-new, untouched email starts from the brand kit
    const brandedRef = useRef(false)
    useEffect(() => {
        if (brandedRef.current || !brandKit || initialTemplateId || templateId || editor.canUndo || doc.sections.length) return
        brandedRef.current = true
        const branded = createBrandedDocument(brandKit)
        editor.reset(branded)
        setSavedSnapshot(JSON.stringify(branded))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [brandKit])

    const handleSaveSection = async (section: Section) => {
        const label = window.prompt('Name this section so you can find it later', 'My section')
        if (!label?.trim()) return
        try {
            const saved = await saveSection(label.trim(), { ...doc, sections: [section] })
            setSavedSections((prev) => [saved, ...prev])
            setToast({ message: `“${saved.name}” added to saved sections`, type: 'success' })
        } catch (err: any) {
            setToast({ message: err.message || 'Could not save section', type: 'error' })
        }
    }

    const handleDeleteSaved = async (id: string) => {
        if (!window.confirm('Delete this saved section? Emails already using it are not affected.')) return
        try {
            await deleteSavedSection(id)
            setSavedSections((prev) => prev.filter((s) => s._id !== id))
        } catch (err: any) {
            setToast({ message: err.message || 'Could not delete section', type: 'error' })
        }
    }

    const brandControls = {
        kit: brandKit,
        canEdit: canEditBrand,
        onApply: () => {
            if (!brandKit) return
            editor.updateSettings(applyBrandKit(doc.settings, brandKit), 'brand')
            setToast({ message: 'Brand kit applied', type: 'success' })
        },
        onSave: async (kit: BrandKit) => {
            if (!workspaceId) return
            try {
                const res = await updateWorkspace(workspaceId, { brandKit: kit })
                setBrandKit(res.data.brandKit ?? kit)
                setToast({ message: 'Brand kit saved for this workspace', type: 'success' })
            } catch (err: any) {
                setToast({ message: err.message || 'Could not save brand kit', type: 'error' })
                throw err
            }
        },
    }

    // ── Save ─────────────────────────────────────────────────────────
    const save = useCallback(
        async ({ silent = false } = {}): Promise<string | null> => {
            if (!workspaceId) {
                setToast({ message: 'No workspace selected. Please sign in again.', type: 'error' })
                return null
            }
            if (savingRef.current) return templateId
            savingRef.current = true
            setSaving(true)
            const snapshot = JSON.stringify(doc)
            const meta = { name: name.trim() || 'Untitled email', subject }
            try {
                const payload = {
                    name: meta.name,
                    subjectLine: subject || undefined,
                    editorData: doc as unknown as Record<string, unknown>,
                    ...(variables.length ? { variables } : {}),
                }
                const res = templateId ? await updateTemplate(templateId, payload) : await createTemplate({ ...payload, status: 'draft' })
                const saved = res.data
                if (!templateId) {
                    setTemplateId(saved._id)
                    // Keep the URL shareable and reload-safe
                    router.navigate({ to: '/builder', search: { id: saved._id }, replace: true })
                }
                if (typeof saved.version === 'number') setVersion(saved.version)
                if (Array.isArray(saved.variables)) setVariables(saved.variables)
                setSavedSnapshot(snapshot)
                setSavedMeta(meta)
                if (!silent) setToast({ message: 'Saved', type: 'success' })
                return saved._id
            } catch (err: any) {
                setToast({ message: err.message || 'Save failed', type: 'error' })
                return null
            } finally {
                savingRef.current = false
                setSaving(false)
            }
        },
        [workspaceId, doc, name, subject, variables, templateId, router],
    )

    // Autosave once there is something worth keeping
    useEffect(() => {
        if (!dirty || loading || !doc.sections.length) return
        const t = setTimeout(() => save({ silent: true }), AUTOSAVE_MS)
        return () => clearTimeout(t)
    }, [dirty, loading, doc, save])

    // Warn before leaving with unsaved work
    useEffect(() => {
        if (!dirty) return
        const handler = (e: BeforeUnloadEvent) => {
            e.preventDefault()
            e.returnValue = ''
        }
        window.addEventListener('beforeunload', handler)
        return () => window.removeEventListener('beforeunload', handler)
    }, [dirty])

    // Server render in the background: real HTML size for the Gmail check
    // and auto-detected merge tags.
    useEffect(() => {
        if (!workspaceId || !doc.sections.length) return
        const t = setTimeout(() => {
            renderDocument(doc as unknown as Record<string, unknown>)
                .then((res) => {
                    setStats(res.data.stats)
                    setDetectedVars(res.data.variables)
                })
                .catch(() => setStats(null))
        }, STATS_MS)
        return () => clearTimeout(t)
    }, [doc, workspaceId])

    const insertableVars = useMemo(() => {
        const map = new Map<string, { slug: string; name: string }>()
        for (const v of [...variables, ...detectedVars]) if (!map.has(v.slug)) map.set(v.slug, v)
        return Array.from(map.values())
    }, [variables, detectedVars])

    // ── Keyboard shortcuts ───────────────────────────────────────────
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const mod = e.metaKey || e.ctrlKey
            const key = e.key.toLowerCase()
            if (mod && key === 's') {
                e.preventDefault()
                save()
                return
            }
            if (isTyping(e.target)) return
            const sel = editor.selection

            if (mod && key === 'z') {
                e.preventDefault()
                e.shiftKey ? editor.redo() : editor.undo()
            } else if (mod && key === 'y') {
                e.preventDefault()
                editor.redo()
            } else if (mod && key === 'd' && sel) {
                e.preventDefault()
                if (sel.kind === 'block') editor.duplicateBlock(sel.id)
                if (sel.kind === 'section') editor.duplicateSection(sel.id)
            } else if (mod && key === 'c' && sel) {
                if (sel.kind === 'block') {
                    const loc = findBlock(doc, sel.id)
                    if (loc) clipboard.current = { kind: 'block', block: loc.block }
                } else if (sel.kind === 'section') {
                    const section = doc.sections.find((s) => s.id === sel.id)
                    if (section) clipboard.current = { kind: 'section', section }
                }
            } else if (mod && key === 'v' && clipboard.current) {
                e.preventDefault()
                paste(clipboard.current)
            } else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) {
                e.preventDefault()
                if (sel.kind === 'block') editor.removeBlock(sel.id)
                if (sel.kind === 'section') editor.removeSection(sel.id)
            } else if (e.key === 'Escape') {
                editor.select(null)
            }
        }
        window.addEventListener('keydown', handler)
        return () => window.removeEventListener('keydown', handler)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [editor, doc, save])

    function paste(clip: Clip) {
        const sel = editor.selection
        if (clip.kind === 'section') {
            const at = sel?.kind === 'section' ? doc.sections.findIndex((s) => s.id === sel.id) + 1 : doc.sections.length
            editor.insertSection(cloneWithNewIds(clip.section), at)
            return
        }
        const block = cloneWithNewIds(clip.block)
        if (sel?.kind === 'block') {
            const loc = findBlock(doc, sel.id)
            if (loc) return editor.insertBlock(block, doc.sections[loc.sectionIndex].columns[loc.columnIndex].id, loc.blockIndex + 1)
        }
        if (sel?.kind === 'column') return editor.insertBlock(block, sel.id)
        editor.insertSection(createSection('1', [block]))
    }

    // ── Drag and drop ────────────────────────────────────────────────
    const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }))
    const [activeDrag, setActiveDrag] = useState<string | null>(null)
    const [indicator, setIndicator] = useState<DropIndicator | null>(null)

    const onDragStart = (e: DragStartEvent) => {
        setActiveDrag(String(e.active.id))
        editor.select(null)
    }

    const onDragMove = (e: DragMoveEvent) => {
        const over = e.over
        if (!over || String(over.id) === 'canvas-end' || String(over.id).startsWith('column:')) {
            setIndicator(null)
            return
        }
        const pointerY = (e.activatorEvent as PointerEvent).clientY + e.delta.y
        const mid = over.rect.top + over.rect.height / 2
        const next: DropIndicator = { overId: String(over.id), position: pointerY < mid ? 'before' : 'after' }
        setIndicator((prev) => (prev?.overId === next.overId && prev.position === next.position ? prev : next))
    }

    const onDragEnd = (e: DragEndEvent) => {
        const activeId = String(e.active.id)
        const overId = e.over ? String(e.over.id) : null
        const position = indicator?.overId === overId ? indicator.position : 'after'
        setActiveDrag(null)
        setIndicator(null)
        if (!overId) return

        if (isSectionDrag(activeId)) {
            const overIndex = overId === 'canvas-end' ? doc.sections.length : doc.sections.findIndex((s) => `section:${s.id}` === overId)
            if (overIndex === -1) return
            const target = overId === 'canvas-end' ? overIndex : position === 'before' ? overIndex : overIndex + 1
            if (activeId.startsWith('section:')) {
                const from = doc.sections.findIndex((s) => `section:${s.id}` === activeId)
                editor.moveSection(from, from < target ? target - 1 : target)
            } else if (activeId.startsWith('new-section:')) {
                editor.insertSection(createSection(activeId.slice('new-section:'.length)), target)
            } else if (activeId.startsWith('new-saved:')) {
                const saved = savedSections.find((s) => s._id === activeId.slice('new-saved:'.length))
                const section = saved?.editorData.sections?.[0]
                if (section) editor.insertSection(cloneWithNewIds(section), target)
            } else {
                const preset = PREBUILT_SECTIONS[activeId.slice('new-prebuilt:'.length)]
                if (preset) editor.insertSection(preset.create(brandKit), target)
            }
            return
        }

        // Block drags: resolve target column + index
        let columnId: string | null = null
        let index = 0
        if (overId.startsWith('block:')) {
            const loc = findBlock(doc, overId.slice('block:'.length))
            if (!loc) return
            columnId = doc.sections[loc.sectionIndex].columns[loc.columnIndex].id
            index = position === 'before' ? loc.blockIndex : loc.blockIndex + 1
        } else if (overId.startsWith('column:')) {
            columnId = overId.slice('column:'.length)
            index = findColumn(doc, columnId)?.column.blocks.length ?? 0
        }

        if (activeId.startsWith('new-block:')) {
            const block = createBlock(activeId.slice('new-block:'.length) as BlockType)
            if (columnId) editor.insertBlock(block, columnId, index)
            else if (overId === 'canvas-end') {
                editor.insertSection(createSection('1', [block]))
                editor.select({ kind: 'block', id: block.id })
            }
        } else if (activeId.startsWith('block:')) {
            const blockId = activeId.slice('block:'.length)
            if (columnId) editor.moveBlock(blockId, columnId, index)
            else if (overId === 'canvas-end') {
                const loc = findBlock(doc, blockId)
                if (!loc) return
                const section = createSection('1')
                editor.insertSection(section)
                editor.moveBlock(blockId, section.columns[0].id, 0)
            }
        }
    }

    const dragLabel = useMemo(() => {
        if (!activeDrag) return null
        const [kind, key] = activeDrag.split(/:(.*)/s)
        if (kind === 'new-block') return BLOCK_LABELS[key as BlockType]
        if (kind === 'new-section') return LAYOUT_PRESETS[key]?.label
        if (kind === 'new-prebuilt') return PREBUILT_SECTIONS[key]?.label
        if (kind === 'new-saved') return savedSections.find((s) => s._id === key)?.name ?? 'Saved section'
        if (kind === 'section') return 'Section'
        const loc = findBlock(doc, key)
        return loc ? BLOCK_LABELS[loc.block.type] : 'Block'
    }, [activeDrag, doc, savedSections])

    // ── Export / send ────────────────────────────────────────────────
    const exportAs = async (format: 'html' | 'mjml' | 'ejs' | 'json') => {
        const base = (name || 'email').replace(/[^\w-]+/g, '-').toLowerCase()
        try {
            if (format === 'json') return download(`${base}.json`, JSON.stringify(doc, null, 2), 'application/json')
            if (format === 'ejs') {
                // EJS comes from the stored template, so persist pending edits first
                const id = dirty || !templateId ? await save({ silent: true }) : templateId
                if (!id) return
                const res = await exportTemplate(id, 'ejs')
                return download(`${base}.ejs`, res.data.output, 'text/plain')
            }
            const res = await renderDocument(doc as unknown as Record<string, unknown>)
            if (format === 'html') download(`${base}.html`, res.data.html, 'text/html')
            else download(`${base}.mjml`, res.data.mjml, 'text/xml')
        } catch (err: any) {
            setToast({ message: err.message || 'Export failed', type: 'error' })
        }
    }

    const handleTestSend = async (to: string, testSubject: string) => {
        const emails = to.split(',').map((e) => e.trim()).filter(Boolean)
        if (!emails.length) throw new Error('Enter at least one email address')
        if (emails.length > 5) throw new Error('Test emails go to at most 5 addresses')
        try {
            const sent = await sendTestEmail(emails, testSubject || subject || name, doc as unknown as Record<string, unknown>)
            setToast({ message: `Test sent to ${sent.data.delivered} recipient${sent.data.delivered === 1 ? '' : 's'}`, type: 'success' })
        } catch (err: any) {
            setToast({ message: err.message || 'Test send failed', type: 'error' })
            throw err
        }
    }

    const importHtml = (html: string) => {
        editor.insertSection({ ...createSection('1', [{ id: uid(), type: 'html', html }]), padding: { top: 0, right: 0, bottom: 0, left: 0 } })
        setShowImport(false)
    }

    if (loading) {
        return (
            <div className="h-screen flex items-center justify-center bg-paper text-ink-muted text-[13px] gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> Loading template…
            </div>
        )
    }

    const status = saving ? 'Saving…' : dirty ? 'Unsaved changes' : templateId ? 'All changes saved' : 'Not saved yet'

    return (
        <div className="h-screen flex flex-col bg-paper">
            {/* ── Header ───────────────────────────────────────────── */}
            <header className="h-14 flex-shrink-0 flex items-center gap-3 px-3 border-b border-line bg-surface">
                <IconButton title="Back to templates" onClick={() => router.navigate({ to: '/templates' })}>
                    <ArrowLeft className="w-4 h-4" />
                </IconButton>
                <div className="min-w-0 flex flex-col">
                    <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        aria-label="Template name"
                        className="font-serif text-[15px] font-semibold text-ink bg-transparent rounded px-1 -mx-1 h-6 w-[220px] focus:outline-none focus:bg-surface-sunken/60 hover:bg-surface-sunken/40"
                    />
                    <input
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        aria-label="Subject line"
                        placeholder="Add a subject line…"
                        className="text-[12px] text-ink-muted bg-transparent rounded px-1 -mx-1 h-5 w-[220px] placeholder:text-ink-subtle focus:outline-none focus:bg-surface-sunken/60 hover:bg-surface-sunken/40"
                    />
                </div>
                <span className={`text-[11.5px] whitespace-nowrap ${dirty ? 'text-warning' : 'text-ink-subtle'}`}>{status}</span>

                <div className="flex items-center gap-0.5 ml-2">
                    <IconButton title="Undo (⌘Z)" onClick={editor.undo} disabled={!editor.canUndo}>
                        <Undo2 className="w-4 h-4" />
                    </IconButton>
                    <IconButton title="Redo (⇧⌘Z)" onClick={editor.redo} disabled={!editor.canRedo}>
                        <Redo2 className="w-4 h-4" />
                    </IconButton>
                </div>

                <div className="flex p-0.5 bg-surface-sunken/60 border border-line rounded-md mx-auto">
                    {(['desktop', 'mobile'] as const).map((d) => (
                        <button
                            type="button"
                            key={d}
                            title={d === 'desktop' ? 'Desktop view' : 'Mobile view'}
                            onClick={() => setDevice(d)}
                            className={`h-7 px-3 inline-flex items-center gap-1.5 rounded text-[12px] font-medium ${
                                device === d ? 'bg-surface text-ink shadow-sm border border-line' : 'text-ink-muted hover:text-ink border border-transparent'
                            }`}
                        >
                            {d === 'desktop' ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                            {d === 'desktop' ? 'Desktop' : 'Mobile'}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-1">
                    <IconButton title="Merge tags" onClick={() => setShowVariables(true)}>
                        <Braces className="w-4 h-4" />
                    </IconButton>
                    <IconButton title="Version history" onClick={() => setShowHistory(true)} disabled={!templateId}>
                        <History className="w-4 h-4" />
                    </IconButton>
                    <IconButton title="Import HTML" onClick={() => setShowImport(true)}>
                        <Upload className="w-4 h-4" />
                    </IconButton>
                    <ExportMenu onExport={exportAs} />
                    <HeaderButton onClick={() => setShowTestSend(true)} disabled={!doc.sections.length}>
                        <Send className="w-3.5 h-3.5" /> Test
                    </HeaderButton>
                    <HeaderButton onClick={() => setShowPreview(true)} disabled={!doc.sections.length}>
                        <Eye className="w-3.5 h-3.5" /> Preview
                    </HeaderButton>
                    <button
                        type="button"
                        onClick={() => save()}
                        disabled={saving || (!dirty && !!templateId)}
                        className="h-8 px-3.5 inline-flex items-center gap-1.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-medium disabled:opacity-50 transition-colors"
                    >
                        {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : !dirty && templateId ? <Check className="w-3.5 h-3.5" /> : <CloudUpload className="w-3.5 h-3.5" />}
                        Save
                    </button>
                </div>
            </header>

            {/* ── Workspace ───────────────────────────────────────── */}
            <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onDragCancel={() => { setActiveDrag(null); setIndicator(null) }}>
                <div className="flex-1 flex overflow-hidden">
                    <LeftPanel editor={editor} brand={brandKit} savedSections={savedSections} onDeleteSaved={handleDeleteSaved} />
                    <main className="flex-1 overflow-auto canvas-grid relative">
                        <DropIndicatorContext.Provider value={indicator}>
                            <Canvas editor={editor} device={device} variables={insertableVars} onAddFirstSection={() => editor.insertSection(createSection('1'))} onSaveSection={handleSaveSection} />
                        </DropIndicatorContext.Provider>
                    </main>
                    <Inspector editor={editor} stats={stats} brand={brandControls} />
                </div>
                <DragOverlay dropAnimation={null}>
                    {dragLabel && (
                        <div className="inline-flex items-center h-8 px-3 rounded-md bg-ink text-paper text-[12px] font-medium shadow-lg cursor-grabbing">{dragLabel}</div>
                    )}
                </DragOverlay>
            </DndContext>

            {showPreview && <PreviewDialog doc={doc} subject={subject} variables={variables} onClose={() => setShowPreview(false)} />}

            {showImport && <ImportDialog onClose={() => setShowImport(false)} onImport={importHtml} />}

            <SendTestEmailDialog isOpen={showTestSend} onClose={() => setShowTestSend(false)} onSend={handleTestSend} />

            <VariablesPanel
                isOpen={showVariables}
                onClose={() => setShowVariables(false)}
                variables={variables}
                onChange={setVariables}
                editorTextForDetection={JSON.stringify(doc.sections)}
            />

            <VersionHistoryPanel
                isOpen={showHistory}
                onClose={() => setShowHistory(false)}
                templateId={templateId}
                currentVersion={version}
                onRestored={(tpl) => {
                    const restored = toDocument(tpl?.editorData)
                    editor.reset(restored)
                    setSavedSnapshot(JSON.stringify(restored))
                    if (typeof tpl?.version === 'number') setVersion(tpl.version)
                    if (Array.isArray(tpl?.variables)) setVariables(tpl.variables)
                    setToast({ message: `Restored. Now at version ${tpl?.version ?? '?'}`, type: 'success' })
                }}
            />

            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
        </div>
    )
}

// ── Small header pieces ──────────────────────────────────────────────

function IconButton({ title, onClick, disabled, children }: { title: string; onClick: () => void; disabled?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            onClick={onClick}
            disabled={disabled}
            className="w-8 h-8 inline-flex items-center justify-center rounded-md text-ink-muted hover:text-ink hover:bg-surface-sunken disabled:opacity-35 disabled:hover:bg-transparent transition-colors"
        >
            {children}
        </button>
    )
}

function HeaderButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md border border-line bg-surface text-ink text-[12.5px] font-medium hover:border-line-strong disabled:opacity-40 transition-colors"
        >
            {children}
        </button>
    )
}

function ExportMenu({ onExport }: { onExport: (f: 'html' | 'mjml' | 'ejs' | 'json') => void }) {
    const [open, setOpen] = useState(false)
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        if (!open) return
        const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
        document.addEventListener('mousedown', close)
        return () => document.removeEventListener('mousedown', close)
    }, [open])

    const items: Array<{ format: 'html' | 'mjml' | 'ejs' | 'json'; label: string; hint: string }> = [
        { format: 'html', label: 'HTML', hint: 'Ready for any ESP' },
        { format: 'mjml', label: 'MJML', hint: 'Editable source' },
        { format: 'ejs', label: 'EJS', hint: 'Merge tags as <%= var %>' },
        { format: 'json', label: 'JSON', hint: 'Builder document' },
    ]
    return (
        <div className="relative" ref={ref}>
            <HeaderButton onClick={() => setOpen((o) => !o)}>
                <Download className="w-3.5 h-3.5" /> Export <ChevronDown className="w-3 h-3 opacity-60" />
            </HeaderButton>
            {open && (
                <div className="absolute right-0 top-9 z-40 w-52 py-1 rounded-md bg-surface border border-line shadow-lg">
                    {items.map((i) => (
                        <button
                            type="button"
                            key={i.format}
                            onClick={() => {
                                setOpen(false)
                                onExport(i.format)
                            }}
                            className="w-full text-left px-3 py-2 hover:bg-surface-sunken flex items-center gap-2.5"
                        >
                            <FileCode className="w-4 h-4 text-ink-subtle" />
                            <span>
                                <span className="block text-[12.5px] text-ink font-medium">{i.label}</span>
                                <span className="block text-[11px] text-ink-muted">{i.hint}</span>
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    )
}

function ImportDialog({ onClose, onImport }: { onClose: () => void; onImport: (html: string) => void }) {
    const [html, setHtml] = useState('')
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm" onClick={onClose}>
            <div className="bg-surface rounded-xl w-full max-w-2xl border border-line shadow-xl" onClick={(e) => e.stopPropagation()}>
                <div className="px-5 py-4 border-b border-line">
                    <h3 className="font-serif text-[16px] font-semibold text-ink">Import HTML</h3>
                    <p className="text-[12px] text-ink-muted mt-0.5">
                        The HTML is added as a Custom HTML section at the end of the email. Scripts, forms and event handlers are stripped.
                    </p>
                </div>
                <div className="p-5">
                    <textarea
                        value={html}
                        onChange={(e) => setHtml(e.target.value)}
                        rows={14}
                        placeholder="<table>…</table>"
                        className="w-full p-3 font-mono text-[12px] bg-surface-sunken/40 border border-line rounded-md text-ink focus:outline-none focus:border-accent"
                    />
                </div>
                <div className="px-5 py-3 border-t border-line flex justify-end gap-2">
                    <HeaderButton onClick={onClose}>Cancel</HeaderButton>
                    <button
                        type="button"
                        disabled={!html.trim()}
                        onClick={() => onImport(html.replace(/^[\s\S]*<body[^>]*>/i, '').replace(/<\/body>[\s\S]*$/i, ''))}
                        className="h-8 px-3.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[12.5px] font-medium disabled:opacity-50"
                    >
                        Import
                    </button>
                </div>
            </div>
        </div>
    )
}
