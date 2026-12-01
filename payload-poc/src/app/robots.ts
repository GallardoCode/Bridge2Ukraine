import type { MetadataRoute } from 'next'
import { isIndexingDisabled } from '@/lib/indexing'

// Evaluate per request: NOINDEX is a runtime setting, not a build-time one.
export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  if (isIndexingDisabled()) return { rules: { userAgent: '*', disallow: '/' } }
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/next'] } }
}
