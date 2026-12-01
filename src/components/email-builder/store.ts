import { useCallback, useMemo, useReducer } from 'react'
import {
    cloneWithNewIds,
    createDocument,
    findBlock,
    findColumn,
    uid,
    type Block,
    type Column,
    type DocumentSettings,
    type EmailDocument,
    type Section,
} from './document'

// ── Selection ────────────────────────────────────────────────────────

export type Selection =
    | { kind: 'block'; id: string }
    | { kind: 'section'; id: string }
    | { kind: 'column'; id: string }
    | null

// ── Actions ──────────────────────────────────────────────────────────
// Every edit is a pure function of the document. `coalesce` groups rapid
// edits (typing, dragging a slider) into a single undo step.

type Edit = (doc: EmailDocument) => void

interface State {
    doc: EmailDocument
    past: EmailDocument[]
    future: EmailDocument[]
    selection: Selection
    lastEditKey: string | null
    lastEditAt: number
}

type Action =
    | { type: 'edit'; edit: Edit; coalesceKey?: string }
    | { type: 'reset'; doc: EmailDocument }
    | { type: 'undo' }
    | { type: 'redo' }
    | { type: 'select'; selection: Selection }

const HISTORY_CAP = 100
const COALESCE_MS = 800

function reducer(state: State, action: Action): State {
    switch (action.type) {
        case 'edit': {
            const next = structuredClone(state.doc)
            action.edit(next)
            const now = Date.now()
            const coalesce =
                action.coalesceKey !== undefined &&
                action.coalesceKey === state.lastEditKey &&
                now - state.lastEditAt < COALESCE_MS
            const past = coalesce ? state.past : [...state.past, state.doc].slice(-HISTORY_CAP)
            return {
                ...state,
                doc: next,
                past,
                future: [],
                lastEditKey: action.coalesceKey ?? null,
                lastEditAt: now,
                selection: validSelection(next, state.selection),
            }
        }
        case 'reset':
            return { doc: action.doc, past: [], future: [], selection: null, lastEditKey: null, lastEditAt: 0 }
        case 'undo': {
            if (!state.past.length) return state
            const doc = state.past[state.past.length - 1]
            return {
                ...state,
                doc,
                past: state.past.slice(0, -1),
                future: [state.doc, ...state.future],
                lastEditKey: null,
                selection: validSelection(doc, state.selection),
            }
        }
        case 'redo': {
            if (!state.future.length) return state
            const [doc, ...future] = state.future
            return {
                ...state,
                doc,
                past: [...state.past, state.doc],
                future,
                lastEditKey: null,
                selection: validSelection(doc, state.selection),
            }
        }
        case 'select':
            return { ...state, selection: action.selection }
    }
}

/** Drop the selection if the selected node no longer exists. */
function validSelection(doc: EmailDocument, sel: Selection): Selection {
    if (!sel) return null
    if (sel.kind === 'block') return findBlock(doc, sel.id) ? sel : null
    if (sel.kind === 'column') return findColumn(doc, sel.id) ? sel : null
    return doc.sections.some((s) => s.id === sel.id) ? sel : null
}

// ── Hook ─────────────────────────────────────────────────────────────

