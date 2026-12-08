import { plainText, type Block, type EmailDocument } from './document'
import type { Selection } from './store'

// ── Pre-send checks ──────────────────────────────────────────────────
// Catches the problems that most often break emails in the inbox:
// dead links, missing alt text, Gmail clipping, poor contrast, missing
// unsubscribe/preheader and spam-trigger patterns.

export type CheckLevel = 'error' | 'warning' | 'info'

export interface CheckResult {
    id: string
    level: CheckLevel
    category: 'Links' | 'Accessibility' | 'Deliverability' | 'Content' | 'Size'
    message: string
    target?: Selection
}

export interface RenderStats {
    htmlBytes: number
    gmailClipped: boolean
}

const PLACEHOLDER_LINK = /^(|#|https?:\/\/?)$/i
const SPAM_PHRASES = [
    'act now', 'buy now', 'click here', 'free money', 'guaranteed', 'no risk', 'winner', 'cash bonus',
    '100% free', 'limited time', 'urgent', 'risk-free', 'double your', 'earn $', 'once in a lifetime',
]

// ── Contrast (WCAG 2.1) ──────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] | null {
    let h = hex.replace('#', '')
    if (h.length === 3) h = h.split('').map((c) => c + c).join('')
    if (h.length !== 6 && h.length !== 8) return null
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

function luminance([r, g, b]: [number, number, number]): number {
    const lin = (c: number) => {
        const s = c / 255
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrastRatio(a: string, b: string): number | null {
    const ra = hexToRgb(a)
    const rb = hexToRgb(b)
    if (!ra || !rb) return null
    const [l1, l2] = [luminance(ra), luminance(rb)].sort((x, y) => y - x)
    return (l1 + 0.05) / (l2 + 0.05)
}

// ── Runner ───────────────────────────────────────────────────────────

function linksIn(html: string): string[] {
    return Array.from(html.matchAll(/href="([^"]*)"/g), (m) => m[1])
}

export function runChecks(doc: EmailDocument, stats?: RenderStats | null): CheckResult[] {
    const results: CheckResult[] = []
    const s = doc.settings
    const add = (r: Omit<CheckResult, 'id'>) => results.push({ ...r, id: `${results.length}` })

    let textChars = 0
    let imageCount = 0
    let hasUnsubscribe = false
    let h1Count = 0

    doc.sections.forEach((section, si) => {
        const sectionBg = section.backgroundColor ?? s.contentBackgroundColor
        if (section.columns.every((c) => c.blocks.length === 0)) {
            add({ level: 'info', category: 'Content', message: `Section ${si + 1} is empty.`, target: { kind: 'section', id: section.id } })
        }

        for (const col of section.columns) {
            const bg = col.backgroundColor ?? sectionBg
            for (const block of col.blocks) {
                const target: Selection = { kind: 'block', id: block.id }
                checkBlock(block, bg)

                function checkBlock(b: Block, background: string) {
                    switch (b.type) {
                        case 'text':
                        case 'heading': {
                            const text = plainText(b.html)
                            textChars += text.length
                            if (/unsubscribe/i.test(b.html)) hasUnsubscribe = true
                            if (b.type === 'heading' && b.level === 1) h1Count++
                            for (const href of linksIn(b.html)) {
                                if (PLACEHOLDER_LINK.test(href)) add({ level: 'error', category: 'Links', message: `A link in “${text.slice(0, 40)}” has no destination.`, target })
                            }
                            const color = b.color ?? (b.type === 'heading' ? s.headingColor ?? s.textColor : s.textColor)
                            const ratio = contrastRatio(color, background)
                            if (ratio !== null && ratio < 4.5 && text) {
                                add({ level: 'warning', category: 'Accessibility', message: `Low text contrast (${ratio.toFixed(1)}:1, needs 4.5:1) in “${text.slice(0, 40)}”.`, target })
                            }
                            if (b.type === 'text' && (b.fontSize ?? s.fontSize) < 14) {
                                add({ level: 'info', category: 'Accessibility', message: `Text under 14px is hard to read on phones: “${text.slice(0, 40)}”.`, target })
                            }
                            break
                        }
                        case 'list':
                            textChars += b.items.map(plainText).join(' ').length
                            break
                        case 'button': {
                            textChars += b.text.length
                            if (PLACEHOLDER_LINK.test(b.href.trim())) add({ level: 'error', category: 'Links', message: `Button “${b.text}” has no link.`, target })
                            const ratio = contrastRatio(b.textColor ?? '#ffffff', b.backgroundColor ?? s.linkColor)
                            if (ratio !== null && ratio < 4.5) add({ level: 'warning', category: 'Accessibility', message: `Button “${b.text}” text contrast is ${ratio.toFixed(1)}:1 (needs 4.5:1).`, target })
                            if (/^(click here|here|read more)$/i.test(b.text.trim())) add({ level: 'info', category: 'Accessibility', message: `“${b.text}” doesn’t say where the button goes. Screen-reader users hear it out of context.`, target })
                            break
                        }
                        case 'image':
                        case 'video': {
                            imageCount++
                            const src = b.type === 'image' ? b.src : b.thumbnailUrl
                            if (!src) add({ level: 'error', category: 'Content', message: 'An image block has no image.', target })
                            if (src.includes('placehold.co')) add({ level: 'warning', category: 'Content', message: 'Placeholder image still in the email.', target })
                            if (src.startsWith('data:')) add({ level: 'warning', category: 'Size', message: 'Image is embedded in the HTML, which bloats the email and risks Gmail clipping. Select it and click “Move to image library”.', target })
                            if (!b.alt.trim()) add({ level: 'warning', category: 'Accessibility', message: 'Image is missing alt text. Many clients block images by default, so alt text is what readers see.', target })
                            if (b.type === 'video' && PLACEHOLDER_LINK.test(b.href.trim())) add({ level: 'error', category: 'Links', message: 'Video has no link.', target })
                            if (b.type === 'image' && b.href !== undefined && b.href !== '' && PLACEHOLDER_LINK.test(b.href.trim())) add({ level: 'error', category: 'Links', message: 'Image link is empty.', target })
                            break
                        }
                        case 'social':
                            b.links.forEach((l) => {
                                if (PLACEHOLDER_LINK.test(l.href.trim()) || /^https:\/\/(www\.)?[a-z]+\.com\/?$/i.test(l.href.trim())) {
                                    add({ level: 'warning', category: 'Links', message: `The ${l.network} link points to the network’s home page, not your profile.`, target })
                                }
                            })
                            break
                        case 'menu':
                            b.items.forEach((i) => {
                                if (PLACEHOLDER_LINK.test(i.href.trim())) add({ level: 'error', category: 'Links', message: `Menu item “${i.label}” has no link.`, target })
                            })
                            break
                        case 'table': {
                            const cells = b.rows.flat()
                            textChars += cells.map(plainText).join(' ').length
                            if (cells.every((c) => !plainText(c))) add({ level: 'warning', category: 'Content', message: 'Table is empty.', target })
                            for (const href of cells.flatMap(linksIn)) {
                                if (PLACEHOLDER_LINK.test(href)) add({ level: 'error', category: 'Links', message: 'A link in a table cell has no destination.', target })
                            }
                            if (!b.headerRow && b.rows.length > 2) add({ level: 'info', category: 'Accessibility', message: 'Data tables are easier to follow with a header row; screen readers announce it with each cell.', target })
                            break
                        }
                        case 'coupon':
                            if (!b.code.trim()) add({ level: 'error', category: 'Content', message: 'Coupon has no code.', target })
                            textChars += b.code.length + (b.label?.length ?? 0)
                            break
                        case 'quote':
                            textChars += plainText(b.html).length
                            break
                        case 'signature':
                            if (!b.name.trim()) add({ level: 'warning', category: 'Content', message: 'Signature has no name.', target })
                            if (b.imageUrl?.includes('placehold.co')) add({ level: 'warning', category: 'Content', message: 'Placeholder photo still in the signature.', target })
                            break
                        case 'rating':
                            if (PLACEHOLDER_LINK.test(b.url.trim())) add({ level: 'error', category: 'Links', message: 'Rating has no response link, so clicks go nowhere.', target })
                            textChars += b.question?.length ?? 0
                            break
                        case 'buttons':
                            b.buttons.forEach((btn) => {
                                textChars += btn.text.length
                                if (PLACEHOLDER_LINK.test(btn.href.trim())) add({ level: 'error', category: 'Links', message: `Button “${btn.text}” has no link.`, target })
                            })
                            break
                        case 'iconList':
                            textChars += b.items.map(plainText).join(' ').length
                            break
                        case 'footer':
                            if (b.showUnsubscribe) hasUnsubscribe = true
                            if (!b.address?.trim()) add({ level: 'info', category: 'Deliverability', message: 'Footer has no postal address, which US (CAN-SPAM) rules require in marketing email.', target })
                            break
                        case 'calendar':
                            if (!b.title.trim()) add({ level: 'error', category: 'Content', message: 'Calendar event has no title.', target })
                            if (new Date(b.start).getTime() < Date.now()) add({ level: 'warning', category: 'Content', message: 'Calendar event starts in the past.', target })
                            break
                        case 'countdown':
                            if (new Date(b.endsAt).getTime() < Date.now()) add({ level: 'warning', category: 'Content', message: 'Countdown end time has passed; the timer will show all zeros.', target })
                            break
                        case 'qrcode': {
                            if (!b.data.trim() || PLACEHOLDER_LINK.test(b.data.trim())) add({ level: 'error', category: 'Content', message: 'QR code has no content.', target })
                            const ratio = contrastRatio(b.color ?? '#000000', b.backgroundColor ?? '#ffffff')
                            if (ratio !== null && ratio < 3) add({ level: 'warning', category: 'Content', message: `QR code contrast is ${ratio.toFixed(1)}:1; many phones can’t scan below 3:1.`, target })
                            break
                        }
                        case 'html':
                            if (/unsubscribe/i.test(b.html)) hasUnsubscribe = true
                            textChars += plainText(b.html).length
                            break
                    }
                }
            }
        }
    })

    const allText = JSON.stringify(doc.sections).toLowerCase()
    if (!hasUnsubscribe && !allText.includes('unsubscribe_url')) {
        add({ level: 'warning', category: 'Deliverability', message: 'No unsubscribe link. Gmail and Yahoo require one-click unsubscribe for bulk mail; add a footer with {{unsubscribe_url}}.' })
    }
    if (!s.preheader?.trim()) {
        add({ level: 'warning', category: 'Deliverability', message: 'No preheader. Inboxes will show the first text they find instead. Set one in Email settings.' })
    }
    if (imageCount > 0 && textChars < 200) {
        add({ level: 'warning', category: 'Deliverability', message: 'Mostly images, very little text. Image-heavy emails are more likely to be filtered as spam.' })
    }
    const spam = SPAM_PHRASES.filter((p) => allText.includes(p))
    if (spam.length) {
        add({ level: 'info', category: 'Deliverability', message: `Phrases spam filters watch for: ${spam.map((p) => `“${p}”`).join(', ')}.` })
    }
    if ((allText.match(/!!+/g) ?? []).length > 0) {
        add({ level: 'info', category: 'Deliverability', message: 'Repeated exclamation marks (!!) raise spam scores.' })
    }
    if (h1Count > 1) {
        add({ level: 'info', category: 'Accessibility', message: `${h1Count} top-level headings. Screen readers navigate by headings; use one H1 and H2/H3 below it.` })
    }
    if (s.width > 640) {
        add({ level: 'info', category: 'Content', message: `Email is ${s.width}px wide. 600–640px displays best in desktop clients and preview panes.` })
    }

    if (stats) {
        const kb = Math.round(stats.htmlBytes / 1024)
        if (stats.gmailClipped) {
            add({ level: 'error', category: 'Size', message: `HTML is ${kb}KB. Gmail clips anything over 102KB, hiding the rest of the email (including the unsubscribe link).` })
        } else if (kb > 80) {
            add({ level: 'warning', category: 'Size', message: `HTML is ${kb}KB, close to Gmail’s 102KB clipping limit.` })
        }
    }

    const order: Record<CheckLevel, number> = { error: 0, warning: 1, info: 2 }
    return results.sort((a, b) => order[a.level] - order[b.level])
}
