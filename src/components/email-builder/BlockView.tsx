import type { CSSProperties } from 'react'
import RichText from './RichText'
import { sanitizeCustomHtml } from './sanitize'
import { BASE_URL } from '../../services/api'
import { CALENDAR_LABELS, type Block, type DocumentSettings, type GroupButton, type Spacing } from './document'

// Approximates what the MJML renderer produces so the canvas is a
// faithful WYSIWYG. The exact output is always available in Preview.

const pad = (s: Spacing | undefined, fallback: string) =>
    s ? `${s.top}px ${s.right}px ${s.bottom}px ${s.left}px` : fallback

const SOCIAL_ICON: Record<string, string> = {
    facebook: 'facebook',
    twitter: 'twitter',
    x: 'twitter-x',
    instagram: 'instagram',
    linkedin: 'linkedin',
    youtube: 'youtube',
    pinterest: 'pinterest',
    github: 'github',
    dribbble: 'dribbble',
    medium: 'medium',
    tiktok: 'web',
    web: 'web',
}

// Brand colours MJML applies behind each icon
const SOCIAL_COLOR: Record<string, string> = {
    facebook: '#3b5998',
    twitter: '#55acee',
    x: '#000000',
    instagram: '#3f729b',
    linkedin: '#0077b5',
    youtube: '#eb3323',
    pinterest: '#bd081c',
    github: '#000000',
    dribbble: '#d95988',
    medium: '#000000',
    tiktok: '#4bade9',
    web: '#4bade9',
}

const JUSTIFY = { left: 'flex-start', center: 'center', right: 'flex-end' } as const
const ICON_GLYPH: Record<string, string> = { check: '✓', cross: '✕', star: '★', arrow: '→', dot: '•' }
const hex = (c: string | undefined, fallback: string) => (c ?? fallback).replace('#', '').slice(0, 6)

function ButtonRow({ buttons, align, radius, fontSize, settings }: { buttons: GroupButton[]; align: 'left' | 'center' | 'right'; radius: number; fontSize: number; settings: DocumentSettings }) {
    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: JUSTIFY[align] }}>
            {buttons.map((b, i) => {
                const color = b.backgroundColor ?? settings.linkColor
                const filled = b.variant === 'filled'
                return (
                    <span
                        key={i}
                        style={{
                            display: 'inline-block',
                            padding: '10px 20px',
                            borderRadius: radius,
                            border: `2px solid ${color}`,
                            background: filled ? color : 'transparent',
                            color: b.textColor ?? (filled ? '#ffffff' : color),
                            fontSize,
                            fontWeight: 600,
                            lineHeight: 1.2,
                            fontFamily: settings.fontFamily,
                        }}
                    >
                        {b.text || 'Button'}
                    </span>
                )
            })}
        </div>
    )
}

interface Props {
    block: Block
    settings: DocumentSettings
    variables: Array<{ slug: string; name: string }>
    onChange: (patch: Partial<Block>) => void
}

