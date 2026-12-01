import { createFileRoute } from '@tanstack/react-router'
import EmailBuilder from '../components/email-builder/EmailBuilder'

export const Route = createFileRoute('/_auth/builder')({
  validateSearch: (search: Record<string, unknown>): { id?: string } =>
    typeof search.id === 'string' && search.id ? { id: search.id } : {},
  component: BuilderRoute,
})

function BuilderRoute() {
  const { id } = Route.useSearch()
  return <EmailBuilder templateId={id} />
}
