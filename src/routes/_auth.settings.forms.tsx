import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { FileText, Plus, Pencil, Trash2, ExternalLink, Loader2, Code2 } from 'lucide-react'
import { useAuth } from '../store/authContext'
import {
  listForms,
  listLists,
  createForm,
  updateForm,
  deleteForm,
  formUrl,
  formEmbedCode,
  type SignupForm,
  type ContactList,
  type FormInput,
} from '../services/audienceService'
import ListPicker from '../components/contacts/ListPicker'
import {
  Badge,
  ConfirmDialog,
  CopyButton,
  EmptyState,
  ErrorBanner,
  Loading,
  Modal,
  Toggle,
  errMsg,
  ghostBtn,
  inputClass,
  labelClass,
  primaryBtn,
  secondaryBtn,
  useToast,
} from '../components/common/ui'

/**
 * /settings/forms — hosted signup forms. Each form has a public page at
 * /p/f/:publicId on the API origin plus a plain HTML embed snippet.
 */

const DEFAULTS: Required<Omit<FormInput, 'name'>> = {
  listIds: [],
  doubleOptIn: true,
  collectName: true,
  title: 'Subscribe to our newsletter',
  description: null,
  buttonText: 'Subscribe',
  successMessage: 'Thanks for subscribing!',
  redirectUrl: null,
}

