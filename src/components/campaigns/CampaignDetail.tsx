import { useCallback, useEffect, useState } from 'react'
import { Link } from '@tanstack/react-router'
import AppHeader from '../ui/AppHeader'
import { useAuth } from '../../store/authContext'
import { getCampaign, isEditable, type Campaign } from '../../services/campaignService'
import CampaignEditor from './CampaignEditor'
import CampaignReport from './CampaignReport'
import { ErrorBanner, Loading, errMsg } from '../common/ui'

/**
 * /campaigns/:id — shows the checklist editor while the campaign is a draft
 * or scheduled, and the report once it is sending / sent / cancelled / failed.
 * Polls every 5s while sending, or while a scheduled send is due.
 */
export default function CampaignDetail({ campaignId }: { campaignId: string }) {
  const { workspace } = useAuth()
  const [campaign, setCampaign] = useState<Campaign | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      setCampaign(await getCampaign(campaignId))
    } catch (err) {
      setError(errMsg(err, 'Could not load campaign'))
    }
  }, [campaignId])

  useEffect(() => {
    if (workspace) {
      setCampaign(null)
      load()
    }
  }, [workspace?._id, load])

  const shouldPoll =
    !!campaign &&
    (campaign.status === 'sending' ||
      (campaign.status === 'scheduled' && !!campaign.scheduledAt && new Date(campaign.scheduledAt).getTime() <= Date.now() + 60_000))

  useEffect(() => {
    if (!shouldPoll) return
    const t = setInterval(async () => {
      try {
        const fresh = await getCampaign(campaignId)
        // Only swap in server state when it actually moved, so the editor's
        // local form isn't disturbed by a no-op poll.
        setCampaign((prev) =>
          prev && prev.status === fresh.status && prev.stats.sent === fresh.stats.sent && prev.stats.failed === fresh.stats.failed && prev.stats.uniqueOpens === fresh.stats.uniqueOpens && prev.stats.uniqueClicks === fresh.stats.uniqueClicks
            ? prev
            : fresh,
        )
      } catch {
        /* keep last known state; next tick retries */
      }
    }, 5000)
    return () => clearInterval(t)
  }, [shouldPoll, campaignId])

  return (
    <div className="min-h-screen bg-paper">
      <AppHeader />
      <main className="w-full px-6 lg:px-10 py-8 lg:py-12 max-w-[1100px] mx-auto">
        {error ? (
          <>
            <Link to="/campaigns" className="text-[12px] text-ink-muted hover:text-ink">← Campaigns</Link>
            <div className="mt-4"><ErrorBanner message={error} onRetry={load} /></div>
          </>
        ) : !campaign ? (
          <Loading label="Loading campaign…" />
        ) : isEditable(campaign.status) ? (
          <CampaignEditor key={campaign._id} campaign={campaign} onChange={setCampaign} />
        ) : (
          <CampaignReport campaign={campaign} onChange={setCampaign} />
        )}
      </main>
    </div>
  )
}
