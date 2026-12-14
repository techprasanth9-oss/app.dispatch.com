import { createFileRoute } from '@tanstack/react-router'
import CampaignDetail from '@/components/campaigns/CampaignDetail'

export const Route = createFileRoute('/_auth/campaigns/$campaignId')({ component: CampaignRoute })

function CampaignRoute() {
  const { campaignId } = Route.useParams()
  return <CampaignDetail key={campaignId} campaignId={campaignId} />
}
