import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Check,
  Circle,
  Clock,
  Loader2,
  Send,
  Braces,
  ExternalLink,
  Eye,
  CalendarClock,
  AlertTriangle,
  CloudOff,
  Info,
} from 'lucide-react'
import {
  updateCampaign,
  audienceCount,
  sendCampaign,
  cancelCampaign,
  sendTest,
  type Campaign,
  type CampaignInput,
} from '../../services/campaignService'
import { listLists, type ContactList } from '../../services/audienceService'
import { getTemplate, type Template } from '../../services/templateService'
import { CONTACT_MERGE_TAGS, EMAIL_RE, insertAtSelection, parseEmailList } from '../../lib/mergeTags'
import { formatDateTime, localInputToIso, toLocalInputValue } from '../../lib/datetime'
import ListPicker from '../contacts/ListPicker'
import TemplatePickerDialog, { TemplateThumb, fetchTemplateHtml } from './TemplatePicker'
import CampaignStatusBadge from './CampaignStatusBadge'
import { ConfirmDialog, Modal, errMsg, ghostBtn, inputClass, labelClass, primaryBtn, secondaryBtn, useToast } from '../common/ui'

interface FormState {
  name: string
  listIds: string[]
  fromName: string
  fromEmail: string
  replyTo: string
  subject: string
  preheader: string
  templateId: string | null
}

const fromCampaign = (c: Campaign): FormState => ({
  name: c.name,
  listIds: c.listIds,
  fromName: c.fromName ?? '',
  fromEmail: c.fromEmail ?? '',
  replyTo: c.replyTo ?? '',
  subject: c.subject ?? '',
  preheader: c.preheader ?? '',
  templateId: c.templateId,
})

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i])

