import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { runChecks, contrastRatio } from '../checks'
import {
    applyBrandKit,
    brandKitFromSettings,
    cloneWithNewIds,
    createBlock,
    createDocument,
    createSection,
    findBlock,
    fromEditorJs,
    toDocument,
} from '../document'
import { PREBUILT_SECTIONS } from '../prebuilt'
import { sanitizeRichText } from '../sanitize'
import { useEmailEditor } from '../store'

describe('document helpers', () => {
    it('converts legacy Editor.js data', () => {
        const doc = fromEditorJs({ blocks: [{ type: 'header', data: { text: 'Hi', level: 2 } }, { type: 'paragraph', data: { text: 'Body' } }] })
        const blocks = doc.sections[0].columns[0].blocks
        expect(blocks.map((b) => b.type)).toEqual(['heading', 'text'])
        expect(toDocument(doc)).toEqual(doc)
    })

    it('gives clones fresh ids all the way down', () => {
        const section = PREBUILT_SECTIONS.product.create()
        const copy = cloneWithNewIds(section)
        expect(copy.id).not.toBe(section.id)
        expect(copy.columns[0].blocks[0].id).not.toBe(section.columns[0].blocks[0].id)
    })

    it('round-trips a brand kit through document settings', () => {
        const kit = { ...brandKitFromSettings(createDocument().settings), primaryColor: '#ff0000', companyName: 'Acme' }
        const settings = applyBrandKit(createDocument().settings, kit)
        expect(settings.linkColor).toBe('#ff0000')
        expect(brandKitFromSettings(settings, kit)).toMatchObject({ primaryColor: '#ff0000', companyName: 'Acme' })
    })
})

describe('editor store', () => {
    it('inserts, moves across columns, and undoes', () => {
        const { result } = renderHook(() => useEmailEditor())
        const section = createSection('1-1')
        const [left, right] = section.columns
        const a = createBlock('text')
        const b = createBlock('button')

        act(() => result.current.insertSection(section))
        act(() => result.current.insertBlock(a, left.id))
        act(() => result.current.insertBlock(b, left.id))
        act(() => result.current.moveBlock(a.id, right.id, 0))

        expect(findBlock(result.current.doc, a.id)?.columnIndex).toBe(1)
        act(() => result.current.undo())
        expect(findBlock(result.current.doc, a.id)?.columnIndex).toBe(0)
        act(() => result.current.redo())
        expect(findBlock(result.current.doc, a.id)?.columnIndex).toBe(1)
    })

    it('reorders within a column accounting for the removed slot', () => {
        const { result } = renderHook(() => useEmailEditor())
        const section = createSection('1')
        const col = section.columns[0].id
        const [x, y, z] = [createBlock('text'), createBlock('text'), createBlock('text')]
        act(() => result.current.insertSection(section))
        for (const blk of [x, y, z]) act(() => result.current.insertBlock(blk, col))
        // Drop x after z (index 3 before removal)
        act(() => result.current.moveBlock(x.id, col, 3))
        expect(result.current.doc.sections[0].columns[0].blocks.map((blk) => blk.id)).toEqual([y.id, z.id, x.id])
    })

    it('coalesces rapid edits with the same key into one undo step', () => {
        const { result } = renderHook(() => useEmailEditor())
        act(() => result.current.updateSettings({ preheader: 'a' }, 'pre'))
        act(() => result.current.updateSettings({ preheader: 'ab' }, 'pre'))
        act(() => result.current.updateSettings({ preheader: 'abc' }, 'pre'))
        act(() => result.current.undo())
        expect(result.current.doc.settings.preheader).toBe('')
    })

    it('clears the selection when the selected block is deleted', () => {
        const { result } = renderHook(() => useEmailEditor())
        const section = createSection('1')
        const a = createBlock('image')
        act(() => result.current.insertSection(section))
        act(() => result.current.insertBlock(a, section.columns[0].id))
        expect(result.current.selection).toEqual({ kind: 'block', id: a.id })
        act(() => result.current.removeBlock(a.id))
        expect(result.current.selection).toBeNull()
    })
})

