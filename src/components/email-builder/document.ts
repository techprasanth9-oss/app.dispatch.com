// ── Mailix email document (v1) ──────────────────────────────────────
// Mirrors the backend schema in api.mailix.io
// (src/modules/template/renderer/document.ts). The backend validates and
// compiles this to MJML → HTML; keep the two in sync.

export type Align = 'left' | 'center' | 'right'
export type HideOn = 'mobile' | 'desktop' | null
export type FontWeight = '400' | '500' | '600' | '700' | '800'

export interface Spacing {
    top: number
    right: number
    bottom: number
    left: number
}

interface BlockBase {
    id: string
    padding?: Spacing
    hideOn?: HideOn
}

export interface TextBlock extends BlockBase {
    type: 'text'
    html: string
    align?: Align
    fontSize?: number
    lineHeight?: number
    color?: string
    fontFamily?: string
}

export interface HeadingBlock extends BlockBase {
    type: 'heading'
    html: string
    level: 1 | 2 | 3
    align?: Align
    fontSize?: number
    color?: string
    fontFamily?: string
    fontWeight?: FontWeight
}

export interface ListBlock extends BlockBase {
    type: 'list'
    items: string[]
    ordered: boolean
    fontSize?: number
    color?: string
}

export interface ButtonBlock extends BlockBase {
    type: 'button'
    text: string
    href: string
    align?: Align
    backgroundColor?: string
    textColor?: string
    borderRadius?: number
    fontSize?: number
    fontWeight?: FontWeight
    innerPadding?: Spacing
    fullWidth?: boolean
}

export interface ImageBlock extends BlockBase {
    type: 'image'
    src: string
    alt: string
    href?: string
    width?: number | null
    align?: Align
    borderRadius?: number
}

export interface DividerBlock extends BlockBase {
    type: 'divider'
    color?: string
    thickness?: number
    style?: 'solid' | 'dashed' | 'dotted'
    width?: number
}

export interface SpacerBlock extends BlockBase {
    type: 'spacer'
    height: number
}

export const SOCIAL_NETWORKS = [
    'facebook', 'x', 'instagram', 'linkedin', 'youtube', 'pinterest',
    'github', 'dribbble', 'medium', 'tiktok', 'twitter', 'web',
] as const
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number]

export interface SocialBlock extends BlockBase {
    type: 'social'
    align?: Align
    iconSize?: number
    links: Array<{ network: SocialNetwork; href: string }>
}

export interface MenuBlock extends BlockBase {
    type: 'menu'
    align?: Align
    color?: string
    fontSize?: number
    items: Array<{ label: string; href: string }>
}

export interface VideoBlock extends BlockBase {
    type: 'video'
    href: string
    thumbnailUrl: string
    alt: string
}

export interface HtmlBlock extends BlockBase {
    type: 'html'
    html: string
}

export interface TableBlock extends BlockBase {
    type: 'table'
    /** Cells are rich text (bold, links, merge tags). */
    rows: string[][]
    headerRow?: boolean
    striped?: boolean
    bordered?: boolean
    columnAlign?: Align[]
    fontSize?: number
    cellPadding?: number
    borderColor?: string
    headerBackgroundColor?: string
    headerTextColor?: string
    stripeColor?: string
    textColor?: string
}

export interface CouponBlock extends BlockBase {
    type: 'coupon'
    code: string
    label?: string
    align?: Align
    backgroundColor?: string
    borderColor?: string
    textColor?: string
    fontSize?: number
}

export interface QuoteBlock extends BlockBase {
    type: 'quote'
    html: string
    citation?: string
    accentColor?: string
    color?: string
    fontSize?: number
}

export interface SignatureBlock extends BlockBase {
    type: 'signature'
    imageUrl?: string
    name: string
    title?: string
    align?: 'left' | 'center'
}

export interface ProgressBlock extends BlockBase {
    type: 'progress'
    value: number
    label?: string
    color?: string
    trackColor?: string
    height?: number
}

export interface RatingBlock extends BlockBase {
    type: 'rating'
    mode: 'stars' | 'numbers' | 'nps'
    question?: string
    /** Each score links to url?score=N (or &score=N). */
    url: string
    lowLabel?: string
    highLabel?: string
    color?: string
    align?: Align
}