function FormsPage() {
  const { workspace } = useAuth()
  const toast = useToast()
  const [forms, setForms] = useState<SignupForm[]>([])
  const [lists, setLists] = useState<ContactList[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<SignupForm | 'new' | null>(null)
  const [embedFor, setEmbedFor] = useState<SignupForm | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<SignupForm | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [f, l] = await Promise.all([listForms(), listLists()])
      setForms(f)
      setLists(l)
    } catch (err) {
      setError(errMsg(err, 'Could not load signup forms'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (workspace) load()
  }, [workspace?._id, load])

  async function onDelete(f: SignupForm) {
    setBusy(true)
    try {
      await deleteForm(f._id)
      toast.show('Form deleted')
      setDeleteTarget(null)
      load()
    } catch (err) {
      toast.show(errMsg(err, 'Could not delete form'), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!workspace) return <div className="text-ink-muted text-[13px]">No active workspace.</div>
  const listName = new Map(lists.map((l) => [l._id, l.name]))

  return (
    <div>
      {toast.node}
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold text-ink-subtle uppercase tracking-[0.14em] mb-2">{workspace.name}</p>
          <h1 className="font-serif text-[32px] font-semibold text-ink tracking-tight leading-tight mb-1.5">Signup forms</h1>
          <p className="text-[14px] text-ink-muted leading-relaxed">
            Collect subscribers with a hosted page or a snippet on your site. New signups appear in{' '}
            <Link to="/contacts" className="text-accent hover:underline">Contacts</Link>.
          </p>
        </div>
        <button className={`${primaryBtn} flex-shrink-0`} onClick={() => setEditing('new')}>
          <Plus className="w-3.5 h-3.5" strokeWidth={2.25} /> New form
        </button>
      </header>

      {error && <ErrorBanner message={error} onRetry={load} />}
      {loading ? (
        <Loading label="Loading forms…" />
      ) : error ? null : forms.length === 0 ? (
        <EmptyState icon={FileText} title="No signup forms yet" actions={<button className={primaryBtn} onClick={() => setEditing('new')}><Plus className="w-3.5 h-3.5" /> Create a form</button>}>
          Share a hosted signup link, or paste a small HTML form into your website.
        </EmptyState>
      ) : (
        <div className="space-y-3">
          {forms.map((f) => (
            <div key={f._id} className="bg-surface border border-line rounded-lg p-4">
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-serif text-[16px] font-semibold text-ink truncate">{f.name}</h3>
                    {f.doubleOptIn && <Badge tone="success">Double opt-in</Badge>}
                  </div>
                  <p className="text-[12px] text-ink-muted mt-0.5">
                    {f.submissions.toLocaleString()} submission{f.submissions === 1 ? '' : 's'} ·{' '}
                    {f.listIds.length ? f.listIds.map((id) => listName.get(id) ?? 'deleted list').join(', ') : 'no list (All contacts only)'}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button className="w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken" aria-label={`Edit ${f.name}`} onClick={() => setEditing(f)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button className="w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-error hover:bg-error/5" aria-label={`Delete ${f.name}`} onClick={() => setDeleteTarget(f)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 flex-wrap">
                <code className="flex-1 min-w-0 truncate font-mono text-[12px] text-ink-muted bg-surface-sunken/50 border border-line rounded px-2 py-1.5">{formUrl(f.publicId)}</code>
                <CopyButton text={formUrl(f.publicId)} label="Copy link" className={`${secondaryBtn} h-8`} />
                <a href={formUrl(f.publicId)} target="_blank" rel="noopener noreferrer" className={`${secondaryBtn} h-8`}>
                  <ExternalLink className="w-3.5 h-3.5" /> Open
                </a>
                <button className={`${secondaryBtn} h-8`} onClick={() => setEmbedFor(f)}>
                  <Code2 className="w-3.5 h-3.5" /> Embed
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <FormEditor
          form={editing === 'new' ? null : editing}
          lists={lists}
          onClose={() => setEditing(null)}
          onSaved={(f, created) => {
            setEditing(null)
            toast.show(created ? 'Form created' : 'Form saved')
            load()
            if (created) setEmbedFor(f)
          }}
        />
      )}

      {embedFor && (
        <Modal title="Embed this form" subtitle={embedFor.name} onClose={() => setEmbedFor(null)} width="max-w-2xl" footer={<button className={primaryBtn} onClick={() => setEmbedFor(null)}>Done</button>}>
          <p className="text-[13px] text-ink-muted mb-2">Hosted page — share it anywhere:</p>
          <div className="flex gap-2 mb-5">
            <input readOnly className={`${inputClass} font-mono text-[12px]`} value={formUrl(embedFor.publicId)} aria-label="Hosted form link" onFocus={(e) => e.currentTarget.select()} />
            <CopyButton text={formUrl(embedFor.publicId)} />
          </div>
          <p className="text-[13px] text-ink-muted mb-2">HTML snippet — paste into your site and style it as you like:</p>
          <div className="relative">
            <pre className="bg-ink text-paper rounded-lg p-4 text-[12px] font-mono overflow-x-auto leading-relaxed">{formEmbedCode(embedFor)}</pre>
            <div className="absolute top-2 right-2">
              <CopyButton text={formEmbedCode(embedFor)} className="inline-flex items-center gap-1 h-7 px-2 rounded text-[11.5px] font-medium bg-paper/10 text-paper hover:bg-paper/20" />
            </div>
          </div>
          <p className="text-[11.5px] text-ink-subtle mt-2">The hidden <code className="font-mono">website</code> field is a spam trap — keep it in the snippet.</p>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="Delete form?"
          busy={busy}
          message={<>Delete “{deleteTarget.name}”? Its hosted page and any embedded copies stop accepting signups. Contacts it already collected are kept.</>}
          onConfirm={() => onDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}

function FormEditor({ form, lists, onClose, onSaved }: { form: SignupForm | null; lists: ContactList[]; onClose: () => void; onSaved: (f: SignupForm, created: boolean) => void }) {
  const [name, setName] = useState(form?.name ?? '')
  const [v, setV] = useState<Required<Omit<FormInput, 'name'>>>(() => ({
    listIds: form?.listIds ?? DEFAULTS.listIds,
    doubleOptIn: form?.doubleOptIn ?? DEFAULTS.doubleOptIn,
    collectName: form?.collectName ?? DEFAULTS.collectName,
    title: form?.title ?? DEFAULTS.title,
    description: form?.description ?? DEFAULTS.description,
    buttonText: form?.buttonText ?? DEFAULTS.buttonText,
    successMessage: form?.successMessage ?? DEFAULTS.successMessage,
    redirectUrl: form?.redirectUrl ?? DEFAULTS.redirectUrl,
  }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((x) => ({ ...x, [k]: val }))

  async function save() {
    setError(null)
    if (!name.trim()) return setError('Give the form a name.')
    const redirect = v.redirectUrl?.trim() || null
    if (redirect && !/^https?:\/\/\S+$/i.test(redirect)) return setError('Redirect URL must start with http:// or https://')
    const body = {
      ...v,
      name: name.trim(),
      title: v.title.trim() || DEFAULTS.title,
      description: v.description?.trim() || null,
      buttonText: v.buttonText.trim() || DEFAULTS.buttonText,
      successMessage: v.successMessage.trim() || DEFAULTS.successMessage,
      redirectUrl: redirect,
    }
    setBusy(true)
    try {
      const saved = form ? await updateForm(form._id, body) : await createForm(body)
      onSaved(saved, !form)
    } catch (err) {
      setError(errMsg(err, 'Could not save form'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={form ? 'Edit signup form' : 'New signup form'}
      onClose={onClose}
      width="max-w-4xl"
      footer={<>
        {error && <p className="text-[12.5px] text-error mr-auto">{error}</p>}
        <button className={ghostBtn} onClick={onClose}>Cancel</button>
        <button className={primaryBtn} disabled={busy} onClick={save}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}{form ? 'Save form' : 'Create form'}</button>
      </>}
    >
      <div className="grid md:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div>
            <label className={labelClass} htmlFor="f-name">Internal name</label>
            <input id="f-name" autoFocus maxLength={100} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Website footer" />
          </div>
          <div>
            <span className={labelClass}>Add subscribers to</span>
            <ListPicker lists={lists} value={v.listIds} onChange={(ids) => set('listIds', ids)} emptyHint="No lists yet — signups still appear under All contacts." />
          </div>
          <div className="flex items-start gap-3">
            <Toggle label="Double opt-in" checked={v.doubleOptIn} onChange={(b) => set('doubleOptIn', b)} />
            <div>
              <p className="text-[13px] font-medium text-ink">Double opt-in</p>
              <p className="text-[12px] text-ink-muted">New signups get a confirmation email and stay <em>pending</em> until they click it. Recommended: it keeps typos and bots off your list and protects deliverability.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Toggle label="Ask for first name" checked={v.collectName} onChange={(b) => set('collectName', b)} />
            <div>
              <p className="text-[13px] font-medium text-ink">Ask for first name</p>
              <p className="text-[12px] text-ink-muted">Optional field, used by <code className="font-mono">{'{{first_name}}'}</code>.</p>
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="f-title">Heading</label>
            <input id="f-title" maxLength={200} className={inputClass} value={v.title} onChange={(e) => set('title', e.target.value)} />
          </div>
          <div>
            <label className={labelClass} htmlFor="f-desc">Description <span className="text-ink-subtle font-normal">(optional)</span></label>
            <textarea id="f-desc" maxLength={1000} rows={2} className={`${inputClass} h-auto py-2`} value={v.description ?? ''} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass} htmlFor="f-btn">Button text</label>
              <input id="f-btn" maxLength={60} className={inputClass} value={v.buttonText} onChange={(e) => set('buttonText', e.target.value)} />
            </div>
            <div>
              <label className={labelClass} htmlFor="f-redirect">Redirect URL <span className="text-ink-subtle font-normal">(optional)</span></label>
              <input id="f-redirect" className={inputClass} value={v.redirectUrl ?? ''} onChange={(e) => set('redirectUrl', e.target.value)} placeholder="https://…" />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="f-success">Success message</label>
            <input id="f-success" maxLength={500} className={inputClass} value={v.successMessage} onChange={(e) => set('successMessage', e.target.value)} />
            <p className="text-[11.5px] text-ink-subtle mt-1">Shown after signup, unless a redirect URL is set.</p>
          </div>
        </div>

        {/* Live preview — rendered from our own state with React (escaped), not HTML. */}
        <div>
          <p className="text-[11px] font-semibold text-ink-subtle uppercase tracking-[0.14em] mb-2">Preview</p>
          <div className="rounded-lg border border-line bg-surface-sunken/40 p-6 md:sticky md:top-0">
            <div className="bg-white text-[#141414] rounded-lg shadow-sm p-6 max-w-sm mx-auto">
              <h3 className="font-serif text-[20px] font-semibold mb-1 break-words">{v.title || DEFAULTS.title}</h3>
              {v.description && <p className="text-[13px] text-[#6B6560] mb-4 whitespace-pre-line break-words">{v.description}</p>}
              <div className="space-y-2.5 mt-4">
                <div>
                  <span className="block text-[12px] font-medium mb-1">Email</span>
                  <div className="h-9 rounded-md border border-[#E5DED2] px-3 flex items-center text-[13px] text-[#8D8780]">you@example.com</div>
                </div>
                {v.collectName && (
                  <div>
                    <span className="block text-[12px] font-medium mb-1">First name</span>
                    <div className="h-9 rounded-md border border-[#E5DED2]" />
                  </div>
                )}
                <div className="h-10 rounded-md bg-accent text-white text-[13.5px] font-medium flex items-center justify-center break-all px-2">{v.buttonText || DEFAULTS.buttonText}</div>
              </div>
            </div>
            <p className="text-[11.5px] text-ink-muted text-center mt-4">
              After submitting: {v.redirectUrl?.trim() ? <>redirect to <span className="font-mono break-all">{v.redirectUrl.trim()}</span></> : <>“{v.successMessage || DEFAULTS.successMessage}”</>}
              {v.doubleOptIn && ' · confirmation email sent'}
            </p>
          </div>
        </div>
      </div>
    </Modal>
  )
}

export const Route = createFileRoute('/_auth/settings/forms')({
  component: FormsPage,
})
