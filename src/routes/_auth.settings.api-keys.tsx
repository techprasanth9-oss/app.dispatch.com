import { useCallback, useEffect, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { KeyRound, Plus, Trash2, Loader2, AlertTriangle, ShieldAlert } from 'lucide-react'
import { useAuth } from '../store/authContext'
import { BASE_URL } from '../services/api'
import { listApiKeys, createApiKey, deleteApiKey, listLists, type ApiKey, type ContactList, type CreatedApiKey } from '../services/audienceService'
import { formatDate, formatDateTime } from '../lib/datetime'
import { ConfirmDialog, CopyButton, EmptyState, ErrorBanner, Loading, Modal, errMsg, ghostBtn, inputClass, labelClass, primaryBtn, useToast } from '../components/common/ui'

/**
 * /settings/api-keys — workspace API keys for the public Contacts API
 * (signup integrations, CRMs, Zapier…). Admin / owner only; the server
 * enforces it and we show its message on 403.
 */

function ApiKeysPage() {
  const { workspace } = useAuth()
  const toast = useToast()
  const canManage = workspace?.role === 'owner' || workspace?.role === 'admin'
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [created, setCreated] = useState<CreatedApiKey | null>(null)
  const [revokeTarget, setRevokeTarget] = useState<ApiKey | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setKeys(await listApiKeys())
    } catch (err) {
      setError(errMsg(err, 'Could not load API keys'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (workspace) load()
  }, [workspace?._id, load])

  async function onRevoke(k: ApiKey) {
    setBusy(true)
    try {
      await deleteApiKey(k._id)
      toast.show(`Revoked “${k.name}”`)
      setRevokeTarget(null)
      load()
    } catch (err) {
      toast.show(errMsg(err, 'Could not revoke key'), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (!workspace) return <div className="text-ink-muted text-[13px]">No active workspace.</div>

  const curl = `curl -X POST ${BASE_URL}/contacts \\
  -H "Authorization: Bearer <your_api_key>" \\
  -H "Content-Type: application/json" \\
  -d '{"email":"jane@example.com","firstName":"Jane","fields":{"plan":"pro"},"lists":["<listId>"]}'`

  return (
    <div>
      {toast.node}
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold text-ink-subtle uppercase tracking-[0.14em] mb-2">{workspace.name}</p>
          <h1 className="font-serif text-[32px] font-semibold text-ink tracking-tight leading-tight mb-1.5">API keys</h1>
          <p className="text-[14px] text-ink-muted leading-relaxed">Add, update and unsubscribe contacts from your own app, CRM or automation tool.</p>
        </div>
        <button className={`${primaryBtn} flex-shrink-0`} disabled={!canManage} title={canManage ? undefined : 'Only admins and owners can create API keys'} onClick={() => setCreateOpen(true)}>
          <Plus className="w-3.5 h-3.5" strokeWidth={2.25} /> New key
        </button>
      </header>

      {!canManage && (
        <div className="mb-6 flex items-start gap-3 px-4 py-3 rounded-lg border border-line bg-surface-sunken/40">
          <ShieldAlert className="w-4 h-4 text-ink-muted flex-shrink-0 mt-0.5" />
          <p className="text-[12.5px] text-ink-muted">Only workspace admins and owners can view and manage API keys.</p>
        </div>
      )}

      <section className="mb-10">
        {error && <ErrorBanner message={error} onRetry={load} />}
        {loading ? (
          <Loading label="Loading keys…" />
        ) : error ? null : keys.length === 0 ? (
          <EmptyState icon={KeyRound} title="No API keys">Create a key to start sending contacts to this workspace.</EmptyState>
        ) : (
          <div className="bg-surface border border-line rounded-lg divide-y divide-line">
            {keys.map((k) => (
              <div key={k._id} className="flex items-center gap-3 px-4 py-3">
                <div className="w-9 h-9 rounded-md bg-surface-sunken border border-line flex items-center justify-center flex-shrink-0">
                  <KeyRound className="w-4 h-4 text-ink-muted" strokeWidth={1.75} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13.5px] font-medium text-ink truncate">{k.name}</p>
                  <p className="text-[12px] text-ink-muted">
                    <span className="font-mono">{k.prefix}…</span> · created {formatDate(k.createdAt)} · {k.lastUsedAt ? `last used ${formatDateTime(k.lastUsedAt)}` : 'never used'}
                  </p>
                </div>
                <button className="h-8 px-2.5 rounded-md text-[12px] font-medium text-ink-muted hover:text-error hover:bg-error/5 inline-flex items-center gap-1.5 disabled:opacity-40" disabled={!canManage} onClick={() => setRevokeTarget(k)}>
                  <Trash2 className="w-3.5 h-3.5" /> Revoke
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="font-serif text-[20px] font-semibold text-ink mb-1">Contacts API</h2>
        <p className="text-[13px] text-ink-muted mb-4">Authenticate every request with <code className="font-mono text-[12px]">Authorization: Bearer &lt;key&gt;</code>. Keys belong to this workspace.</p>
        <div className="bg-surface border border-line rounded-lg divide-y divide-line mb-4 text-[13px]">
          {[
            ['POST', '/contacts', 'Create or update a contact by email. Body: { email, firstName?, lastName?, fields?, lists?: [listId] }. Lists are added, never removed.'],
            ['GET', '/contacts/:email', 'Fetch a contact.'],
            ['POST', '/contacts/:email/unsubscribe', 'Unsubscribe a contact.'],
            ['DELETE', '/contacts/:email', 'Delete a contact.'],
          ].map(([m, p, d]) => (
            <div key={m + p} className="px-4 py-3">
              <p className="font-mono text-[12.5px]">
                <span className="inline-block w-14 font-semibold text-accent">{m}</span>
                <span className="text-ink break-all">{BASE_URL}{p}</span>
              </p>
              <p className="text-[12px] text-ink-muted mt-1 sm:pl-14">{d}</p>
            </div>
          ))}
        </div>
        <div className="relative">
          <pre className="bg-ink text-paper rounded-lg p-4 text-[12px] font-mono overflow-x-auto leading-relaxed">{curl}</pre>
          <div className="absolute top-2 right-2">
            <CopyButton text={curl} className="inline-flex items-center gap-1 h-7 px-2 rounded text-[11.5px] font-medium bg-paper/10 text-paper hover:bg-paper/20" />
          </div>
        </div>
        <ListIds />
      </section>

      {createOpen && (
        <CreateKeyDialog
          onClose={() => setCreateOpen(false)}
          onCreated={(k) => {
            setCreateOpen(false)
            setCreated(k)
            load()
          }}
        />
      )}

      {created && (
        <Modal
          title="Your new API key"
          onClose={() => setCreated(null)}
          footer={<button className={primaryBtn} onClick={() => setCreated(null)}>I’ve saved it</button>}
        >
          <div className="flex items-start gap-2 px-3 py-2.5 mb-4 rounded-md bg-warning/10 border border-warning/30">
            <AlertTriangle className="w-4 h-4 text-warning flex-shrink-0 mt-0.5" />
            <p className="text-[12.5px] text-ink">Copy this key now and store it somewhere safe. <strong>You won’t be able to see it again.</strong></p>
          </div>
          <label className={labelClass}>{created.name}</label>
          <div className="flex gap-2">
            <input readOnly className={`${inputClass} font-mono text-[12.5px]`} value={created.key} onFocus={(e) => e.currentTarget.select()} aria-label="API key" />
            <CopyButton text={created.key} />
          </div>
        </Modal>
      )}

      {revokeTarget && (
        <ConfirmDialog
          title="Revoke API key?"
          confirmLabel="Revoke"
          busy={busy}
          message={<>Anything using “{revokeTarget.name}” (<span className="font-mono">{revokeTarget.prefix}…</span>) will stop working immediately.</>}
          onConfirm={() => onRevoke(revokeTarget)}
          onCancel={() => setRevokeTarget(null)}
        />
      )}
    </div>
  )
}

/** List IDs to use in the `lists` array of the Contacts API. */
function ListIds() {
  const [lists, setLists] = useState<ContactList[] | null>(null)
  useEffect(() => {
    listLists().then(setLists).catch(() => setLists([]))
  }, [])
  if (!lists?.length) return null
  return (
    <div className="mt-6">
      <h3 className="text-[13px] font-semibold text-ink mb-2">List IDs</h3>
      <div className="bg-surface border border-line rounded-lg divide-y divide-line">
        {lists.map((l) => (
          <div key={l._id} className="flex items-center gap-3 px-4 py-2">
            <span className="flex-1 text-[13px] text-ink truncate">{l.name}</span>
            <code className="font-mono text-[12px] text-ink-muted">{l._id}</code>
            <CopyButton text={l._id} className="inline-flex items-center gap-1 h-7 px-2 rounded text-[11.5px] font-medium text-ink-muted hover:text-ink hover:bg-surface-sunken" />
          </div>
        ))}
      </div>
    </div>
  )
}

function CreateKeyDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (k: CreatedApiKey) => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function create() {
    if (!name.trim()) return setError('Name the key after where it’s used, e.g. “Website signup”.')
    setBusy(true)
    setError(null)
    try {
      onCreated(await createApiKey(name.trim()))
    } catch (err) {
      setError(errMsg(err, 'Could not create key'))
      setBusy(false)
    }
  }
  return (
    <Modal
      title="New API key"
      onClose={onClose}
      width="max-w-md"
      footer={<>
        <button className={ghostBtn} onClick={onClose}>Cancel</button>
        <button className={primaryBtn} disabled={busy} onClick={create}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Create key</button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); create() }}>
        <label className={labelClass} htmlFor="key-name">Name</label>
        <input id="key-name" autoFocus maxLength={100} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Website signup" />
        {error && <p className="text-[12.5px] text-error mt-2">{error}</p>}
      </form>
    </Modal>
  )
}

export const Route = createFileRoute('/_auth/settings/api-keys')({
  component: ApiKeysPage,
})