export default function BlockView({ block, settings, variables, onChange }: Props) {
    const wrapper: CSSProperties = { padding: pad(block.padding, '8px 0px') }

    switch (block.type) {
        case 'text':
            return (
                <div style={wrapper}>
                    <RichText
                        html={block.html}
                        variables={variables}
                        placeholder="Type your text…"
                        onChange={(html) => onChange({ html })}
                        style={{
                            textAlign: block.align,
                            fontSize: block.fontSize ?? settings.fontSize,
                            lineHeight: block.lineHeight ?? settings.lineHeight,
                            color: block.color ?? settings.textColor,
                            fontFamily: block.fontFamily ?? settings.fontFamily,
                        }}
                    />
                </div>
            )

        case 'heading': {
            const size = block.fontSize ?? { 1: 32, 2: 24, 3: 20 }[block.level]
            return (
                <div style={wrapper}>
                    <RichText
                        tag={`h${block.level}` as 'h1'}
                        singleLine
                        html={block.html}
                        variables={variables}
                        placeholder="Heading"
                        onChange={(html) => onChange({ html })}
                        style={{
                            textAlign: block.align,
                            fontSize: size,
                            lineHeight: 1.25,
                            fontWeight: Number(block.fontWeight ?? 700),
                            color: block.color ?? settings.headingColor ?? settings.textColor,
                            fontFamily: block.fontFamily ?? settings.headingFontFamily ?? settings.fontFamily,
                            letterSpacing: 'normal',
                        }}
                    />
                </div>
            )
        }

        case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul'
            return (
                <div style={wrapper}>
                    <Tag
                        style={{
                            margin: 0,
                            paddingLeft: 24,
                            listStyle: block.ordered ? 'decimal' : 'disc',
                            fontSize: block.fontSize ?? settings.fontSize,
                            color: block.color ?? settings.textColor,
                            fontFamily: settings.fontFamily,
                            lineHeight: settings.lineHeight,
                        }}
                    >
                        {block.items.map((item, i) => (
                            <li key={i} style={{ marginBottom: 6 }}>
                                <RichText
                                    singleLine
                                    html={item}
                                    variables={variables}
                                    placeholder="List item"
                                    onChange={(html) => {
                                        const items = [...block.items]
                                        items[i] = html
                                        onChange({ items })
                                    }}
                                />
                            </li>
                        ))}
                    </Tag>
                </div>
            )
        }

        case 'button': {
            const justify = { left: 'flex-start', center: 'center', right: 'flex-end' }[block.align ?? 'center']
            return (
                <div style={{ ...wrapper, display: 'flex', justifyContent: justify }}>
                    <span
                        style={{
                            display: 'inline-block',
                            width: block.fullWidth ? '100%' : undefined,
                            textAlign: 'center',
                            background: block.backgroundColor ?? settings.linkColor,
                            color: block.textColor ?? '#ffffff',
                            borderRadius: block.borderRadius ?? 6,
                            fontSize: block.fontSize ?? 16,
                            fontWeight: Number(block.fontWeight ?? 600),
                            padding: pad(block.innerPadding, '12px 24px'),
                            fontFamily: settings.fontFamily,
                            lineHeight: 1.2,
                        }}
                    >
                        {block.text || 'Button'}
                    </span>
                </div>
            )
        }

        case 'image':
        case 'video': {
            const src = block.type === 'image' ? block.src : block.thumbnailUrl
            const align = block.type === 'image' ? block.align ?? 'center' : 'center'
            const justify = { left: 'flex-start', center: 'center', right: 'flex-end' }[align]
            return (
                <div style={{ ...wrapper, display: 'flex', justifyContent: justify }}>
                    {src ? (
                        <img
                            src={src}
                            alt={block.alt}
                            draggable={false}
                            style={{
                                display: 'block',
                                width: block.type === 'image' && block.width ? block.width : '100%',
                                maxWidth: '100%',
                                height: 'auto',
                                borderRadius: block.type === 'image' ? block.borderRadius : undefined,
                            }}
                        />
                    ) : (
                        <div className="w-full h-32 flex items-center justify-center bg-surface-sunken text-ink-subtle text-[12px] rounded">
                            No image — add one in the panel on the right
                        </div>
                    )}
                </div>
            )
        }

        case 'divider':
            return (
                <div style={{ ...wrapper, display: 'flex', justifyContent: 'center' }}>
                    <div
                        style={{
                            width: `${block.width ?? 100}%`,
                            borderTop: `${block.thickness ?? 1}px ${block.style ?? 'solid'} ${block.color ?? '#e4e4e7'}`,
                        }}
                    />
                </div>
            )

        case 'spacer':
            return (
                <div
                    style={{ height: block.height }}
                    className="bg-[repeating-linear-gradient(45deg,transparent,transparent_6px,rgb(var(--color-accent)/0.06)_6px,rgb(var(--color-accent)/0.06)_12px)]"
                />
            )

        case 'social': {
            const justify = { left: 'flex-start', center: 'center', right: 'flex-end' }[block.align ?? 'center']
            const size = block.iconSize ?? 28
            return (
                <div style={{ ...wrapper, display: 'flex', justifyContent: justify, gap: 8 }}>
                    {block.links.map((l, i) => (
                        <img
                            key={i}
                            src={`https://www.mailjet.com/images/theme/v1/icons/ico-social/${SOCIAL_ICON[l.network]}.png`}
                            alt={l.network}
                            width={size}
                            height={size}
                            style={{ borderRadius: 3, background: SOCIAL_COLOR[l.network] }}
                            draggable={false}
                        />
                    ))}
                </div>
            )
        }

        case 'menu':
            return (
                <div style={{ ...wrapper, textAlign: block.align ?? 'center', fontFamily: settings.fontFamily }}>
                    {block.items.map((item, i) => (
                        <span
                            key={i}
                            style={{ color: block.color ?? settings.textColor, fontSize: block.fontSize ?? 14, padding: '0 10px' }}
                        >
                            {item.label}
                        </span>
                    ))}
                </div>
            )

        case 'html':
            return (
                <div
                    style={{ ...wrapper, fontFamily: settings.fontFamily, color: settings.textColor }}
                    dangerouslySetInnerHTML={{ __html: sanitizeCustomHtml(block.html) }}
                />
            )

        case 'table': {
            const border = block.borderColor ?? '#e4e4e7'
            const cellPad = block.cellPadding ?? 10
            return (
                <div style={wrapper}>
                    <table
                        style={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            fontSize: block.fontSize ?? 14,
                            color: block.textColor ?? settings.textColor,
                            fontFamily: settings.fontFamily,
                            lineHeight: 1.4,
                            border: block.bordered ? `1px solid ${border}` : undefined,
                        }}
                    >
                        <tbody>
                            {block.rows.map((row, ri) => {
                                const isHeader = !!block.headerRow && ri === 0
                                const stripe = !isHeader && block.striped && (ri - (block.headerRow ? 1 : 0)) % 2 === 1
                                return (
                                    <tr key={ri}>
                                        {row.map((cell, ci) => {
                                            const Cell = isHeader ? 'th' : 'td'
                                            return (
                                                <Cell
                                                    key={ci}
                                                    style={{
                                                        padding: cellPad,
                                                        textAlign: block.columnAlign?.[ci] ?? 'left',
                                                        border: block.bordered ? `1px solid ${border}` : undefined,
                                                        borderBottom: `1px solid ${border}`,
                                                        background: isHeader ? block.headerBackgroundColor ?? '#f4f4f5' : stripe ? block.stripeColor ?? '#fafafa' : undefined,
                                                        color: isHeader ? block.headerTextColor ?? settings.headingColor ?? settings.textColor : undefined,
                                                        fontWeight: isHeader ? 700 : undefined,
                                                    }}
                                                >
                                                    <RichText
                                                        singleLine
                                                        html={cell}
                                                        variables={variables}
                                                        placeholder="—"
                                                        onChange={(html) => {
                                                            const rows = block.rows.map((r) => [...r])
                                                            rows[ri][ci] = html
                                                            onChange({ rows })
                                                        }}
                                                    />
                                                </Cell>
                                            )
                                        })}
                                    </tr>
                                )
                            })}
                        </tbody>
                    </table>
                </div>
            )
        }

        case 'coupon': {
            const justify = { left: 'flex-start', center: 'center', right: 'flex-end' }[block.align ?? 'center']
            const color = block.textColor ?? settings.textColor
            return (
                <div style={{ ...wrapper, display: 'flex', justifyContent: justify, fontFamily: settings.fontFamily }}>
                    <div
                        style={{
                            padding: '14px 28px',
                            border: `2px dashed ${block.borderColor ?? settings.linkColor}`,
                            background: block.backgroundColor ?? '#ffffff',
                            borderRadius: 6,
                            textAlign: 'center',
                            color,
                        }}
                    >
                        {block.label && <div style={{ fontSize: 13, marginBottom: 6 }}>{block.label}</div>}
                        <div style={{ fontFamily: "'Courier New', Courier, monospace", fontSize: block.fontSize ?? 24, fontWeight: 700, letterSpacing: 3 }}>
                            {block.code || 'CODE'}
                        </div>
                    </div>
                </div>
            )
        }

        case 'quote':
            return (
                <div style={wrapper}>
                    <div
                        style={{
                            borderLeft: `4px solid ${block.accentColor ?? settings.linkColor}`,
                            padding: '4px 0 4px 18px',
                            fontSize: block.fontSize ?? 18,
                            lineHeight: 1.5,
                            fontStyle: 'italic',
                            color: block.color ?? settings.textColor,
                            fontFamily: settings.fontFamily,
                        }}
                    >
                        <RichText html={block.html} variables={variables} placeholder="Quote" onChange={(html) => onChange({ html })} />
                        {block.citation && <div style={{ marginTop: 10, fontSize: 14, fontStyle: 'normal', opacity: 0.75 }}>— {block.citation}</div>}
                    </div>
                </div>
            )

        case 'signature':
            return (
                <div
                    style={{
                        ...wrapper,
                        display: 'flex',
                        justifyContent: block.align === 'center' ? 'center' : 'flex-start',
                        fontFamily: settings.fontFamily,
                        color: settings.textColor,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                        {block.imageUrl && (
                            <img src={block.imageUrl} alt={block.name} width={56} height={56} draggable={false} style={{ borderRadius: 28, objectFit: 'cover' }} />
                        )}
                        <div>
                            <div style={{ fontSize: 16, fontWeight: 700 }}>{block.name || 'Name'}</div>
                            {block.title && <div style={{ fontSize: 14, opacity: 0.75 }}>{block.title}</div>}
                        </div>
                    </div>
                </div>
            )

        case 'rating': {
            const color = block.color ?? settings.linkColor
            const scores = block.mode === 'nps' ? Array.from({ length: 11 }, (_, i) => i) : [1, 2, 3, 4, 5]
            return (
                <div style={{ ...wrapper, textAlign: block.align ?? 'center', fontFamily: settings.fontFamily, color: settings.textColor }}>
                    {block.question && <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>{block.question}</div>}
                    <div style={{ display: 'flex', gap: block.mode === 'stars' ? 6 : 4, justifyContent: JUSTIFY[block.align ?? 'center'] }}>
                        {scores.map((n) =>
                            block.mode === 'stars' ? (
                                <span key={n} style={{ fontSize: 34, lineHeight: 1, color }}>★</span>
                            ) : (
                                <span
                                    key={n}
                                    style={{
                                        width: block.mode === 'nps' ? 32 : 44,
                                        padding: '9px 0',
                                        border: `1px solid ${color}`,
                                        borderRadius: 6,
                                        color,
                                        fontSize: 15,
                                        fontWeight: 600,
                                        textAlign: 'center',
                                    }}
                                >
                                    {n}
                                </span>
                            ),
                        )}
                    </div>
                    {(block.lowLabel || block.highLabel) && (
                        <div style={{ display: 'flex', justifyContent: 'space-between', maxWidth: block.mode === 'nps' ? 396 : 260, margin: '6px auto 0', fontSize: 12, opacity: 0.7 }}>
                            <span>{block.lowLabel}</span>
                            <span>{block.highLabel}</span>
                        </div>
                    )}
                </div>
            )
        }

        case 'buttons':
            return (
                <div style={wrapper}>
                    <ButtonRow buttons={block.buttons} align={block.align ?? 'center'} radius={block.borderRadius ?? 6} fontSize={block.fontSize ?? 15} settings={settings} />
                </div>
            )

        case 'iconList':
            return (
                <div style={{ ...wrapper, fontFamily: settings.fontFamily }}>
                    {block.items.map((item, i) => (
                        <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', marginBottom: 10 }}>
                            <span
                                style={{
                                    flexShrink: 0,
                                    width: 22,
                                    height: 22,
                                    lineHeight: '22px',
                                    borderRadius: 11,
                                    background: block.iconBackground ?? settings.linkColor,
                                    color: block.iconColor ?? '#ffffff',
                                    textAlign: 'center',
                                    fontSize: 12,
                                    fontWeight: 700,
                                    marginTop: 2,
                                }}
                            >
                                {block.icon === 'number' ? i + 1 : ICON_GLYPH[block.icon]}
                            </span>
                            <div style={{ flex: 1, fontSize: block.fontSize ?? settings.fontSize, lineHeight: 1.5, color: block.color ?? settings.textColor }}>
                                <RichText
                                    singleLine
                                    html={item}
                                    variables={variables}
                                    placeholder="List item"
                                    onChange={(html) => {
                                        const items = [...block.items]
                                        items[i] = html
                                        onChange({ items })
                                    }}
                                />
                            </div>
                        </div>
                    ))}
                </div>
            )

        case 'badge':
            return (
                <div style={{ ...wrapper, textAlign: block.align ?? 'left', fontFamily: settings.fontFamily }}>
                    <span
                        style={{
                            display: 'inline-block',
                            padding: '4px 10px',
                            borderRadius: block.borderRadius ?? 999,
                            background: block.backgroundColor ?? settings.linkColor,
                            color: block.textColor ?? '#ffffff',
                            fontSize: block.fontSize ?? 11,
                            fontWeight: 700,
                            letterSpacing: 1,
                            textTransform: 'uppercase',
                            lineHeight: 1.4,
                        }}
                    >
                        {block.text || 'Badge'}
                    </span>
                </div>
            )

        case 'footer': {
            const linkStyle = { color: block.linkColor ?? block.color ?? '#71717a', textDecoration: 'underline' }
            const links = [
                block.showViewInBrowser && 'View in browser',
                block.showUnsubscribe && 'Unsubscribe',
                block.showPreferences && 'Email preferences',
            ].filter(Boolean) as string[]
            const org = [block.companyName, block.address].filter(Boolean).join(' · ')
            return (
                <div
                    style={{
                        ...wrapper,
                        textAlign: block.align ?? 'center',
                        fontSize: block.fontSize ?? 12,
                        lineHeight: 1.6,
                        color: block.color ?? '#71717a',
                        fontFamily: settings.fontFamily,
                    }}
                >
                    {org && <div>{org}</div>}
                    {block.note && <div>{block.note}</div>}
                    {links.length > 0 && (
                        <div>
                            {links.map((l, i) => (
                                <span key={l}>
                                    {i > 0 && ' · '}
                                    <span style={linkStyle}>{l}</span>
                                </span>
                            ))}
                        </div>
                    )}
                </div>
            )
        }

        case 'calendar':
            return (
                <div style={{ ...wrapper, textAlign: block.align ?? 'center', fontFamily: settings.fontFamily, color: settings.textColor }}>
                    {block.label && <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>{block.label}</div>}
                    <ButtonRow
                        buttons={block.providers.map((p) => ({
                            text: CALENDAR_LABELS[p],
                            href: '#',
                            variant: 'outline' as const,
                            backgroundColor: block.backgroundColor,
                            textColor: block.textColor,
                        }))}
                        align={block.align ?? 'center'}
                        radius={block.borderRadius ?? 6}
                        fontSize={13}
                        settings={settings}
                    />
                </div>
            )

        case 'countdown': {
            // Live image from the API: the same GIF readers will see
            const src = `${BASE_URL}/public/countdown.gif?end=${encodeURIComponent(block.endsAt)}&bg=${hex(block.backgroundColor, '#18181b')}&fg=${hex(block.textColor, '#ffffff')}`
            return (
                <div style={{ ...wrapper, display: 'flex', justifyContent: JUSTIFY[block.align ?? 'center'] }}>
                    <img src={src} alt="Countdown timer" width={block.width ?? 354} draggable={false} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />
                </div>
            )
        }

        case 'qrcode': {
            const size = block.size ?? 160
            const src = `${BASE_URL}/public/qr.png?size=${size * 2}&fg=${hex(block.color, '#000000')}&bg=${hex(block.backgroundColor, '#ffffff')}&data=${encodeURIComponent(block.data || ' ')}`
            return (
                <div style={{ ...wrapper, textAlign: block.align ?? 'center', fontFamily: settings.fontFamily, color: settings.textColor }}>
                    <img src={src} alt={block.alt} width={size} height={size} draggable={false} style={{ display: 'inline-block' }} />
                    {block.caption && <div style={{ fontSize: 13, marginTop: 4 }}>{block.caption}</div>}
                </div>
            )
        }

        case 'progress': {
            const h = block.height ?? 8
            return (
                <div style={{ ...wrapper, fontFamily: settings.fontFamily, color: settings.textColor }}>
                    {block.label && <div style={{ fontSize: 13, marginBottom: 6 }}>{block.label}</div>}
                    <div style={{ height: h, borderRadius: h, background: block.trackColor ?? '#e4e4e7', overflow: 'hidden' }}>
                        <div style={{ width: `${block.value}%`, height: '100%', background: block.color ?? settings.linkColor }} />
                    </div>
                </div>
            )
        }
    }
}
