import { useCallback, useEffect, useState } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { Plus, Send, MoreVertical, Copy, Trash2, RefreshCw, Loader2 } from 'lucide-react'
import AppHeader from '../ui/AppHeader'
import { useAuth } from '../../store/authContext'
import {
  listCampaigns,
  createCampaign,
  duplicateCampaign,
  deleteCampaign,
  rate,
  CAMPAIGN_STATUSES,
  type Campaign,
  type CampaignStatus,
} from '../../services/campaignService'
import type { ListMeta } from '../../services/audienceService'
import { formatDateTime } from '../../lib/datetime'
import CampaignStatusBadge from './CampaignStatusBadge'
import { ConfirmDialog, EmptyState, ErrorBanner, Loading, Modal, Pagination, errMsg, ghostBtn, inputClass, labelClass, primaryBtn, secondaryBtn, useToast } from '../common/ui'

const PAGE_SIZE = 25

function whenLabel(c: Campaign): string {
  switch (c.status) {
    case 'sent':
      return `Sent ${formatDateTime(c.completedAt ?? c.startedAt)}`
    case 'sending':
      return `Started ${formatDateTime(c.startedAt)}`
    case 'scheduled':
      return `Scheduled for ${formatDateTime(c.scheduledAt)}`
    case 'cancelled':
    case 'failed':
      return formatDateTime(c.completedAt ?? c.startedAt ?? c.createdAt)
    default:
      return `Created ${formatDateTime(c.createdAt)}`
  }
}

