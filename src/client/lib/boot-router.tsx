/** Staged client boot: Zod JITless config, QueryClient, TanStack Router, and provider wrapper. */
import './zod-config'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { createAppRouter } from '../router'
import { createQueryClient } from './query-client'

export { receiveLaunchFiles } from './launch-files'

/** Application query cache and router pair constructed during staged boot. */
export interface BootSession {
  queryClient: ReturnType<typeof createQueryClient>
  router: ReturnType<typeof createAppRouter>
}

/** Creates the query client and application router in their own boot stage. */
export function createBootSession(): BootSession {
  const queryClient = createQueryClient()
  const router = createAppRouter(queryClient)
  return { queryClient, router }
}

/** Wraps the router inside the query client provider for React DOM mounting. */
export function createAppElement({ queryClient, router }: BootSession): ReactNode {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
}
