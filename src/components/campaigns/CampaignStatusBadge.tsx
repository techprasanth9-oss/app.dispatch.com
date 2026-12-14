import { Loader2 } from 'lucide-react'
import type { CampaignStatus } from '../../services/campaignService'
import { Badge } from '../common/ui'

const TONE: Record<CampaignStatus, 'neutral' | 'accent' | 'warning' | 'success' | 'error'> = {
  draft: 'neutral',
  scheduled: 'warning',
  sending: 'accent',
  sent: 'success',
  cancelled: 'neutral',
  failed: 'error',
}

export default function CampaignStatusBadge({ status }: { status: CampaignStatus }) {
  return (
    <Badge tone={TONE[status]}>
      {status === 'sending' && <Loader2 className="w-2.5 h-2.5 animate-spin" />}
      {status}
    </Badge>
  )
}
