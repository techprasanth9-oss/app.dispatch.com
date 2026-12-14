import { createFileRoute } from '@tanstack/react-router'
import CampaignsPage from '@/components/campaigns/CampaignsPage'

export const Route = createFileRoute('/_auth/campaigns/')({ component: CampaignsPage })
