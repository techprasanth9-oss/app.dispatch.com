import { api, getWorkspaceId } from './api'
import type { ListMeta } from './audienceService'

// ── Types ─────────────────────────────────────────────────────────────────────

export const CAMPAIGN_STATUSES = ['draft', 'scheduled', 'sending', 'sent', 'cancelled', 'failed'] as const
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number]

export interface CampaignStats {
  recipients: number
  sent: number
  failed: number
  opens: number
  uniqueOpens: number
  clicks: number
  uniqueClicks: number
  unsubscribes: number
}

export interface Campaign {
  _id: string
  name: string
  templateId: string | null
  subject: string
  preheader: string | null
  fromName: string | null
  fromEmail: string | null
  replyTo: string | null
  listIds: string[]
  status: CampaignStatus
  scheduledAt: string | null
  startedAt: string | null
  completedAt: string | null
  error: string | null
  stats: CampaignStats
  createdAt: string
}

export type CampaignInput = Partial<
  Pick<Campaign, 'name' | 'templateId' | 'subject' | 'preheader' | 'fromName' | 'fromEmail' | 'replyTo' | 'listIds'>
>

export const RECIPIENT_FILTERS = ['queued', 'sending', 'sent', 'failed', 'opened', 'clicked', 'unsubscribed'] as const
export type RecipientFilter = (typeof RECIPIENT_FILTERS)[number]

export interface Recipient {
  _id: string
  email: string
  status: string
  error: string | null
  sentAt: string | null
  openCount: number
  firstOpenedAt: string | null
  clickCount: number
  firstClickedAt: string | null
  unsubscribedAt: string | null
}

export interface CampaignLink {
  index: number
  href: string
  clicks: number
}

interface Envelope<T> {
  success: boolean
  message?: string
  data: T
  meta?: ListMeta
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function wsPath(suffix: string): string {
  const wsId = getWorkspaceId()
  if (!wsId) throw new Error('No workspace selected')
  return `/workspaces/${wsId}/campaigns${suffix}`
}

function qs(params: Record<string, unknown>): string {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  }
  const s = p.toString()
  return s ? `?${s}` : ''
}

const emptyMeta = (n: number): ListMeta => ({ total: n, page: 1, limit: n, pages: 1 })

/** Ratio as a percentage string; guards divide-by-zero. */
export function rate(part: number, whole: number): string {
  if (!whole) return '—'
  const pct = (part / whole) * 100
  return `${pct >= 10 || pct === 0 ? pct.toFixed(0) : pct.toFixed(1)}%`
}

/** True while the campaign can still be edited (server rejects PATCH otherwise). */
export function isEditable(status: CampaignStatus): boolean {
  return status === 'draft' || status === 'scheduled'
}

// ── Endpoints ────────────────────────────────────────────────────────────────

export async function listCampaigns(params: {
  page?: number
  limit?: number
  status?: CampaignStatus
}): Promise<{ campaigns: Campaign[]; meta: ListMeta }> {
  const res = await api.get<Envelope<Campaign[]>>(wsPath(`${qs(params)}`))
  return { campaigns: res.data, meta: res.meta ?? emptyMeta(res.data.length) }
}

export async function createCampaign(input: CampaignInput & { name: string }): Promise<Campaign> {
  return (await api.post<Envelope<Campaign>>(wsPath(''), input)).data
}

export async function getCampaign(id: string): Promise<Campaign> {
  return (await api.get<Envelope<Campaign>>(wsPath(`/${id}`))).data
}

export async function updateCampaign(id: string, input: CampaignInput): Promise<Campaign> {
  return (await api.patch<Envelope<Campaign>>(wsPath(`/${id}`), input)).data
}

export async function deleteCampaign(id: string): Promise<void> {
  await api.delete(wsPath(`/${id}`))
}

export async function duplicateCampaign(id: string): Promise<Campaign> {
  return (await api.post<Envelope<Campaign>>(wsPath(`/${id}/duplicate`))).data
}

export async function audienceCount(listIds: string[]): Promise<number> {
  return (await api.post<Envelope<{ count: number }>>(wsPath('/audience-count'), { listIds })).data.count
}

export async function sendCampaign(id: string, sendAt: string | null = null): Promise<Campaign> {
  return (await api.post<Envelope<Campaign>>(wsPath(`/${id}/send`), { sendAt })).data
}

export async function cancelCampaign(id: string): Promise<Campaign> {
  return (await api.post<Envelope<Campaign>>(wsPath(`/${id}/cancel`))).data
}

export async function sendTest(id: string, to: string[]): Promise<number> {
  return (await api.post<Envelope<{ delivered: number }>>(wsPath(`/${id}/test`), { to })).data.delivered
}

export async function listRecipients(
  id: string,
  params: { page?: number; limit?: number; status?: RecipientFilter },
): Promise<{ recipients: Recipient[]; meta: ListMeta }> {
  const res = await api.get<Envelope<Recipient[]>>(wsPath(`/${id}/recipients${qs(params)}`))
  return { recipients: res.data, meta: res.meta ?? emptyMeta(res.data.length) }
}

export async function listLinks(id: string): Promise<CampaignLink[]> {
  return (await api.get<Envelope<CampaignLink[]>>(wsPath(`/${id}/links`))).data
}