export interface GroupButton {
    text: string
    href: string
    variant: 'filled' | 'outline'
    backgroundColor?: string
    textColor?: string
}

export interface ButtonGroupBlock extends BlockBase {
    type: 'buttons'
    buttons: GroupButton[]
    align?: Align
    borderRadius?: number
    fontSize?: number
}

export type ListIcon = 'check' | 'cross' | 'star' | 'arrow' | 'dot' | 'number'

export interface IconListBlock extends BlockBase {
    type: 'iconList'
    icon: ListIcon
    items: string[]
    iconColor?: string
    iconBackground?: string
    fontSize?: number
    color?: string
}

export interface BadgeBlock extends BlockBase {
    type: 'badge'
    text: string
    align?: Align
    backgroundColor?: string
    textColor?: string
    borderRadius?: number
    fontSize?: number
}

export interface FooterBlock extends BlockBase {
    type: 'footer'
    companyName?: string
    address?: string
    note?: string
    showViewInBrowser: boolean
    showUnsubscribe: boolean
    showPreferences: boolean
    align?: Align
    fontSize?: number
    color?: string
    linkColor?: string
}

export const CALENDAR_PROVIDERS = ['google', 'outlook', 'office365', 'yahoo', 'apple'] as const
export type CalendarProvider = (typeof CALENDAR_PROVIDERS)[number]
export const CALENDAR_LABELS: Record<CalendarProvider, string> = {
    google: 'Google',
    outlook: 'Outlook.com',
    office365: 'Office 365',
    yahoo: 'Yahoo',
    apple: 'Apple / iCal',
}

export interface CalendarBlock extends BlockBase {
    type: 'calendar'
    title: string
    /** ISO 8601, UTC */
    start: string
    durationMinutes: number
    location?: string
    details?: string
    providers: CalendarProvider[]
    label?: string
    align?: Align
    backgroundColor?: string
    textColor?: string
    borderRadius?: number
}

export interface CountdownBlock extends BlockBase {
    type: 'countdown'
    /** ISO 8601, UTC */
    endsAt: string
    backgroundColor?: string
    textColor?: string
    align?: Align
    width?: number
}

export interface QrCodeBlock extends BlockBase {
    type: 'qrcode'
    data: string
    size?: number
    color?: string
    backgroundColor?: string
    align?: Align
    alt: string
    caption?: string
}

export type Block =
    | TextBlock
    | HeadingBlock
    | ListBlock
    | ButtonBlock
    | ImageBlock
    | DividerBlock
    | SpacerBlock
    | SocialBlock
    | MenuBlock
    | VideoBlock
    | HtmlBlock
    | TableBlock
    | CouponBlock
    | QuoteBlock
    | SignatureBlock
    | ProgressBlock
    | RatingBlock
    | ButtonGroupBlock
    | IconListBlock
    | BadgeBlock
    | FooterBlock
    | CalendarBlock
    | CountdownBlock
    | QrCodeBlock

export type BlockType = Block['type']

export interface Column {
    id: string
    width?: number
    backgroundColor?: string
    padding?: Spacing
    verticalAlign?: 'top' | 'middle' | 'bottom'
    blocks: Block[]
}

export interface Section {
    id: string
    columns: Column[]
    backgroundColor?: string
    backgroundImage?: string
    padding?: Spacing
    borderRadius?: number
    fullWidth?: boolean
    stackOnMobile?: boolean
    hideOn?: HideOn
}

export interface DocumentSettings {
    width: number
    backgroundColor: string
    contentBackgroundColor: string
    fontFamily: string
    fontSize: number
    lineHeight: number
    textColor: string
    linkColor: string
    headingFontFamily?: string
    headingColor?: string
    preheader?: string
    direction?: 'ltr' | 'rtl'
}

export interface EmailDocument {
    format: 'mailix'
    version: 1
    settings: DocumentSettings
    sections: Section[]
}

// ── Factories ────────────────────────────────────────────────────────

export const uid = () => Math.random().toString(36).slice(2, 10)

export const spacing = (v: number, h = v): Spacing => ({ top: v, right: h, bottom: v, left: h })

