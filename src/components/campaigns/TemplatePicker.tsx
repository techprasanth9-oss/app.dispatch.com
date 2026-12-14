import { useEffect, useRef, useState } from 'react'
import { Check, LayoutTemplate, Loader2, Search } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { getTemplate, listTemplates, type Template } from '../../services/templateService'
import { EmptyState, ErrorBanner, Loading, Modal, errMsg, ghostBtn, inputClass, primaryBtn } from '../common/ui'

// compiledHtml is excluded from list responses, so fetch it per template on demand.
const htmlCache = new Map<string, Promise<string | null>>()

export function fetchTemplateHtml(id: string): Promise<string | null> {
  let p = htmlCache.get(id)
  if (!p) {
    p = getTemplate(id)
      .then((r) => r.data.compiledHtml ?? null)
      .catch((err) => {
        htmlCache.delete(id)
        throw err
      })
    htmlCache.set(id, p)
  }
  return p
}

export function forgetTemplateHtml(id: string) {
  htmlCache.delete(id)
}

/**
 * Scaled, non-interactive email preview. Untrusted HTML is only ever rendered
 * inside a fully sandboxed iframe (no scripts, no same-origin access).
 */
export function TemplateThumb({ templateId, height = 220, scale = 0.36, lazy = true }: { templateId: string; height?: number; scale?: number; lazy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(!lazy)
  const [html, setHtml] = useState<string | null | undefined>(undefined)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (visible || !ref.current) return
    if (typeof IntersectionObserver === 'undefined') return setVisible(true)
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setVisible(true)
        io.disconnect()
      }
    })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [visible])

  useEffect(() => {
    if (!visible) return
    let alive = true
    setFailed(false)
    setHtml(undefined)
    fetchTemplateHtml(templateId)
      .then((h) => alive && setHtml(h))
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [templateId, visible])

  const frameWidth = 640
  return (
    <div ref={ref} className="relative w-full overflow-hidden bg-white rounded-md border border-line" style={{ height }}>
      {html ? (
        <iframe
          title="Template preview"
          sandbox=""
          srcDoc={html}
          tabIndex={-1}
          aria-hidden
          className="absolute top-0 left-1/2 origin-top pointer-events-none border-0"
          style={{ width: frameWidth, height: height / scale, transform: `translateX(-50%) scale(${scale})` }}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-[12px] text-ink-subtle px-4 text-center bg-surface-sunken/40">
          {failed ? 'Preview unavailable' : html === null ? 'No preview yet — open it in the builder and save.' : <Loader2 className="w-4 h-4 animate-spin" />}
        </div>
      )}
    </div>
  )
}

export default function TemplatePickerDialog({ value, onClose, onPick }: { value: string | null; onClose: () => void; onPick: (t: Template) => void }) {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<string | null>(value)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const r = await listTemplates({ limit: 100 })
      setTemplates(r.data)
    } catch (err) {
      setError(errMsg(err, 'Could not load templates'))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load()
  }, [])

  const shown = templates.filter((t) => !query || t.name.toLowerCase().includes(query.toLowerCase()))
  const picked = templates.find((t) => t._id === selected)

  return (
    <Modal
      title="Choose a template"
      onClose={onClose}
      width="max-w-4xl"
      footer={<>
        <button className={ghostBtn} onClick={onClose}>Cancel</button>
        <button className={primaryBtn} disabled={!picked} onClick={() => picked && onPick(picked)}>Use template</button>
      </>}
    >
      <div className="relative mb-4 max-w-sm">
        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-subtle" />
        <input className={`${inputClass} pl-9`} placeholder="Search templates…" aria-label="Search templates" value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? (
        <Loading label="Loading templates…" />
      ) : templates.length === 0 && !error ? (
        <EmptyState icon={LayoutTemplate} title="No templates yet" actions={<Link to="/builder" search={{}} className={primaryBtn}>Design a template</Link>}>
          Create a template in the builder, then come back to pick it.
        </EmptyState>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {shown.map((t) => {
            const on = t._id === selected
            return (
              <button
                key={t._id}
                type="button"
                onClick={() => setSelected(t._id)}
                onDoubleClick={() => onPick(t)}
                className={`text-left rounded-lg border p-2 transition-colors ${on ? 'border-accent ring-2 ring-accent/20 bg-accent-soft/20' : 'border-line hover:border-line-strong bg-surface'}`}
              >
                <TemplateThumb templateId={t._id} height={180} scale={0.3} />
                <div className="flex items-center gap-1.5 mt-2 px-0.5">
                  <span className="flex-1 text-[12.5px] font-medium text-ink truncate">{t.name}</span>
                  {on && <Check className="w-3.5 h-3.5 text-accent" />}
                </div>
                <p className="text-[11px] text-ink-subtle px-0.5 capitalize">{t.status}</p>
              </button>
            )
          })}
          {shown.length === 0 && <p className="col-span-full text-[13px] text-ink-muted">No templates match “{query}”.</p>}
        </div>
      )}
    </Modal>
  )
}
