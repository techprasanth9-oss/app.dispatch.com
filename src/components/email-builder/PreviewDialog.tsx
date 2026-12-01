import { Check, Copy, Loader2, Monitor, Moon, Smartphone, Sun, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { renderDocument, type RenderResult } from '../../services/templateService'
import type { EmailDocument } from './document'

interface Props {
    doc: EmailDocument
    subject: string
    variables: Array<{ slug: string; name: string; defaultValue?: string | null }>
    onClose: () => void
}

type View = 'email' | 'text' | 'html'

// Rough simulation of the full-inversion dark mode used by Outlook.com,
// Gmail apps and others: colours flip, images are flipped back.
const DARK_MODE_CSS =
    '<style>html{filter:invert(1) hue-rotate(180deg);background:#fff}img{filter:invert(1) hue-rotate(180deg)}</style>'

/**
 * Exact server-rendered output (the same HTML that is exported and sent),
 * shown in a fully sandboxed iframe: no scripts, no same-origin access.
 */
export default function PreviewDialog({ doc, subject, variables, onClose }: Props) {
    const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
    const [dark, setDark] = useState(false)
    const [view, setView] = useState<View>('email')
    const [sample, setSample] = useState<Record<string, string>>({})
    const [result, setResult] = useState<RenderResult | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [copied, setCopied] = useState(false)

    // Debounced so typing sample data doesn't fire a request per keystroke
    useEffect(() => {
        const values = Object.fromEntries(Object.entries(sample).filter(([, v]) => v !== ''))
        const t = setTimeout(() => {
            renderDocument(doc as unknown as Record<string, unknown>, values)
                .then((res) => {
                    setResult(res.data)
                    setError(null)
                })
                .catch((err: Error) => setError(err.message || 'Preview failed'))
        }, 250)
        return () => clearTimeout(t)
    }, [doc, sample])

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    const srcDoc = useMemo(() => {
        if (!result) return ''
        return dark ? result.html.replace('</head>', `${DARK_MODE_CSS}</head>`) : result.html
    }, [result, dark])

    const allVars = useMemo(() => {
        const map = new Map(variables.map((v) => [v.slug, v]))
        for (const v of result?.variables ?? []) if (!map.has(v.slug)) map.set(v.slug, v)
        return Array.from(map.values())
    }, [variables, result])

    const copyHtml = async () => {
        if (!result) return
        await navigator.clipboard.writeText(result.html)
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
    }

    const kb = result ? (result.stats.htmlBytes / 1024).toFixed(1) : null
    const seg = (active: boolean) =>
        `h-7 px-2.5 inline-flex items-center gap-1.5 rounded text-[12px] font-medium transition-colors ${
            active ? 'bg-surface text-ink shadow-sm border border-line' : 'text-ink-muted hover:text-ink border border-transparent'
        }`

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-surface rounded-xl w-full max-w-7xl h-[90vh] flex flex-col border border-line shadow-[0_24px_60px_-24px_rgba(20,20,20,0.25)] overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between gap-3 px-5 py-3 border-b border-line flex-shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <h3 className="font-serif text-[16px] font-semibold text-ink">Preview</h3>
                        {kb && (
                            <span className={`text-[11px] px-2 py-0.5 rounded-full border ${result?.stats.gmailClipped ? 'border-error/40 text-error bg-error/5' : 'border-line text-ink-muted'}`}>
                                {kb} KB{result?.stats.gmailClipped ? ' · Gmail will clip this' : ''}
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="flex p-0.5 bg-surface-sunken/60 border border-line rounded-md">
                            <button type="button" className={seg(view === 'email')} onClick={() => setView('email')}>Email</button>
                            <button type="button" className={seg(view === 'text')} onClick={() => setView('text')}>Plain text</button>
                            <button type="button" className={seg(view === 'html')} onClick={() => setView('html')}>HTML</button>
                        </div>
                        {view === 'email' && (
                            <>
                                <div className="flex p-0.5 bg-surface-sunken/60 border border-line rounded-md">
                                    <button type="button" title="Desktop" className={seg(device === 'desktop')} onClick={() => setDevice('desktop')}>
                                        <Monitor className="w-3.5 h-3.5" />
                                    </button>
                                    <button type="button" title="Mobile" className={seg(device === 'mobile')} onClick={() => setDevice('mobile')}>
                                        <Smartphone className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                                <div className="flex p-0.5 bg-surface-sunken/60 border border-line rounded-md">
                                    <button type="button" title="Light mode" className={seg(!dark)} onClick={() => setDark(false)}>
                                        <Sun className="w-3.5 h-3.5" />
                                    </button>
                                    <button type="button" title="Dark mode (simulated)" className={seg(dark)} onClick={() => setDark(true)}>
                                        <Moon className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            </>
                        )}
                        {view === 'html' && (
                            <button type="button" onClick={copyHtml} className="h-8 px-3 inline-flex items-center gap-1.5 bg-accent hover:bg-accent-hover text-white rounded-md text-[12px] font-medium">
                                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied' : 'Copy HTML'}
                            </button>
                        )}
                        <button type="button" onClick={onClose} title="Close (Esc)" className="w-8 h-8 inline-flex items-center justify-center rounded-md border border-line text-ink-muted hover:text-ink">
                            <X className="w-4 h-4" />
                        </button>
                    </div>
                </div>

                <div className="flex-1 flex overflow-hidden">
                    {allVars.length > 0 && (
                        <aside className="w-64 border-r border-line bg-surface-sunken/40 flex-col overflow-hidden flex-shrink-0 hidden md:flex">
                            <div className="px-4 pt-4 pb-3 border-b border-line">
                                <h4 className="text-[10.5px] font-semibold text-ink uppercase tracking-[0.14em]">Test data</h4>
                                <p className="text-[11.5px] text-ink-muted mt-0.5">Empty fields use the fallback or default.</p>
                            </div>
                            <div className="flex-1 overflow-y-auto p-4 space-y-3">
                                {allVars.map((v) => (
                                    <label key={v.slug} className="block">
                                        <span className="flex items-baseline justify-between gap-2 mb-1">
                                            <span className="text-[12px] font-medium text-ink truncate">{v.name}</span>
                                            <code className="font-mono text-[10.5px] text-ink-subtle truncate">{`{{${v.slug}}}`}</code>
                                        </span>
                                        <input
                                            value={sample[v.slug] ?? ''}
                                            onChange={(e) => setSample((p) => ({ ...p, [v.slug]: e.target.value }))}
                                            placeholder={v.defaultValue || '—'}
                                            className="w-full h-8 px-2.5 text-[12.5px] bg-surface border border-line rounded-md text-ink focus:outline-none focus:border-accent"
                                        />
                                    </label>
                                ))}
                            </div>
                        </aside>
                    )}

                    <div className="flex-1 overflow-auto bg-paper">
                        {error && <div className="m-4 p-3 rounded-md border border-error/30 bg-error/5 text-[12.5px] text-error">{error}</div>}
                        {!result && !error && (
                            <div className="h-full flex items-center justify-center text-ink-muted text-[13px] gap-2">
                                <Loader2 className="w-4 h-4 animate-spin" /> Rendering…
                            </div>
                        )}
                        {result && view === 'email' && (
                            <div className="flex flex-col items-center py-6 px-4">
                                {/* Inbox header mock: what readers see before opening */}
                                <div className="mb-4 rounded-lg border border-line bg-surface px-4 py-3" style={{ width: device === 'mobile' ? 375 : 680, maxWidth: '100%' }}>
                                    <div className="text-[13px] font-semibold text-ink truncate">{subject || 'No subject line'}</div>
                                    <div className="text-[12px] text-ink-muted truncate">{doc.settings.preheader || result.text.slice(0, 120)}</div>
                                </div>
                                <iframe
                                    title="Email preview"
                                    sandbox=""
                                    srcDoc={srcDoc}
                                    className="bg-white border border-line rounded-lg shadow-[0_16px_48px_-16px_rgba(20,20,20,0.12)] transition-[width] duration-300"
                                    style={{ width: device === 'mobile' ? 375 : 680, maxWidth: '100%', height: 'calc(90vh - 190px)' }}
                                />
                            </div>
                        )}
                        {result && view === 'text' && (
                            <pre className="m-6 p-5 rounded-lg bg-surface border border-line text-[13px] text-ink whitespace-pre-wrap font-mono leading-relaxed">{result.text}</pre>
                        )}
                        {result && view === 'html' && (
                            <pre className="m-6 p-5 rounded-lg bg-ink text-paper/90 text-[12px] whitespace-pre-wrap break-all font-mono leading-relaxed">{result.html}</pre>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