describe('pre-send checks', () => {
    it('flags dead links, missing alt text, missing preheader and unsubscribe', () => {
        const doc = createDocument()
        doc.sections.push(createSection('1', [createBlock('button'), { ...createBlock('image'), alt: '' } as any]))
        const messages = runChecks(doc).map((c) => c.message)
        expect(messages.some((m) => m.includes('has no link'))).toBe(true)
        expect(messages.some((m) => m.includes('alt text'))).toBe(true)
        expect(messages.some((m) => m.includes('No preheader'))).toBe(true)
        expect(messages.some((m) => m.includes('No unsubscribe'))).toBe(true)
    })

    it('reports Gmail clipping from server stats', () => {
        const checks = runChecks(createDocument(), { htmlBytes: 120 * 1024, gmailClipped: true })
        expect(checks[0]).toMatchObject({ level: 'error', category: 'Size' })
    })

    it('computes WCAG contrast', () => {
        expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0)
        expect(contrastRatio('#777777', '#ffffff')!).toBeLessThan(4.5)
    })
})

describe('new blocks', () => {
    it('creates every block type with sensible defaults', () => {
        for (const type of ['table', 'coupon', 'quote', 'signature', 'progress'] as const) {
            expect(createBlock(type).type).toBe(type)
        }
        const table = createBlock('table')
        expect(table.type === 'table' && table.rows.every((r) => r.length === 3)).toBe(true)
    })

    it('flags an empty coupon and an empty table', () => {
        const doc = createDocument()
        doc.sections.push(
            createSection('1', [
                { ...createBlock('coupon'), code: '' } as any,
                { ...createBlock('table'), rows: [['', ''], ['', '']] } as any,
            ]),
        )
        const messages = runChecks(doc).map((c) => c.message)
        expect(messages).toContain('Coupon has no code.')
        expect(messages).toContain('Table is empty.')
    })

    it('edits a single table cell without touching others', () => {
        const { result } = renderHook(() => useEmailEditor())
        const section = createSection('1')
        const table = createBlock('table')
        act(() => result.current.insertSection(section))
        act(() => result.current.insertBlock(table, section.columns[0].id))
        const rows = (table as any).rows.map((r: string[]) => [...r])
        rows[1][2] = '$99.00'
        act(() => result.current.updateBlock(table.id, { rows } as any))
        const stored = findBlock(result.current.doc, table.id)!.block as any
        expect(stored.rows[1][2]).toBe('$99.00')
        expect(stored.rows[0]).toEqual(['Item', 'Qty', 'Price'])
    })
})

describe('engagement blocks', () => {
    it('creates all of them', () => {
        for (const type of ['rating', 'buttons', 'iconList', 'badge', 'footer', 'calendar', 'countdown', 'qrcode'] as const) {
            expect(createBlock(type).type).toBe(type)
        }
    })

    it('treats a footer block with an unsubscribe link as compliant', () => {
        const doc = createDocument()
        doc.sections.push(createSection('1', [createBlock('footer')]))
        expect(runChecks(doc).some((c) => c.message.startsWith('No unsubscribe'))).toBe(false)
    })

    it('warns about expired timers, past events, unscannable QR codes and dead rating links', () => {
        const doc = createDocument()
        doc.sections.push(
            createSection('1', [
                { ...createBlock('countdown'), endsAt: '2020-01-01T00:00:00Z' } as any,
                { ...createBlock('calendar'), start: '2020-01-01T00:00:00Z' } as any,
                { ...createBlock('qrcode'), data: 'https://x.test', color: '#dddddd' } as any,
                { ...createBlock('rating'), url: '' } as any,
            ]),
        )
        const messages = runChecks(doc).map((c) => c.message)
        expect(messages.some((m) => m.includes('Countdown end time has passed'))).toBe(true)
        expect(messages.some((m) => m.includes('starts in the past'))).toBe(true)
        expect(messages.some((m) => m.includes('QR code contrast'))).toBe(true)
        expect(messages.some((m) => m.includes('no response link'))).toBe(true)
    })
})

describe('sanitizeRichText', () => {
    it('keeps formatting and merge-tag links, drops scripts and handlers', () => {
        const out = sanitizeRichText('<b>Hi</b><img src=x onerror=alert(1)><a href="{{unsubscribe_url}}">u</a><a href="javascript:alert(1)">x</a>')
        expect(out).toContain('<b>Hi</b>')
        expect(out).toContain('href="{{unsubscribe_url}}"')
        expect(out).not.toMatch(/onerror|javascript:|<img/)
    })
})
