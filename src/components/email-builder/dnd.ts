import { createContext, useContext } from 'react'
import { pointerWithin, type CollisionDetection } from '@dnd-kit/core'

// ── Drag-and-drop id scheme ──────────────────────────────────────────
//   new-block:<type>        palette block
//   new-section:<preset>    palette column layout
//   new-prebuilt:<key>      palette ready-made section
//   new-saved:<blockId>     palette saved section
//   block:<id>              existing block (draggable + droppable)
//   section:<id>            existing section (draggable + droppable)
//   column:<id>             column (droppable)
//   canvas-end              empty area below the last section

export type DropPosition = 'before' | 'after'

export interface DropIndicator {
    overId: string
    position: DropPosition
}

export const DropIndicatorContext = createContext<DropIndicator | null>(null)
export const useDropIndicator = () => useContext(DropIndicatorContext)

export function isSectionDrag(activeId: string): boolean {
    return activeId.startsWith('section:') || activeId.startsWith('new-section:') || activeId.startsWith('new-prebuilt:') || activeId.startsWith('new-saved:')
}

/**
 * Sections only accept section drags; blocks and columns only accept
 * block drags. Among block-level hits the innermost (a block) wins over
 * the column that contains it.
 */
export const collisionDetection: CollisionDetection = (args) => {
    const activeId = String(args.active.id)
    const sectionMode = isSectionDrag(activeId)
    const containers = args.droppableContainers.filter((c) => {
        const id = String(c.id)
        if (id === activeId) return false
        if (id === 'canvas-end') return true
        return sectionMode ? id.startsWith('section:') : id.startsWith('block:') || id.startsWith('column:')
    })
    const hits = pointerWithin({ ...args, droppableContainers: containers })
    const rank = (id: string) => (id.startsWith('block:') ? 0 : id.startsWith('column:') ? 1 : 2)
    return hits.sort((a, b) => rank(String(a.id)) - rank(String(b.id))).slice(0, 1)
}
