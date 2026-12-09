import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'

import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Partners } from './collections/Partners'
import { Stories } from './collections/Stories'
import { Users } from './collections/Users'
import { SiteSettings } from './globals/SiteSettings'
import { migrations } from './migrations'

const dirname = path.dirname(fileURLToPath(import.meta.url))

export default buildConfig({
  // No serverURL on purpose: media URLs stay relative (/api/media/file/...), so the
  // same image works behind Plesk on any domain without rebuilding.
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: ' | Bridge2Ukraine CMS' },
    livePreview: {
      breakpoints: [
        { label: 'Mobile', name: 'mobile', width: 375, height: 667 },
        { label: 'Tablet', name: 'tablet', width: 768, height: 1024 },
        { label: 'Desktop', name: 'desktop', width: 1440, height: 900 },
      ],
    },
  },
  collections: [Pages, Stories, Partners, Media, Users],
  globals: [SiteSettings],
  editor: lexicalEditor(),
  // The site reads content through the Local API and the admin uses REST.
  // Payload's docs advise disabling GraphQL when it isn't needed.
  graphQL: { disable: true },
  // Origins allowed to use the admin session cookie (CSRF protection). Comma-separated,
  // e.g. "https://poc.example.org". Unset (tests) means Payload accepts any origin.
  // Browsers send the Origin header without a trailing slash, so strip one here:
  // "https://poc.example.org/" would otherwise never match and admin saves would fail.
  csrf: (process.env.PUBLIC_URL ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  // Payload refuses to start with an empty secret, so a missing PAYLOAD_SECRET fails loudly.
  secret: process.env.PAYLOAD_SECRET ?? '',
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL ?? '' },
    // Local `next dev` syncs the schema straight from this config (a throwaway sandbox).
    // Everywhere else (tests, CI, production) the schema only changes through migrations.
    push: process.env.NODE_ENV === 'development',
    migrationDir: path.resolve(dirname, 'migrations'),
    // Applied automatically when the production server initialises Payload.
    prodMigrations: migrations,
  }),
})