/** Diff the form against the server copy; skips values the server would reject. */
function buildPatch(f: FormState, c: Campaign): CampaignInput {
  const p: CampaignInput = {}
  const name = f.name.trim()
  if (name && name !== c.name) p.name = name
  if (!sameList(f.listIds, c.listIds)) p.listIds = f.listIds
  if (f.subject !== (c.subject ?? '')) p.subject = f.subject
  const nullable = (v: string) => (v.trim() ? v.trim() : null)
  if (nullable(f.preheader) !== (c.preheader ?? null)) p.preheader = nullable(f.preheader)
  if (nullable(f.fromName) !== (c.fromName ?? null)) p.fromName = nullable(f.fromName)
  const fe = nullable(f.fromEmail)
  if (fe !== (c.fromEmail ?? null) && (fe === null || EMAIL_RE.test(fe))) p.fromEmail = fe
  const rt = nullable(f.replyTo)
  if (rt !== (c.replyTo ?? null) && (rt === null || EMAIL_RE.test(rt))) p.replyTo = rt
  if (f.templateId !== c.templateId) p.templateId = f.templateId
  return p
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export default function CampaignEditor({ campaign, onChange }: { campaign: Campaign; onChange: (c: Campaign) => void }) {
  const toast = useToast()
  const [form, setForm] = useState<FormState>(() => fromCampaign(campaign))
  const [lists, setLists] = useState<ContactList[]>([])
  const [listsError, setListsError] = useState<string | null>(null)
  const [count, setCount] = useState<number | null>(null)
  const [counting, setCounting] = useState(false)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [saveError, setSaveError] = useState<string | null>(null)
  const [template, setTemplate] = useState<Pick<Template, '_id' | 'name'> | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [testTo, setTestTo] = useState('')
  const [testing, setTesting] = useState(false)
  const [mode, setMode] = useState<'now' | 'schedule'>(campaign.status === 'scheduled' ? 'schedule' : 'now')
  const [when, setWhen] = useState(() =>
    toLocalInputValue(campaign.scheduledAt ? new Date(campaign.scheduledAt) : new Date(Date.now() + 60 * 60 * 1000)),
  )
  const [confirm, setConfirm] = useState(false)
  const [sending, setSending] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const serverRef = useRef(campaign)
  serverRef.current = campaign
  const formRef = useRef(form)
  formRef.current = form
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inflight = useRef<Promise<void> | null>(null)

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone

  // ── Data ───────────────────────────────────────────────────
  const loadLists = useCallback(() => {
    setListsError(null)
    listLists()
      .then(setLists)
      .catch((err) => setListsError(errMsg(err, 'Could not load lists')))
  }, [])
  useEffect(loadLists, [loadLists])

  useEffect(() => {
    if (!form.templateId) return setTemplate(null)
    if (template?._id === form.templateId) return
    let alive = true
    getTemplate(form.templateId)
      .then((r) => alive && setTemplate({ _id: r.data._id, name: r.data.name }))
      .catch(() => alive && setTemplate({ _id: form.templateId!, name: 'Template not found' }))
    return () => {
      alive = false
    }
  }, [form.templateId])

  const refreshCount = useCallback(async (ids: string[]) => {
    if (!ids.length) return setCount(0)
    setCounting(true)
    try {
      const n = await audienceCount(ids)
      setCount(n)
      return n
    } catch {
      setCount(null)
    } finally {
      setCounting(false)
    }
  }, [])
  useEffect(() => {
    const t = setTimeout(() => refreshCount(form.listIds), 250)
    return () => clearTimeout(t)
  }, [form.listIds, refreshCount])

  // ── Autosave ───────────────────────────────────────────────
  const saveNow = useCallback(async (): Promise<boolean> => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    if (inflight.current) await inflight.current
    const patch = buildPatch(formRef.current, serverRef.current)
    if (!Object.keys(patch).length) return true
    setSaveState('saving')
    let ok = true
    const run = (async () => {
      try {
        const updated = await updateCampaign(serverRef.current._id, patch)
        serverRef.current = updated
        onChange(updated)
        setSaveState('saved')
        setSaveError(null)
      } catch (err) {
        ok = false
        setSaveState('error')
        setSaveError(errMsg(err, 'Could not save changes'))
      }
    })()
    inflight.current = run
    await run
    inflight.current = null
    return ok
  }, [onChange])

  useEffect(() => {
    if (!Object.keys(buildPatch(form, serverRef.current)).length) return
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      saveNow()
    }, 800)
  }, [form, saveNow])

  // Flush pending edits on unmount.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current)
        const patch = buildPatch(formRef.current, serverRef.current)
        if (Object.keys(patch).length) updateCampaign(serverRef.current._id, patch).catch(() => {})
      }
    },
    [],
  )

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))

  // ── Validation / checklist ─────────────────────────────────
  const fromEmailBad = !!form.fromEmail.trim() && !EMAIL_RE.test(form.fromEmail.trim())
  const replyToBad = !!form.replyTo.trim() && !EMAIL_RE.test(form.replyTo.trim())
  const done = {
    name: !!form.name.trim(),
    audience: form.listIds.length > 0 && (count ?? 0) > 0,
    from: !fromEmailBad && !replyToBad,
    subject: !!form.subject.trim(),
    template: !!form.templateId,
  }
  const ready = done.name && done.audience && done.from && done.subject && done.template
  const scheduled = campaign.status === 'scheduled'
  const sendingSoon = scheduled && !!campaign.scheduledAt && new Date(campaign.scheduledAt).getTime() <= Date.now() + 5000

  // ── Actions ────────────────────────────────────────────────
  async function onTest() {
    const to = parseEmailList(testTo)
    const bad = to.filter((e) => !EMAIL_RE.test(e))
    if (!to.length) return toast.show('Enter at least one email address', 'error')
    if (bad.length) return toast.show(`Not a valid email: ${bad[0]}`, 'error')
    if (to.length > 5) return toast.show('Send a test to at most 5 addresses', 'error')
    if (!(await saveNow())) return toast.show('Fix the save error first', 'error')
    setTesting(true)
    try {
      const n = await sendTest(campaign._id, to)
      toast.show(`Test sent to ${n} address${n === 1 ? '' : 'es'}`)
    } catch (err) {
      toast.show(errMsg(err, 'Test send failed'), 'error')
    } finally {
      setTesting(false)
    }
  }

  async function openConfirm() {
    if (mode === 'schedule') {
      const iso = localInputToIso(when)
      if (!iso) return toast.show('Pick a date and time', 'error')
      if (new Date(iso).getTime() < Date.now() + 60_000) return toast.show('Pick a time at least a minute in the future', 'error')
    }
    if (!(await saveNow())) return toast.show('Fix the save error first', 'error')
    await refreshCount(form.listIds)
    setConfirm(true)
  }

  async function onSend() {
    setSending(true)
    try {
      const sendAt = mode === 'schedule' ? localInputToIso(when) : null
      const updated = await sendCampaign(campaign._id, sendAt)
      setConfirm(false)
      toast.show(sendAt ? `Scheduled for ${formatDateTime(sendAt)}` : 'Sending started')
      onChange(updated)
    } catch (err) {
      toast.show(errMsg(err, 'Could not send'), 'error')
    } finally {
      setSending(false)
    }
  }

  async function onCancelSchedule() {
    setCancelling(true)
    try {
      onChange(await cancelCampaign(campaign._id))
      toast.show('Schedule cancelled — the campaign is a draft again')
    } catch (err) {
      toast.show(errMsg(err, 'Could not cancel'), 'error')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div>
      {toast.node}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div className="min-w-0">
          <Link to="/campaigns" className="text-[12px] text-ink-muted hover:text-ink">← Campaigns</Link>
          <div className="flex items-center gap-3 mt-2">
            <h1 className="font-serif text-[30px] lg:text-[36px] font-semibold text-ink tracking-tight leading-tight truncate">{form.name || 'Untitled campaign'}</h1>
            <CampaignStatusBadge status={campaign.status} />
          </div>
        </div>
        <SaveIndicator state={saveState} error={saveError} onRetry={saveNow} />
      </div>

      {scheduled && (
        <div className="mb-6 flex items-center gap-3 px-4 py-3 rounded-lg border border-warning/30 bg-warning/5">
          {sendingSoon ? <Loader2 className="w-4 h-4 text-warning animate-spin" /> : <CalendarClock className="w-4 h-4 text-warning" />}
          <p className="text-[13px] text-ink flex-1">
            {sendingSoon ? 'Sending will start in a few seconds…' : <>Scheduled for <strong>{formatDateTime(campaign.scheduledAt)}</strong>. Edits are still saved until then.</>}
          </p>
          <button className={secondaryBtn} disabled={cancelling} onClick={onCancelSchedule}>
            {cancelling && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Cancel {sendingSoon ? 'send' : 'schedule'}
          </button>
        </div>
      )}

      <div className="space-y-4">
        <Step done={done.name} title="Name" hint="Internal — recipients don’t see it.">
          <input className={inputClass} maxLength={200} value={form.name} onChange={(e) => set('name', e.target.value)} aria-label="Campaign name" />
          {!done.name && <p className="text-[12px] text-error mt-1">A name is required.</p>}
        </Step>

        <Step
          done={done.audience}
          title="To"
          hint={
            form.listIds.length === 0 ? 'Choose who receives this campaign.' : counting ? 'Counting recipients…' : count === null ? 'Could not count recipients.' : (
              <><strong className="text-ink">{count.toLocaleString()}</strong> subscribed contact{count === 1 ? '' : 's'} (duplicates across lists are sent once).</>
            )
          }
        >
          {listsError ? (
            <p className="text-[12.5px] text-error">{listsError} <button className="underline" onClick={loadLists}>Retry</button></p>
          ) : (
            <ListPicker lists={lists} value={form.listIds} onChange={(ids) => set('listIds', ids)} emptyHint="No lists yet — create one on the Contacts page." />
          )}
          {form.listIds.length > 0 && count === 0 && !counting && <p className="text-[12px] text-warning mt-2">The selected lists have no subscribed contacts.</p>}
          <Link to="/contacts" className="inline-block mt-2 text-[12px] text-accent hover:underline">Manage contacts</Link>
        </Step>

        <Step done={done.from} optional title="From" hint="Leave blank to use your email provider connection’s defaults.">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="from-name">From name</label>
              <input id="from-name" className={inputClass} maxLength={100} value={form.fromName} onChange={(e) => set('fromName', e.target.value)} placeholder="e.g. Acme Team" />
            </div>
            <div>
              <label className={labelClass} htmlFor="from-email">From email</label>
              <input id="from-email" className={`${inputClass} ${fromEmailBad ? 'border-error' : ''}`} value={form.fromEmail} onChange={(e) => set('fromEmail', e.target.value)} placeholder="news@yourdomain.com" />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass} htmlFor="reply-to">Reply-to <span className="text-ink-subtle font-normal">(optional)</span></label>
              <input id="reply-to" className={`${inputClass} ${replyToBad ? 'border-error' : ''}`} value={form.replyTo} onChange={(e) => set('replyTo', e.target.value)} placeholder="support@yourdomain.com" />
            </div>
          </div>
          {(fromEmailBad || replyToBad) && <p className="text-[12px] text-error mt-2">Enter a valid email address (not saved until it’s valid).</p>}
          <p className="text-[11.5px] text-ink-subtle mt-2 flex items-start gap-1.5">
            <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
            <span>The from address must be a sender or domain verified with your email provider (<Link to="/settings/integrations" className="text-accent hover:underline">Integrations</Link>), otherwise delivery fails.</span>
          </p>
        </Step>

        <Step done={done.subject} title="Subject" hint="What recipients see in their inbox.">
          <MergeField label="Subject line" id="subject" value={form.subject} max={300} recommended={60} onChange={(v) => set('subject', v)} placeholder="e.g. {{first_name|there}}, our December update" />
          <div className="mt-4">
            <MergeField label="Preview text" optional id="preheader" value={form.preheader} max={300} recommended={90} onChange={(v) => set('preheader', v)} placeholder="Shown after the subject in most inboxes" />
          </div>
        </Step>

        <Step done={done.template} title="Content" hint="The template this campaign sends.">
          {form.templateId ? (
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="w-full sm:w-56 flex-shrink-0">
                <TemplateThumb templateId={form.templateId} height={260} scale={0.34} lazy={false} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-medium text-ink truncate">{template?.name ?? '…'}</p>
                <p className="text-[12px] text-ink-muted mb-3">Merge tags like <code className="font-mono">{'{{first_name}}'}</code> and <code className="font-mono">{'{{unsubscribe_url}}'}</code> are filled per recipient.</p>
                <div className="flex flex-wrap gap-2">
                  <button className={secondaryBtn} onClick={() => setPickerOpen(true)}>Change template</button>
                  <button className={secondaryBtn} onClick={() => setPreviewOpen(true)}><Eye className="w-3.5 h-3.5" /> Preview</button>
                  <Link to="/builder" search={{ id: form.templateId }} className={ghostBtn}>
                    Edit in builder <ExternalLink className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <button className={secondaryBtn} onClick={() => setPickerOpen(true)}>Choose a template</button>
          )}
        </Step>

        <Step title="Send a test" optional hint="Up to 5 addresses. If an address is one of your contacts, its merge-tag data is used.">
          <div className="flex flex-col sm:flex-row gap-2">
            <input className={inputClass} value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com, teammate@example.com" aria-label="Test recipients" onKeyDown={(e) => e.key === 'Enter' && onTest()} />
            <button className={`${secondaryBtn} flex-shrink-0`} disabled={testing || !form.templateId} onClick={onTest}>
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />} Send test
            </button>
          </div>
          {!form.templateId && <p className="text-[12px] text-ink-subtle mt-1.5">Choose a template first.</p>}
        </Step>

        {/* Send */}
        <section className="bg-surface border border-line rounded-lg p-5">
          <h2 className="font-serif text-[18px] font-semibold text-ink mb-3">{scheduled ? 'Reschedule or send' : 'Send'}</h2>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="inline-grid grid-cols-2 gap-1 p-1 rounded-lg bg-surface-sunken/60 border border-line">
              {(['now', 'schedule'] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={`h-8 px-3 rounded-md text-[13px] font-medium ${mode === m ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}>
                  {m === 'now' ? 'Send now' : 'Schedule'}
                </button>
              ))}
            </div>
            {mode === 'schedule' && (
              <div className="flex items-center gap-2">
                <input type="datetime-local" aria-label="Send at" className={`${inputClass} w-auto`} value={when} min={toLocalInputValue(new Date())} onChange={(e) => setWhen(e.target.value)} />
                <span className="text-[11.5px] text-ink-subtle whitespace-nowrap">{tz}</span>
              </div>
            )}
            <button className={`${primaryBtn} sm:ml-auto h-10 px-5`} disabled={!ready || sending || sendingSoon} onClick={openConfirm}>
              {mode === 'now' ? <Send className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
              {mode === 'now' ? 'Send now' : scheduled ? 'Update schedule' : 'Schedule'}
            </button>
          </div>
          {!ready && (
            <p className="text-[12px] text-ink-muted mt-3">
              Still needed: {[!done.name && 'name', !done.audience && 'recipients', !done.from && 'valid from/reply-to', !done.subject && 'subject', !done.template && 'template'].filter(Boolean).join(', ')}.
            </p>
          )}
        </section>
      </div>

      {pickerOpen && (
        <TemplatePickerDialog
          value={form.templateId}
          onClose={() => setPickerOpen(false)}
          onPick={(t) => {
            setTemplate({ _id: t._id, name: t.name })
            set('templateId', t._id)
            if (!form.subject.trim() && t.subjectLine) set('subject', t.subjectLine)
            setPickerOpen(false)
          }}
        />
      )}
      {previewOpen && form.templateId && <PreviewDialog templateId={form.templateId} onClose={() => setPreviewOpen(false)} />}
      {confirm && (
        <ConfirmDialog
          title={mode === 'now' ? 'Send campaign now?' : 'Schedule campaign?'}
          confirmLabel={mode === 'now' ? 'Send now' : 'Schedule'}
          danger={false}
          busy={sending}
          message={
            <>
              <p>
                “{form.subject}” will go to <strong>{(count ?? 0).toLocaleString()} subscribed contact{count === 1 ? '' : 's'}</strong>
                {mode === 'schedule' ? <> on <strong>{formatDateTime(localInputToIso(when))}</strong> ({tz})</> : ' right away'}.
              </p>
              {mode === 'now' && <p className="text-[12.5px] text-ink-muted mt-2">Once sending starts the campaign can be stopped but not edited.</p>}
              {count === 0 && <p className="text-[12.5px] text-error mt-2">No one would receive this — the server will reject it.</p>}
            </>
          }
          onConfirm={onSend}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  )
}

// ── Pieces ─────────────────────────────────────────────────────────────────

function Step({ done, title, hint, optional, children }: { done?: boolean; title: string; hint?: ReactNode; optional?: boolean; children: ReactNode }) {
  return (
    <section className="bg-surface border border-line rounded-lg p-5">
      <div className="flex items-start gap-3 mb-3">
        <span className={`mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${done ? 'bg-success text-white' : 'border border-line-strong text-transparent'}`}>
          {done ? <Check className="w-3 h-3" strokeWidth={3} /> : <Circle className="w-2 h-2" />}
        </span>
        <div className="min-w-0">
          <h2 className="text-[14.5px] font-semibold text-ink">
            {title} {optional && <span className="text-[11.5px] font-normal text-ink-subtle">optional</span>}
          </h2>
          {hint && <p className="text-[12.5px] text-ink-muted">{hint}</p>}
        </div>
      </div>
      <div className="pl-8">{children}</div>
    </section>
  )
}

function SaveIndicator({ state, error, onRetry }: { state: SaveState; error: string | null; onRetry: () => void }) {
  if (state === 'saving') return <span className="text-[12px] text-ink-muted flex items-center gap-1.5"><Loader2 className="w-3 h-3 animate-spin" /> Saving…</span>
  if (state === 'saved') return <span className="text-[12px] text-ink-muted flex items-center gap-1.5"><Check className="w-3 h-3 text-success" /> All changes saved</span>
  if (state === 'error')
    return (
      <span className="text-[12px] text-error flex items-center gap-1.5" role="alert">
        <CloudOff className="w-3.5 h-3.5" /> {error} <button className="underline" onClick={onRetry}>Retry</button>
      </span>
    )
  return <span className="text-[12px] text-ink-subtle">Changes save automatically</span>
}

function MergeField({ label, id, value, onChange, max, recommended, placeholder, optional }: { label: string; id: string; value: string; onChange: (v: string) => void; max: number; recommended: number; placeholder?: string; optional?: boolean }) {
  const ref = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const insert = (tag: string) => {
    const el = ref.current
    const r = insertAtSelection(value, tag, el?.selectionStart, el?.selectionEnd)
    onChange(r.value.slice(0, max))
    setOpen(false)
    requestAnimationFrame(() => {
      el?.focus()
      el?.setSelectionRange(r.caret, r.caret)
    })
  }
  const over = value.length > recommended
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <label className="text-[12px] font-medium text-ink" htmlFor={id}>
          {label} {optional && <span className="text-ink-subtle font-normal">(optional)</span>}
        </label>
        <div className="relative">
          <button type="button" className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline" onClick={() => setOpen(!open)} aria-expanded={open}>
            <Braces className="w-3 h-3" /> Merge tag
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute right-0 top-6 z-20 w-64 bg-surface border border-line rounded-md shadow-lg py-1">
                {CONTACT_MERGE_TAGS.map((t) => (
                  <button key={t.tag} type="button" className="w-full text-left px-3 py-1.5 hover:bg-surface-sunken/60" onClick={() => insert(t.tag)}>
                    <span className="block text-[12.5px] text-ink">{t.label}</span>
                    <span className="block text-[11px] font-mono text-ink-subtle">{t.tag}</span>
                  </button>
                ))}
                <p className="px-3 pt-1.5 pb-1 text-[11px] text-ink-subtle border-t border-line mt-1">
                  Custom fields work too, e.g. <code className="font-mono">{'{{company}}'}</code>. Add a fallback with <code className="font-mono">|</code>.
                </p>
              </div>
            </>
          )}
        </div>
      </div>
      <input ref={ref} id={id} className={inputClass} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      <p className={`text-[11.5px] mt-1 text-right tabular-nums ${over ? 'text-warning' : 'text-ink-subtle'}`}>
        {over && <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5" />}
        {value.length} / {max}
        {over && ` — under ${recommended} characters displays best on mobile`}
      </p>
    </div>
  )
}

function PreviewDialog({ templateId, onClose }: { templateId: string; onClose: () => void }) {
  const [html, setHtml] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    fetchTemplateHtml(templateId).then(setHtml).catch(() => setHtml(null))
  }, [templateId])
  return (
    <Modal title="Preview" subtitle="Merge tags are shown unfilled." onClose={onClose} width="max-w-3xl">
      {html === undefined ? (
        <div className="py-16 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-ink-muted" /></div>
      ) : html ? (
        <iframe title="Email preview" sandbox="" srcDoc={html} className="w-full h-[70vh] bg-white border border-line rounded-md" />
      ) : (
        <p className="text-[13px] text-ink-muted py-8 text-center">No preview available — open the template in the builder and save it.</p>
      )}
    </Modal>
  )
}