export const DEFAULT_SETTINGS: DocumentSettings = {
    width: 600,
    backgroundColor: '#f4f4f5',
    contentBackgroundColor: '#ffffff',
    fontFamily: 'Helvetica, Arial, sans-serif',
    fontSize: 16,
    lineHeight: 1.6,
    textColor: '#27272a',
    linkColor: '#4f46e5',
    headingColor: '#18181b',
    preheader: '',
}

export function createDocument(): EmailDocument {
    return { format: 'mailix', version: 1, settings: { ...DEFAULT_SETTINGS }, sections: [] }
}

const PLACEHOLDER_IMAGE = 'https://placehold.co/1200x600/e4e4e7/71717a/png?text=Your+image'

export function createBlock(type: BlockType): Block {
    const id = uid()
    switch (type) {
        case 'text':
            return { id, type, html: 'Write something people will want to read. Use <b>bold</b>, <i>italics</i> and {{first_name|there}} merge tags.' }
        case 'heading':
            return { id, type, html: 'A headline worth opening', level: 1 }
        case 'list':
            return { id, type, ordered: false, items: ['First point', 'Second point', 'Third point'] }
        case 'button':
            return { id, type, text: 'Get started', href: 'https://', align: 'center', borderRadius: 6 }
        case 'image':
            return { id, type, src: PLACEHOLDER_IMAGE, alt: '', align: 'center', width: null }
        case 'divider':
            return { id, type, color: '#e4e4e7', thickness: 1, style: 'solid', width: 100 }
        case 'spacer':
            return { id, type, height: 24 }
        case 'social':
            return {
                id,
                type,
                align: 'center',
                iconSize: 28,
                links: [
                    { network: 'facebook', href: 'https://facebook.com/' },
                    { network: 'x', href: 'https://x.com/' },
                    { network: 'instagram', href: 'https://instagram.com/' },
                    { network: 'linkedin', href: 'https://linkedin.com/' },
                ],
            }
        case 'menu':
            return {
                id,
                type,
                align: 'center',
                fontSize: 14,
                items: [
                    { label: 'Shop', href: 'https://' },
                    { label: 'Blog', href: 'https://' },
                    { label: 'Contact', href: 'https://' },
                ],
            }
        case 'video':
            return {
                id,
                type,
                href: 'https://youtube.com/',
                thumbnailUrl: 'https://placehold.co/1200x675/18181b/fafafa/png?text=%E2%96%B6+Watch+video',
                alt: 'Watch the video',
            }
        case 'html':
            return { id, type, html: '<p style="margin:0;">Custom HTML</p>' }
        case 'table':
            return {
                id,
                type,
                headerRow: true,
                striped: true,
                columnAlign: ['left', 'center', 'right'],
                rows: [
                    ['Item', 'Qty', 'Price'],
                    ['Product name', '1', '$49.00'],
                    ['Another product', '2', '$30.00'],
                ],
            }
        case 'coupon':
            return { id, type, code: 'SAVE20', label: 'Use this code at checkout', align: 'center' }
        case 'quote':
            return { id, type, html: 'This is the best decision our team made all year.', citation: 'Jordan Lee, Head of Ops' }
        case 'signature':
            return { id, type, name: 'Alex Morgan', title: 'Founder, Acme', imageUrl: 'https://placehold.co/112x112/e4e4e7/71717a/png?text=AM' }
        case 'progress':
            return { id, type, value: 60, label: 'Profile 60% complete' }
        case 'rating':
            return { id, type, mode: 'stars', question: 'How would you rate your experience?', url: '{{survey_url}}', align: 'center' }
        case 'buttons':
            return {
                id,
                type,
                align: 'center',
                buttons: [
                    { text: 'Get started', href: 'https://', variant: 'filled' },
                    { text: 'Learn more', href: 'https://', variant: 'outline' },
                ],
            }
        case 'iconList':
            return { id, type, icon: 'check', items: ['Unlimited projects', 'Priority support', 'Cancel anytime'] }
        case 'badge':
            return { id, type, text: 'New', align: 'left' }
        case 'footer':
            return {
                id,
                type,
                companyName: 'Acme Inc',
                address: '123 Market Street, San Francisco, CA 94103',
                note: 'You’re receiving this because you signed up with us.',
                showViewInBrowser: true,
                showUnsubscribe: true,
                showPreferences: true,
                align: 'center',
            }
        case 'calendar': {
            const start = new Date(Date.now() + 7 * 86400e3)
            start.setUTCHours(17, 0, 0, 0)
            return {
                id,
                type,
                title: 'Event name',
                start: start.toISOString(),
                durationMinutes: 60,
                location: 'Online',
                providers: ['google', 'outlook', 'apple'],
                label: 'Add to your calendar',
                align: 'center',
            }
        }
        case 'countdown':
            return { id, type, endsAt: new Date(Date.now() + 3 * 86400e3).toISOString(), align: 'center' }
        case 'qrcode':
            return { id, type, data: 'https://', alt: 'QR code', size: 160, align: 'center' }
    }
}

