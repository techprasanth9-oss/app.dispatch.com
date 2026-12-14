import { useCallback, useEffect, useState } from 'react'
import { Link, useRouter } from '@tanstack/react-router'
import { AlertTriangle, Copy, Loader2, StopCircle, Link2 } from 'lucide-react'
import {
  cancelCampaign,
  duplicateCampaign,
  listLinks,
  listRecipients,
  rate,
  RECIPIENT_FILTERS,
  type Campaign,
  type CampaignLink,
  type Recipient,
  type RecipientFilter,
} from '../../services/campaignService'
import type { ListMeta } from '../../services/audienceService'
import { formatDateTime } from '../../lib/datetime'
import CampaignStatusBadge from './CampaignStatusBadge'
import { Badge, ConfirmDialog, ErrorBanner, Loading, Pagination, errMsg, secondaryBtn, useToast } from '../common/ui'

const PAGE_SIZE = 50

const RECIPIENT_TONE: Record<string, 'neutral' | 'success' | 'error' | 'accent' | 'warning'> = {
  queued: 'neutral',
  sending: 'warning',
  sent: 'success',
  failed: 'error',
}

export default function CampaignReport({ campaign, onChange }: { campaign: Campaign; onChange: (c: Campaign) => void }) {
  const router = useRouter()
  const toast = useToast()
  const [links, setLinks] = useState<CampaignLink[]>([])
  const [linksError, setLinksError] = useState<string | null>(null)
  const [recipients, setRecipients] = useState<Recipient[]>([])
  const [meta, setMeta] = useState<ListMeta>({ total: 0, page: 1, limit: PAGE_SIZE, pages: 1 })
  const [filter, setFilter] = useState<RecipientFilter | ''>('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [confirmStop, setConfirmStop] = useState(false)
  const [busy, setBusy] = useState(false)

  const s = campaign.stats
  const sending = campaign.status === 'sending'

  const loadRecipients = useCallback(async () => {
    setError(null)
    try {
      const r = await listRecipients(campaign._id, { page, limit: PAGE_SIZE, status: filter || undefined })
      setRecipients(r.recipients)
      setMeta(r.meta)
    } catch (err) {
      setError(errMsg(err, 'Could not load recipients'))
    } finally {
      setLoading(false)
    }
  }, [campaign._id, page, filter])

  const loadLinks = useCallback(async () => {
    try {
      setLinks(await listLinks(campaign._id))
      setLinksError(null)
    } catch (err) {
      setLinksError(errMsg(err, 'Could not load links'))
    }
  }, [campaign._id])

  useEffect(() => {
    setLoading(true)
    loadRecipients()
  }, [loadRecipients])
  useEffect(() => {
    loadLinks()
  }, [loadLinks])

  // Parent polls the campaign itself; refresh the tables alongside while sending.
  useEffect(() => {
    if (!sending) return
    const t = setInterval(() => {
      loadRecipients()
      loadLinks()
    }, 5000)
    return () => clearInterval(t)
  }, [sending, loadRecipients, loadLinks])

  async function onStop() {
    setBusy(true)
    try {
      onChange(await cancelCampaign(campaign._id))
      setConfirmStop(false)
      toast.show('Campaign stopped')
    } catch (err) {
      toast.show(errMsg(err, 'Could not stop the campaign'), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function onDuplicate() {
    try {
      const copy = await duplicateCampaign(campaign._id)
      router.navigate({ to: '/campaigns/$campaignId', params: { campaignId: copy._id } })
    } catch (err) {
      toast.show(errMsg(err, 'Could not duplicate'), 'error')
    }
  }

  const progress = s.recipients ? Math.round(((s.sent + s.failed) / s.recipients) * 100) : 0
  const totalClicks = links.reduce((n, l) => n + l.clicks, 0)

  return (
    <div>
      {toast.node}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div className="min-w-0">
          <Link to="/campaigns" className="text-[12px] text-ink-muted hover:text-ink">← Campaigns</Link>
          <div className="flex items-center gap-3 mt-2">
            <h1 className="font-serif text-[30px] lg:text-[36px] font-semibold text-ink tracking-tight leading-tight truncate">{campaign.name}</h1>
            <CampaignStatusBadge status={campaign.status} />
          </div>
          <p className="text-[13px] text-ink-muted mt-1 truncate">
            {campaign.subject}
            {campaign.startedAt && ` · started ${formatDateTime(campaign.startedAt)}`}
            {campaign.completedAt && ` · finished ${formatDateTime(campaign.completedAt)}`}
          </p>
        </div>
        <div className="flex gap-2">
          {sending && (
            <button className={secondaryBtn} onClick={() => setConfirmStop(true)}>
              <StopCircle className="w-3.5 h-3.5" /> Stop sending
            </button>
          )}
          <button className={secondaryBtn} onClick={onDuplicate}><Copy className="w-3.5 h-3.5" /> Duplicate</button>
        </div>
      </div>

      {campaign.status === 'failed' && (
        <div className="mb-5 px-4 py-3 rounded-md bg-error/5 border border-error/25 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-error mt-0.5 flex-shrink-0" />
          <div className="text-[13px] text-error">
            <p className="font-medium">This campaign failed.</p>
            {campaign.error && <p className="mt-0.5">{campaign.error}</p>}
          </div>
        </div>
      )}
      {campaign.status === 'cancelled' && (
        <p className="mb-5 text-[13px] text-ink-muted">This campaign was stopped before every recipient was sent. Duplicate it to send again.</p>
      )}

      {sending && (
        <div className="mb-5 bg-surface border border-line rounded-lg p-4">
          <div className="flex items-center justify-between text-[12.5px] mb-2">
            <span className="flex items-center gap-1.5 text-ink"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending… {(s.sent + s.failed).toLocaleString()} of {s.recipients.toLocaleString()}</span>
            <span className="text-ink-muted">Updates every 5 seconds</span>
          </div>
          <div className="h-2 rounded-full bg-surface-sunken overflow-hidden" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-accent transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-8">
        <Stat label="Recipients" value={s.recipients.toLocaleString()} />
        <Stat label="Delivered" value={s.sent.toLocaleString()} sub={s.recipients ? rate(s.sent, s.recipients) : undefined} />
        <Stat label="Failed" value={s.failed.toLocaleString()} tone={s.failed ? 'error' : undefined} />
        <Stat label="Open rate" value={rate(s.uniqueOpens, s.sent)} sub={`${s.uniqueOpens.toLocaleString()} unique · ${s.opens.toLocaleString()} total`} />
        <Stat label="Click rate" value={rate(s.uniqueClicks, s.sent)} sub={`${s.uniqueClicks.toLocaleString()} unique · ${s.clicks.toLocaleString()} total`} />
        <Stat label="Unsubscribes" value={s.unsubscribes.toLocaleString()} sub={s.sent ? rate(s.unsubscribes, s.sent) : undefined} />
      </div>
      <p className="text-[11.5px] text-ink-subtle -mt-6 mb-8">Open rates are approximate — some mail apps block or pre-load tracking images.</p>

      {/* Links */}
      <section className="mb-8">
        <h2 className="text-[14px] font-semibold text-ink mb-3">Link clicks</h2>
        {linksError ? (
          <ErrorBanner message={linksError} onRetry={loadLinks} />
        ) : links.length === 0 ? (
          <p className="text-[13px] text-ink-muted">No tracked links in this campaign.</p>
        ) : (
          <div className="bg-surface border border-line rounded-lg overflow-hidden">
            <table className="w-full text-[13px]">
              <thead className="text-left text-[11.5px] uppercase tracking-wide text-ink-subtle border-b border-line">
                <tr>
                  <th className="px-4 py-2.5 font-medium">URL</th>
                  <th className="px-4 py-2.5 font-medium text-right w-28">Clicks</th>
                  <th className="px-4 py-2.5 font-medium w-40 hidden sm:table-cell">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {[...links].sort((a, b) => b.clicks - a.clicks).map((l) => (
                  <tr key={l.index}>
                    <td className="px-4 py-2.5 max-w-0 w-full">
                      <a href={l.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-ink hover:text-accent truncate">
                        <Link2 className="w-3.5 h-3.5 flex-shrink-0 text-ink-subtle" /> <span className="truncate">{l.href}</span>
                      </a>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{l.clicks.toLocaleString()}</td>
                    <td className="px-4 py-2.5 hidden sm:table-cell">
                      <div className="h-1.5 rounded-full bg-surface-sunken overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${totalClicks ? (l.clicks / totalClicks) * 100 : 0}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Recipients */}
      <section>
        <h2 className="text-[14px] font-semibold text-ink mb-3">Recipients</h2>
        <div className="flex items-center gap-1 flex-wrap mb-3" role="tablist">
          {(['', ...RECIPIENT_FILTERS] as const).map((f) => (
            <button
              key={f || 'all'}
              role="tab"
              aria-selected={filter === f}
              onClick={() => { setFilter(f); setPage(1) }}
              className={`h-8 px-3 rounded-md text-[12.5px] font-medium border transition-colors ${filter === f ? 'bg-ink text-paper border-ink' : 'bg-surface text-ink-muted border-line hover:text-ink'}`}
            >
              {f ? f.charAt(0).toUpperCase() + f.slice(1) : 'All'}
            </button>
          ))}
        </div>
        {error && <ErrorBanner message={error} onRetry={loadRecipients} />}
        {loading ? (
          <Loading label="Loading recipients…" />
        ) : recipients.length === 0 && !error ? (
          <p className="text-[13px] text-ink-muted py-6">{filter ? `No ${filter} recipients.` : 'No recipients yet.'}</p>
        ) : recipients.length > 0 ? (
          <>
            <div className="bg-surface border border-line rounded-lg overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead className="text-left text-[11.5px] uppercase tracking-wide text-ink-subtle border-b border-line">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Email</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium hidden md:table-cell">Sent</th>
                    <th className="px-3 py-2.5 font-medium text-right">Opens</th>
                    <th className="px-3 py-2.5 font-medium text-right">Clicks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {recipients.map((r) => (
                    <tr key={r._id}>
                      <td className="px-4 py-2.5 max-w-[280px]">
                        <span className="block truncate text-ink">{r.email}</span>
                        {r.error && <span className="block text-[11.5px] text-error truncate" title={r.error}>{r.error}</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="flex items-center gap-1 flex-wrap">
                          <Badge tone={RECIPIENT_TONE[r.status] ?? 'neutral'}>{r.status}</Badge>
                          {r.unsubscribedAt && <Badge tone="warning">unsubscribed</Badge>}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-ink-muted hidden md:table-cell whitespace-nowrap">{formatDateTime(r.sentAt)}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums" title={r.firstOpenedAt ? `First opened ${formatDateTime(r.firstOpenedAt)}` : undefined}>{r.openCount || '—'}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums" title={r.firstClickedAt ? `First clicked ${formatDateTime(r.firstClickedAt)}` : undefined}>{r.clickCount || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination page={meta.page} pages={meta.pages} total={meta.total} onChange={setPage} noun="recipients" />
          </>
        ) : null}
      </section>

      {confirmStop && (
        <ConfirmDialog
          title="Stop sending?"
          confirmLabel="Stop sending"
          busy={busy}
          message="Recipients who haven’t been sent yet won’t get this campaign. Emails already delivered can’t be recalled."
          onConfirm={onStop}
          onCancel={() => setConfirmStop(false)}
        />
      )}
    </div>
  )
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: 'error' }) {
  return (
    <div className="bg-surface border border-line rounded-lg p-4">
      <p className="text-[11px] uppercase tracking-[0.12em] text-ink-subtle mb-1">{label}</p>
      <p className={`font-serif text-[26px] font-semibold leading-none tabular-nums ${tone === 'error' ? 'text-error' : 'text-ink'}`}>{value}</p>
      {sub && <p className="text-[11.5px] text-ink-muted mt-1.5 truncate">{sub}</p>}
    </div>
  )
}
