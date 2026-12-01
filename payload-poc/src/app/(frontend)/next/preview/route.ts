import { draftMode } from 'next/headers'
import { redirect } from 'next/navigation'
import type { NextRequest } from 'next/server'
import { getSafeRedirect } from 'payload/shared'
import { getPayloadClient } from '@/lib/queries'

/** Turns on Next.js draft mode for a logged-in editor, then shows the requested page. */
export async function GET(req: NextRequest) {
  const payload = await getPayloadClient()
  const { user } = await payload.auth({ headers: req.headers })
  if (!user) return new Response('Log in to /admin to preview drafts.', { status: 403 })

  // Payload's helper rejects open-redirect tricks such as //host, /\\host and /%2F…
  const path = getSafeRedirect({ redirectTo: req.nextUrl.searchParams.get('path') ?? '/', fallbackTo: '' })
  if (!path) return new Response('Invalid path', { status: 400 })

  ;(await draftMode()).enable()
  redirect(path)
}