export function createColumn(blocks: Block[] = [], width?: number): Column {
    return { id: uid(), blocks, ...(width ? { width } : {}) }
}

/** Column width presets (percent) offered in the Layouts palette. */
export const LAYOUT_PRESETS: Record<string, { label: string; widths: number[] }> = {
    '1': { label: '1 column', widths: [100] },
    '1-1': { label: '2 columns', widths: [50, 50] },
    '1-2': { label: '1 : 2', widths: [33, 67] },
    '2-1': { label: '2 : 1', widths: [67, 33] },
    '1-1-1': { label: '3 columns', widths: [33.33, 33.33, 33.34] },
    '1-1-1-1': { label: '4 columns', widths: [25, 25, 25, 25] },
    '1-3': { label: '1 : 3', widths: [25, 75] },
    '3-1': { label: '3 : 1', widths: [75, 25] },
    '1-2-1': { label: '1 : 2 : 1', widths: [25, 50, 25] },
}

export function createSection(preset: keyof typeof LAYOUT_PRESETS | string = '1', blocks: Block[] = []): Section {
    const widths = LAYOUT_PRESETS[preset]?.widths ?? [100]
    return {
        id: uid(),
        padding: spacing(16, 24),
        stackOnMobile: true,
        columns: widths.map((w, i) => createColumn(i === 0 ? blocks : [], widths.length > 1 ? w : undefined)),
    }
}

/** Deep clone with fresh ids — used by duplicate and paste. */
export function cloneWithNewIds<T extends Block | Column | Section>(node: T): T {
    const copy = structuredClone(node) as T & { columns?: Column[]; blocks?: Block[] }
    copy.id = uid()
    if (copy.columns) copy.columns = copy.columns.map((c) => cloneWithNewIds(c))
    if (copy.blocks) copy.blocks = copy.blocks.map((b) => cloneWithNewIds(b))
    return copy
}

// ── Legacy Editor.js → document (mirrors the backend converter) ─────

export function isMailixDocument(data: unknown): data is EmailDocument {
    return typeof data === 'object' && data !== null && (data as { format?: string }).format === 'mailix'
}

export function fromEditorJs(data: { blocks?: Array<{ type: string; data: any }> } | null | undefined): EmailDocument {
    const blocks: Block[] = []
    for (const b of data?.blocks ?? []) {
        const d = b.data ?? {}
        const id = uid()
        switch (b.type) {
            case 'header':
                blocks.push({ id, type: 'heading', html: String(d.text ?? ''), level: Math.min(3, Math.max(1, Number(d.level) || 2)) as 1 | 2 | 3 })
                break
            case 'paragraph':
                blocks.push({ id, type: 'text', html: String(d.text ?? '') })
                break
            case 'list':
                blocks.push({
                    id,
                    type: 'list',
                    ordered: d.style === 'ordered',
                    items: (d.items ?? []).map((i: any) => (typeof i === 'string' ? i : String(i?.content ?? ''))),
                })
                break
            case 'image':
                blocks.push({ id, type: 'image', src: String(d.file?.url ?? d.url ?? ''), alt: String(d.caption ?? '') })
                break
            case 'button':
                blocks.push({ id, type: 'button', text: String(d.text ?? 'Click here'), href: String(d.url ?? '#') })
                break
            case 'delimiter':
                blocks.push({ id, type: 'divider' })
                break
            case 'raw':
                blocks.push({ id, type: 'html', html: String(d.html ?? '') })
                break
            case 'quote':
                blocks.push({ id, type: 'text', html: `<i>${d.text ?? ''}</i>${d.caption ? `<br>— ${d.caption}` : ''}` })
                break
        }
    }
    const doc = createDocument()
    if (blocks.length) {
        doc.sections.push({ ...createSection('1', blocks), padding: spacing(32) })
    }
    return doc
}