export function useEmailEditor(initial?: EmailDocument) {
    const [state, dispatch] = useReducer(reducer, undefined, () => ({
        doc: initial ?? createDocument(),
        past: [],
        future: [],
        selection: null,
        lastEditKey: null,
        lastEditAt: 0,
    }))

    const edit = useCallback((fn: Edit, coalesceKey?: string) => dispatch({ type: 'edit', edit: fn, coalesceKey }), [])
    const select = useCallback((selection: Selection) => dispatch({ type: 'select', selection }), [])

    const actions = useMemo(
        () => ({
            reset: (doc: EmailDocument) => dispatch({ type: 'reset', doc }),
            undo: () => dispatch({ type: 'undo' }),
            redo: () => dispatch({ type: 'redo' }),
            select,

            updateSettings: (patch: Partial<DocumentSettings>, coalesceKey = 'settings') =>
                edit((d) => {
                    Object.assign(d.settings, patch)
                }, coalesceKey),

            // Sections
            insertSection: (section: Section, index?: number) => {
                edit((d) => {
                    d.sections.splice(index ?? d.sections.length, 0, section)
                })
                select({ kind: 'section', id: section.id })
            },
            moveSection: (from: number, to: number) =>
                edit((d) => {
                    const [s] = d.sections.splice(from, 1)
                    d.sections.splice(to, 0, s)
                }),
            updateSection: (id: string, patch: Partial<Section>, coalesceKey?: string) =>
                edit((d) => {
                    const s = d.sections.find((x) => x.id === id)
                    if (s) Object.assign(s, patch)
                }, coalesceKey ?? `section:${id}`),
            duplicateSection: (id: string) =>
                edit((d) => {
                    const i = d.sections.findIndex((x) => x.id === id)
                    if (i !== -1) d.sections.splice(i + 1, 0, cloneWithNewIds(d.sections[i]))
                }),
            removeSection: (id: string) =>
                edit((d) => {
                    d.sections = d.sections.filter((x) => x.id !== id)
                }),
            setColumnLayout: (sectionId: string, widths: number[]) =>
                edit((d) => {
                    const s = d.sections.find((x) => x.id === sectionId)
                    if (!s) return
                    const cols: Column[] = widths.map((w, i) => ({
                        ...(s.columns[i] ?? { id: uid(), blocks: [] }),
                        width: widths.length > 1 ? w : undefined,
                    }))
                    // Blocks from removed columns move into the last remaining one
                    const overflow = s.columns.slice(widths.length).flatMap((c) => c.blocks)
                    cols[cols.length - 1].blocks.push(...overflow)
                    s.columns = cols
                }),

            // Columns
            updateColumn: (id: string, patch: Partial<Column>, coalesceKey?: string) =>
                edit((d) => {
                    const loc = findColumn(d, id)
                    if (loc) Object.assign(loc.column, patch)
                }, coalesceKey ?? `column:${id}`),

            // Blocks
            insertBlock: (block: Block, columnId: string, index?: number) => {
                edit((d) => {
                    const loc = findColumn(d, columnId)
                    if (loc) loc.column.blocks.splice(index ?? loc.column.blocks.length, 0, block)
                })
                select({ kind: 'block', id: block.id })
            },
            moveBlock: (blockId: string, columnId: string, index: number) =>
                edit((d) => {
                    const from = findBlock(d, blockId)
                    const to = findColumn(d, columnId)
                    if (!from || !to) return
                    const fromCol = d.sections[from.sectionIndex].columns[from.columnIndex]
                    fromCol.blocks.splice(from.blockIndex, 1)
                    // Removing from the same column shifts later indices down by one
                    const adjusted = fromCol.id === columnId && from.blockIndex < index ? index - 1 : index
                    to.column.blocks.splice(adjusted, 0, from.block)
                }),
            updateBlock: <T extends Block>(id: string, patch: Partial<T>, coalesceKey?: string) =>
                edit((d) => {
                    const loc = findBlock(d, id)
                    if (loc) Object.assign(loc.block, patch)
                }, coalesceKey ?? `block:${id}`),
            duplicateBlock: (id: string) =>
                edit((d) => {
                    const loc = findBlock(d, id)
                    if (!loc) return
                    d.sections[loc.sectionIndex].columns[loc.columnIndex].blocks.splice(
                        loc.blockIndex + 1,
                        0,
                        cloneWithNewIds(loc.block),
                    )
                }),
            removeBlock: (id: string) =>
                edit((d) => {
                    const loc = findBlock(d, id)
                    if (loc) d.sections[loc.sectionIndex].columns[loc.columnIndex].blocks.splice(loc.blockIndex, 1)
                }),
        }),
        [edit, select],
    )

    return {
        doc: state.doc,
        selection: state.selection,
        canUndo: state.past.length > 0,
        canRedo: state.future.length > 0,
        ...actions,
    }
}

export type EmailEditor = ReturnType<typeof useEmailEditor>