export default function CampaignsPage() {
  const router = useRouter()
  const { workspace } = useAuth()
  const toast = useToast()
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [meta, setMeta] = useState<ListMeta>({ total: 0, page: 1, limit: PAGE_SIZE, pages: 1 })
  const [status, setStatus] = useState<CampaignStatus | ''>('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [menu, setMenu] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Campaign | null>(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await listCampaigns({ page, limit: PAGE_SIZE, status: status || undefined })
      setCampaigns(r.campaigns)
      setMeta(r.meta)
    } catch (err) {
      setError(errMsg(err, 'Could not load campaigns'))
    } finally {
      setLoading(false)
    }
  }, [page, status])

  useEffect(() => {
    if (workspace) load()
  }, [workspace?._id, load])

  // Keep in-flight campaigns fresh while the list is open.
  useEffect(() => {
    if (!campaigns.some((c) => c.status === 'sending')) return
    const t = setInterval(load, 5000)
    return () => clearInterval(t)
  }, [campaigns, load])

  async function onDuplicate(c: Campaign) {
    setMenu(null)
    try {
      const copy = await duplicateCampaign(c._id)
      toast.show(`Duplicated as “${copy.name}”`)
      router.navigate({ to: '/campaigns/$campaignId', params: { campaignId: copy._id } })
    } catch (err) {
      toast.show(errMsg(err, 'Could not duplicate'), 'error')
    }
  }

  async function onDelete(c: Campaign) {
    setBusy(true)
    try {
      await deleteCampaign(c._id)
      toast.show('Campaign deleted')
      setDeleteTarget(null)
      load()
    } catch (err) {
      toast.show(errMsg(err, 'Could not delete'), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-paper">
      <AppHeader />
      {toast.node}
      <main className="w-full px-6 lg:px-10 py-10 lg:py-14 max-w-[1200px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8">
          <div>
            <p className="text-[11.5px] text-ink-muted uppercase tracking-[0.16em] mb-3">Campaigns</p>
            <h1 className="font-serif text-[34px] lg:text-[42px] font-semibold text-ink tracking-tight leading-[1.05] mb-2.5">Your campaigns</h1>
            <p className="text-[14.5px] text-ink-muted leading-relaxed max-w-[460px]">Send a template to one or more lists, then follow opens, clicks and unsubscribes.</p>
          </div>
          <button onClick={() => setCreating(true)} className="inline-flex items-center gap-2 h-11 px-5 rounded-md bg-accent hover:bg-accent-hover text-white font-medium text-[14px] transition-colors self-start lg:self-auto">
            <Plus className="w-4 h-4" strokeWidth={2.25} /> New campaign
          </button>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap mb-5">
          {(['', ...CAMPAIGN_STATUSES] as const).map((s) => (
            <button
              key={s || 'all'}
              onClick={() => { setStatus(s); setPage(1) }}
              className={[
                'h-9 px-3.5 rounded-md text-[13px] font-medium border transition-colors',
                status === s ? 'bg-ink text-paper border-ink' : 'bg-surface text-ink-muted border-line hover:text-ink hover:border-line-strong',
              ].join(' ')}
            >
              {s ? s.charAt(0).toUpperCase() + s.slice(1) : 'All'}
            </button>
          ))}
          <button onClick={load} className={`${secondaryBtn} w-9 px-0 ml-auto`} aria-label="Refresh" title="Refresh">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} strokeWidth={1.75} />
          </button>
        </div>

        {error && <ErrorBanner message={error} onRetry={load} />}

        {loading && campaigns.length === 0 ? (
          <Loading label="Loading campaigns…" />
        ) : !error && campaigns.length === 0 ? (
          status ? (
            <EmptyState icon={Send} title={`No ${status} campaigns`} />
          ) : (
            <EmptyState
              icon={Send}
              title="No campaigns yet"
              actions={<>
                <button className={primaryBtn} onClick={() => setCreating(true)}><Plus className="w-3.5 h-3.5" /> New campaign</button>
                <Link to="/contacts" className={secondaryBtn}>Set up contacts</Link>
              </>}
            >
              A campaign sends one of your templates to the subscribed contacts in the lists you choose.
            </EmptyState>
          )
        ) : campaigns.length > 0 ? (
          <>
            <div className="bg-surface border border-line rounded-lg overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="text-left text-[11.5px] uppercase tracking-wide text-ink-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Campaign</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium text-right">Recipients</th>
                    <th className="px-3 py-2.5 font-medium text-right">Opens</th>
                    <th className="px-3 py-2.5 font-medium text-right">Clicks</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {campaigns.map((c) => {
                    const hasStats = c.stats.sent > 0
                    return (
                      <tr key={c._id} className="hover:bg-surface-sunken/30">
                        <td className="px-4 py-3 max-w-[380px]">
                          <Link to="/campaigns/$campaignId" params={{ campaignId: c._id }} className="font-medium text-ink hover:text-accent block truncate">
                            {c.name}
                          </Link>
                          <p className="text-[12px] text-ink-muted truncate">{c.subject || <span className="italic">No subject</span>} · {whenLabel(c)}</p>
                        </td>
                        <td className="px-3 py-3"><CampaignStatusBadge status={c.status} /></td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">{c.stats.recipients ? c.stats.recipients.toLocaleString() : '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">{hasStats ? rate(c.stats.uniqueOpens, c.stats.sent) : '—'}</td>
                        <td className="px-3 py-3 text-right tabular-nums text-ink">{hasStats ? rate(c.stats.uniqueClicks, c.stats.sent) : '—'}</td>
                        <td className="px-2 py-3 relative">
                          <button className="w-8 h-8 rounded-md flex items-center justify-center text-ink-muted hover:text-ink hover:bg-surface-sunken" aria-label={`Actions for ${c.name}`} onClick={() => setMenu(menu === c._id ? null : c._id)}>
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {menu === c._id && (
                            <>
                              <div className="fixed inset-0 z-10" onClick={() => setMenu(null)} />
                              <div className="absolute right-2 top-11 z-20 w-40 bg-surface border border-line rounded-md shadow-lg py-1 text-[13px]">
                                <button className="w-full flex items-center gap-2 px-3 py-1.5 text-ink hover:bg-surface-sunken/60" onClick={() => onDuplicate(c)}>
                                  <Copy className="w-3.5 h-3.5" /> Duplicate
                                </button>
                                <button
                                  className="w-full flex items-center gap-2 px-3 py-1.5 text-error hover:bg-error/5 disabled:opacity-50 disabled:cursor-not-allowed"
                                  disabled={c.status === 'sending'}
                                  title={c.status === 'sending' ? 'Cancel the campaign before deleting it' : undefined}
                                  onClick={() => { setMenu(null); setDeleteTarget(c) }}
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              </div>
                            </>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} pages={meta.pages} total={meta.total} onChange={setPage} noun={meta.total === 1 ? 'campaign' : 'campaigns'} />
          </>
        ) : null}
      </main>

      {creating && <NewCampaignDialog onClose={() => setCreating(false)} onCreated={(c) => router.navigate({ to: '/campaigns/$campaignId', params: { campaignId: c._id } })} />}
      {deleteTarget && (
        <ConfirmDialog
          title="Delete campaign?"
          busy={busy}
          message={<>Delete “{deleteTarget.name}”{deleteTarget.status === 'sent' ? ' and its report' : ''}? This can’t be undone.</>}
          onConfirm={() => onDelete(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
    </div>
  )
}

function NewCampaignDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (c: Campaign) => void }) {
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function create() {
    if (!name.trim()) return setError('Give the campaign a name.')
    setBusy(true)
    setError(null)
    try {
      onCreated(await createCampaign({ name: name.trim() }))
    } catch (err) {
      setError(errMsg(err, 'Could not create campaign'))
      setBusy(false)
    }
  }
  return (
    <Modal
      title="New campaign"
      subtitle="Only you and your team see this name."
      onClose={onClose}
      width="max-w-md"
      footer={<>
        <button className={ghostBtn} onClick={onClose}>Cancel</button>
        <button className={primaryBtn} disabled={busy} onClick={create}>{busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}Create</button>
      </>}
    >
      <form onSubmit={(e) => { e.preventDefault(); create() }}>
        <label className={labelClass} htmlFor="camp-name">Campaign name</label>
        <input id="camp-name" autoFocus maxLength={200} className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. December newsletter" />
        {error && <p className="text-[12.5px] text-error mt-2">{error}</p>}
      </form>
    </Modal>
  )
}
