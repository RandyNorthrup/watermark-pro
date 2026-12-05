import { createFileRoute } from '@tanstack/react-router'

import { AuditPage } from '../../components/audit-page'

export const Route = createFileRoute('/app/audit')({
  component: AuditPage,
})