/** Accept whatever is stored on a template and return an editable document. */
export function toDocument(editorData: unknown): EmailDocument {
    if (isMailixDocument(editorData)) {
        return { ...editorData, settings: { ...DEFAULT_SETTINGS, ...editorData.settings } }
    }
    return fromEditorJs(editorData as any)
}

// ── Lookup helpers ───────────────────────────────────────────────────

export interface BlockLocation {
    sectionIndex: number
    columnIndex: number
    blockIndex: number
    block: Block
}

export function findBlock(doc: EmailDocument, blockId: string): BlockLocation | null {
    for (let s = 0; s < doc.sections.length; s++) {
        const cols = doc.sections[s].columns
        for (let c = 0; c < cols.length; c++) {
            const b = cols[c].blocks.findIndex((x) => x.id === blockId)
            if (b !== -1) return { sectionIndex: s, columnIndex: c, blockIndex: b, block: cols[c].blocks[b] }
        }
    }
    return null
}

export function findColumn(doc: EmailDocument, columnId: string) {
    for (let s = 0; s < doc.sections.length; s++) {
        const c = doc.sections[s].columns.findIndex((x) => x.id === columnId)
        if (c !== -1) return { sectionIndex: s, columnIndex: c, column: doc.sections[s].columns[c] }
    }
    return null
}

export const BLOCK_LABELS: Record<BlockType, string> = {
    text: 'Text',
    heading: 'Heading',
    list: 'List',
    button: 'Button',
    image: 'Image',
    divider: 'Divider',
    spacer: 'Spacer',
    social: 'Social',
    menu: 'Menu',
    video: 'Video',
    html: 'HTML',
    table: 'Table',
    coupon: 'Coupon',
    quote: 'Quote',
    signature: 'Signature',
    progress: 'Progress',
    rating: 'Rating',
    buttons: 'Buttons',
    iconList: 'Icon list',
    badge: 'Badge',
    footer: 'Footer',
    calendar: 'Calendar',
    countdown: 'Countdown',
    qrcode: 'QR code',
}

/** Strip tags for layer names and plain-text checks. */
export function plainText(html: string): string {
    return html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
}

// ── Brand kit ────────────────────────────────────────────────────────
// Stored on the workspace (Workspace.brandKit). New emails start from it
// and ready-made sections pick up its logo, footer details and socials.

export interface BrandKit {
    logoUrl?: string
    primaryColor: string
    textColor: string
    headingColor?: string
    backgroundColor: string
    contentBackgroundColor: string
    fontFamily: string
    headingFontFamily?: string
    buttonRadius: number
    companyName?: string
    address?: string
    social?: Array<{ network: SocialNetwork; href: string }>
}

export function applyBrandKit(settings: DocumentSettings, kit: BrandKit): DocumentSettings {
    return {
        ...settings,
        backgroundColor: kit.backgroundColor,
        contentBackgroundColor: kit.contentBackgroundColor,
        fontFamily: kit.fontFamily,
        headingFontFamily: kit.headingFontFamily,
        textColor: kit.textColor,
        headingColor: kit.headingColor,
        linkColor: kit.primaryColor,
    }
}

/** Capture the current email's styles as a brand kit, keeping kit-only fields. */
export function brandKitFromSettings(settings: DocumentSettings, base?: BrandKit | null): BrandKit {
    return {
        ...base,
        primaryColor: settings.linkColor,
        textColor: settings.textColor,
        headingColor: settings.headingColor,
        backgroundColor: settings.backgroundColor,
        contentBackgroundColor: settings.contentBackgroundColor,
        fontFamily: settings.fontFamily,
        headingFontFamily: settings.headingFontFamily,
        buttonRadius: base?.buttonRadius ?? 6,
    }
}

export function createBrandedDocument(kit?: BrandKit | null): EmailDocument {
    const doc = createDocument()
    if (kit) doc.settings = applyBrandKit(doc.settings, kit)
    return doc
}
