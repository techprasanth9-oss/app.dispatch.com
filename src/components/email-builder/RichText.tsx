import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { sanitizeRichText } from './sanitize'
import { Bold, Italic, Underline, Strikethrough, Link2, Unlink, Braces, RemoveFormatting } from 'lucide-react'

interface Props {
    html: string
    onChange: (html: string) => void
    style?: CSSProperties
    className?: string
    /** Render as a single line (headings, list items): Enter is blocked. */
    singleLine?: boolean
    placeholder?: string
    variables?: Array<{ slug: string; name: string }>
    tag?: 'div' | 'h1' | 'h2' | 'h3' | 'span'
}

/**
 * Inline WYSIWYG text. Uncontrolled while focused (so the caret never
 * jumps); re-synced from props when the value changes externally, e.g.
 * on undo. Pasted content is inserted as plain text — the classic source
 * of broken email markup is formatting pasted from Word or Google Docs.
 * Output is sanitised server-side, so the toolbar only needs to offer
 * what the renderer allows: inline formatting, links and merge tags.
 */
export default function RichText({
    html,
    onChange,
    style,
    className,
    singleLine,
    placeholder,
    variables = [],
    tag = 'div',
}: Props) {
    const ref = useRef<HTMLElement | null>(null)
    const [focused, setFocused] = useState(false)
    const [showVars, setShowVars] = useState(false)

    useEffect(() => {
        const el = ref.current
        if (!el || document.activeElement === el) return
        const clean = sanitizeRichText(html)
        if (el.innerHTML !== clean) el.innerHTML = clean
    }, [html])

    const emit = () => {
        const el = ref.current
        if (el) onChange(el.innerHTML === '<br>' ? '' : el.innerHTML)
    }

    const exec = (command: string, value?: string) => {
        ref.current?.focus()
        document.execCommand(command, false, value)
        emit()
    }

    const addLink = () => {
        const url = window.prompt('Link URL (https://, mailto: or {{variable}})', 'https://')
        if (url) exec('createLink', url)
    }

    const insertVariable = (slug: string) => {
        exec('insertText', `{{${slug}}}`)
        setShowVars(false)
    }

    const Tag = tag as 'div'
    const btn =
        'w-7 h-7 inline-flex items-center justify-center rounded text-paper/80 hover:text-paper hover:bg-paper/10 transition-colors'

    return (
        <div className="relative">
            {focused && (
                <div
                    className="absolute -top-10 left-0 z-30 flex items-center gap-0.5 p-1 rounded-md bg-ink shadow-lg"
                    onMouseDown={(e) => e.preventDefault()}
                >
                    <button type="button" className={btn} title="Bold (⌘B)" onClick={() => exec('bold')}>
                        <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={btn} title="Italic (⌘I)" onClick={() => exec('italic')}>
                        <Italic className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={btn} title="Underline (⌘U)" onClick={() => exec('underline')}>
                        <Underline className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={btn} title="Strikethrough" onClick={() => exec('strikeThrough')}>
                        <Strikethrough className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-px h-4 bg-paper/20 mx-0.5" />
                    <button type="button" className={btn} title="Add link (⌘K)" onClick={addLink}>
                        <Link2 className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={btn} title="Remove link" onClick={() => exec('unlink')}>
                        <Unlink className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={btn} title="Clear formatting" onClick={() => exec('removeFormat')}>
                        <RemoveFormatting className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-px h-4 bg-paper/20 mx-0.5" />
                    <div className="relative">
                        <button
                            type="button"
                            className={`${btn} w-auto px-2 gap-1 text-[11px] font-medium`}
                            title="Insert merge tag"
                            onClick={() => setShowVars((v) => !v)}
                        >
                            <Braces className="w-3.5 h-3.5" /> Merge tag
                        </button>
                        {showVars && (
                            <div className="absolute top-8 left-0 w-56 max-h-64 overflow-y-auto rounded-md bg-surface border border-line shadow-lg py-1">
                                {[...variables, ...COMMON_TAGS.filter((c) => !variables.some((v) => v.slug === c.slug))].map(
                                    (v) => (
                                        <button
                                            key={v.slug}
                                            type="button"
                                            onClick={() => insertVariable(v.slug)}
                                            className="w-full text-left px-3 py-1.5 hover:bg-surface-sunken flex items-center justify-between gap-2"
                                        >
                                            <span className="text-[12px] text-ink truncate">{v.name}</span>
                                            <code className="text-[10.5px] text-ink-subtle font-mono truncate">{`{{${v.slug}}}`}</code>
                                        </button>
                                    ),
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
            <Tag
                ref={ref as any}
                contentEditable
                suppressContentEditableWarning
                data-placeholder={placeholder}
                className={`outline-none focus:ring-0 empty:before:content-[attr(data-placeholder)] empty:before:text-ink-subtle [&_a]:underline ${className ?? ''}`}
                style={{ margin: 0, ...style }}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                    setFocused(false)
                    setShowVars(false)
                    emit()
                }}
                onInput={emit}
                onKeyDown={(e) => {
                    if (singleLine && e.key === 'Enter') e.preventDefault()
                    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                        e.preventDefault()
                        addLink()
                    }
                    // Keep editor-level shortcuts (delete block, duplicate…) from firing while typing
                    e.stopPropagation()
                }}
                onPaste={(e) => {
                    e.preventDefault()
                    const text = e.clipboardData.getData('text/plain')
                    document.execCommand('insertText', false, singleLine ? text.replace(/\s*\n\s*/g, ' ') : text)
                }}
            />
        </div>
    )
}

const COMMON_TAGS = [
    { slug: 'first_name', name: 'First name' },
    { slug: 'last_name', name: 'Last name' },
    { slug: 'email', name: 'Email' },
    { slug: 'company', name: 'Company' },
    { slug: 'unsubscribe_url', name: 'Unsubscribe link' },
    { slug: 'view_in_browser_url', name: 'View in browser link' },
]
