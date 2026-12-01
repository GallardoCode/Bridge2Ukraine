# Payload CMS best practices review

Scope: this report checks the prototype in `payload-poc/` (Payload 3.93.0, Next.js 16.4.6, Postgres, Lexical, local disk uploads) against Payload's own guidance. It uses primary sources only: the Payload docs, Payload's source and official templates at tag `v3.93.0`, the v4 migration guide on `main` (beta), and the Next.js docs. Written 2026-11-16.

**Status (2026-12-01):** H1, H2, M1, M2 and L1 are done (batch 1), along with a `NOINDEX` switch for the POC subdomain. The rest are still open.

How to read the citations:

- `[D:path]` is a Payload docs page. The text was read from `docs/<path>.mdx` at tag `v3.93.0`. The published page is `https://payloadcms.com/docs/<path>`.
- `[T:path]` is a file in the official website template, `templates/website/<path>` at tag `v3.93.0`.
- `[S:path]` is Payload source, `packages/payload/src/<path>` at tag `v3.93.0`.
- `[N:...]` is a Next.js docs page. Full URLs are in [Sources](#sources).

Each recommendation is labelled as one of:

- **Rule**: the docs say to do it, or the code enforces it.
- **Convention**: the official templates do it, but no doc requires it.
- **Judgement**: my own reasoning from the cited facts.

## Recommendations for this prototype

### High

**H1. Give each block its own folder with its config and component.** Convention, plus a documented option (`interfaceName`). Effort M.

- What: replace `src/blocks/config.ts` and `src/components/blocks/` (including the 10-component `simple.tsx`) with one folder per block. Each folder holds `config.ts` and `Component.tsx`. Set `interfaceName` on every block.
- Why: the website template keeps every block in `src/blocks/<Name>/config.ts` + `Component.tsx`, with a `Component.client.tsx` next to them when the block needs client code (`blocks/Code/`). `src/blocks/RenderBlocks.tsx` sits beside them [T:src/blocks]. The docs don't prescribe a folder layout. They only say you can keep block configs in separate files and type them with `Block` [D:fields/blocks, "TypeScript"]. So this is a template convention, not a rule. The practical benefit: one place to look per section, and adding a block touches one folder plus two lists.
- `interfaceName` "creates a top level, reusable TypeScript interface" [D:fields/blocks, block config table]. Every block in the template sets one, for example `interfaceName: 'CallToActionBlock'` [T:src/blocks/CallToAction/config.ts], and its component is typed with that type [T:src/blocks/CallToAction/Component.tsx]. The prototype's `BlockOf<'hero'>` helper gives the same type safety. Named types are still easier to read, and Payload 4 generates them anyway (see [Payload 4 notes](#payload-4-notes-beta)).
- Keep the prototype's `RenderBlocks` logic. Its exhaustive `switch` with a `never` check fails the build when a block has no renderer. The template's lookup map needs a `@ts-expect-error` and uses the array index as the key [T:src/blocks/RenderBlocks.tsx]. The "contained" grouping into one `<main class="section-container">` is needed for the original CSS. Only the file moves. (Judgement)
- Schema impact: folder moves and `interfaceName` change no block `slug` or field name. Table names come from the slug (or `dbName`) [D:fields/blocks]. So no migration should be needed. Confirm with `pnpm migrate:check`, then run `pnpm generate:types`, because CI checks that the generated types are committed.

Proposed tree:

```text
src/
  blocks/
    index.ts                      pageBlocks array (order = admin picker order)
    RenderBlocks.tsx              moved from components/blocks/, logic unchanged
    types.ts                      LayoutBlock (and BlockOf, if still wanted)
    Hero/          config.ts  Component.tsx
    Mission/       config.ts  Component.tsx
    FeatureCards/  config.ts  Component.tsx
    StoriesMosaic/ config.ts  Component.tsx  Component.client.tsx   (was StoriesMosaicClient.tsx)
    WorkGallery/   config.ts  Component.tsx
    Stats/         config.ts  Component.tsx
    PartnerLogos/  config.ts  Component.tsx   (slug stays 'partners'; folder renamed so it isn't confused with collections/Partners.ts)
    ActionCentre/  config.ts  Component.tsx
    ImageContent/  config.ts  Component.tsx
    ButtonRow/     config.ts  Component.tsx
    CentredIntro/  config.ts  Component.tsx
    ImageGallery/  config.ts  Component.tsx
  fields/
    link.ts                       link(), links(), buttonAppearances
    details.ts                    details() (label/value lines)
    eyebrow.ts                    the shared eyebrow field (now a const in blocks/config.ts)
  components/
    Button.tsx  Details.tsx  LivePreviewListener.tsx  RichText.tsx (new, see H3)
  SiteSettings/                   optional, see L5
```

Naming follows the template. `config.ts` exports the `Block` (for example `HeroBlock: Block`, `interfaceName: 'HeroBlock'`). `Component.tsx` imports the type under an alias (`import type { HeroBlock as HeroBlockProps } from '@/payload-types'`), as `CallToAction/Component.tsx` does. Files affected: `src/blocks/config.ts`, `src/components/blocks/*`, `src/collections/Pages.ts` (import), `src/app/(frontend)/[[...slug]]/page.tsx` (import), `tests/cms.test.tsx` (imports `@/components/blocks/RenderBlocks`), `src/payload-types.ts` (regenerated), README "Layout" section.

**H2. Validate the preview redirect with Payload's `getSafeRedirect`.** Convention (the template does it), plus Judgement on the risk. Effort S.

- What: in `src/app/(frontend)/next/preview/route.ts`, replace the hand-written `path` check with `getSafeRedirect({ redirectTo: path, fallbackTo: '' })` from `payload/shared`, as the template does [T:src/app/(frontend)/next/preview/route.ts].
- Why: the current check only rejects paths that don't start with `/` or that start with `//`. `getSafeRedirect` also rejects `/\…`, `/%2F…`, encoded control characters, `/javascript:` and `/http…`, and checks that the path resolves to the same origin [S:utilities/getSafeRedirect.ts]. Its own comments call `/\example.com` a "backslash-based escape attempt". The route only redirects after `payload.auth` finds a user, so the exposure is a crafted link sent to a logged-in editor. The fix is one line.
- Optional: the docs and the template also check a `PREVIEW_SECRET` query parameter before authenticating [D:admin/preview, "Step 2"]. The session check is the real gate, so the secret adds defence in depth only. (Judgement)

**H3. Limit Lexical features to what the site can render, and add one shared `RichText` component.** Rule (documented behaviour), plus Judgement. Effort S to M.

- What: `editor: lexicalEditor()` in `src/payload.config.ts` turns on every default feature. Give the four `richText` fields in the blocks (`WorkGallery.body`, `ActionCentre.cards.body/perks`, `ImageContent.intro/body`) an explicit feature list that matches the seed builders in `src/seed/lexical.ts`: paragraph, bold, italic, link, lists, and h3. Add `src/components/RichText.tsx` that wraps `RichText` from `@payloadcms/richtext-lexical/react`, with converters for links.
- Why: the defaults include headings of every level, alignment, indent, checklists, blockquote, upload, relationship and internal links [D:rich-text/official-features]. The original CSS styles only a few of these. Internal links need an `internalDocToHref` converter. Without it you get "found internal link, but internalDocToHref is not provided" [D:rich-text/converting-jsx, "Internal Links"]. The template configures features per field with `features: ({ rootFeatures }) => [...]` [T:src/blocks/CallToAction/config.ts] and has a slimmed root editor [T:src/fields/defaultLexical.ts]. It also has one `RichText` wrapper with `LinkJSXConverter({ internalDocToHref })` [T:src/components/RichText/index.tsx]. Removing features doesn't change the database: rich text is stored as JSON.

**H4. Add roles before a second editor gets an account.** Rule (security guidance), plus Judgement. Effort M.

- What: add a `roles` select field to `src/collections/Users.ts` (for example `admin`, `editor`). Add access helpers in `src/access/` so editors can edit and publish content but not manage users. Set `access.admin` and the CRUD access on `Users` explicitly. ARCHITECTURE.md already lists "one editor role" as a known gap.
- Why: by default every access function only checks that a user is logged in [D:production/deployment, "Double-check and thoroughly test all Access Control"]. So today any editor can create and delete users. The docs show role-based access with `user.roles` [D:access-control/collections] and say the admin UI hides what a role can't access [D:access-control/overview]. The template's `Users` sets `access.admin` and every operation explicitly [T:src/collections/Users/index.ts]. This needs a migration (new column).

### Medium

**M1. Turn off GraphQL.** Rule. Effort S.
The site never uses GraphQL. The docs say: "If you do not need GraphQL it is advised that you disable it altogether" with `graphQL: { disable: true }` [D:production/preventing-abuse]. Change `src/payload.config.ts`. Delete `src/app/(payload)/api/graphql/route.ts` and `graphql-playground/route.ts`, and the `graphql` dependency if nothing else needs it. Update README, which mentions the GraphQL API.

**M2. Set a CSRF allowlist from an environment variable.** Rule (documented option), plus a source check. Effort S.
With no `serverURL` and an empty `csrf`, Payload accepts cookie auth from any `Origin` [S:auth/extractJWT.ts]. The docs say to list the domains you trust in `csrf` [D:authentication/cookies, "CSRF Prevention"]. The `sameSite: 'Lax'` cookie already blocks most cross-site requests, so this is a second layer. You can keep URLs relative (the reason `serverURL` is unset) by setting `csrf: [process.env.PUBLIC_URL]` from the deploy `.env`. Files: `src/payload.config.ts`, `.env.example`, `deploy/.env.example`, DEPLOYMENT.md.

**M3. Generate image sizes with sharp, then serve `srcset`.** Rule (resizing needs `sharp`), Convention (`next/image`). Effort M.
Resizing, `imageSizes` and the focal point picker only work when `sharp` is passed to the Payload config. The focal point picker only shows when `imageSizes` or `resizeOptions` are set [D:upload/overview, "Image Sizes" and "Crop and Focal Point Selector"]. The template passes `sharp`, defines seven sizes, `adminThumbnail: 'thumbnail'` and `focalPoint: true` [T:src/collections/Media.ts], and renders with `next/image` [T:src/components/Media/ImageMedia/index.tsx]. It also adds `images.localPatterns: [{ pathname: '/api/media/file/**' }]` to the Next config [T:next.config.ts]. In Next 16, `priority` is deprecated in favour of `preload` [N:image]. The template still uses `priority`.
For this prototype: start with `sharp` + `imageSizes` + `adminThumbnail` in `src/collections/Media.ts` (smaller admin thumbnails help straight away). Then add `srcSet` to the plain `<img>` tags in the block components, which keeps the markup and the screenshot parity. Moving to `next/image` changes the markup and needs a fresh visual check. Payload 4 moves `imageSizes` into `@payloadcms/transformer-sharp`, so expect to rewrite this config on upgrade (see v4 notes). Needs a migration (`sizes` columns).

**M4. Use the SEO plugin for page metadata.** Convention, documented plugin. Effort M.
`Pages` has a single `metaDescription` textarea. The SEO plugin adds a `meta` group (title, description, image) with generators and a search-result preview [D:plugins/seo]. The template places the plugin's fields in an "SEO" tab [T:src/collections/Pages/index.ts] and builds Open Graph data from `meta.image`, using an `og` image size [T:src/utilities/generateMeta.ts]. Files: `src/payload.config.ts`, `src/collections/Pages.ts`, `generateMetadata` in `[[...slug]]/page.tsx`. This needs a migration and a data copy from `metaDescription`. Low value until the site has more pages or social sharing matters.

**M5. Add an email adapter before inviting editors.** Already in ARCHITECTURE.md "Where to go next". The adapter options are in [D:email/overview]. Effort S.

**M6. Add a Playwright smoke test for the admin and live preview.** Convention. Effort M.
The template ships `tests/int/*.int.spec.ts` (Vitest) and `tests/e2e/*.e2e.spec.ts` (Playwright, admin and frontend) [T:tests, T:playwright.config.ts, T:package.json `test:int`/`test:e2e`]. The prototype's integration tests cover far more than the template's single `fetches users` test. Nothing covers the browser parts, though: login, the live preview iframe, and the `/next/preview` cookie flow.

### Low

- **L1. Add `pagination: false` to `getPage`.** Rule (documented tip). Effort S. The docs recommend `limit: 1` "in combination with `pagination: false`" for queries on unique fields [D:queries/overview, "Performance"]. File: `src/lib/queries.ts`. The template does this [T:src/app/(frontend)/[slug]/page.tsx].
- **L2. Use `defaultPopulate` to trim populated documents.** Rule (documented option). Effort S. `getPage` uses `depth: 2`, which returns every field of each story, partner and media document. `defaultPopulate` limits which fields come back when a document is populated [D:queries/select]. If you select `url` on an upload collection you must also select `filename`, or `url` comes back null (same page). Small gain at this size. Files: `src/collections/{Partners,Media}.ts`. Typing the config as `CollectionConfig<'partners'>` makes `defaultPopulate` type-safe (same page; the template does it on `Pages`).
- **L3. Add thumbnails for the block picker.** Documented option. Effort S. Blocks accept `imageURL` and `imageAltText` for the "Add block" drawer [D:fields/blocks]. With 12 blocks this helps editors.
- **L4. Keep the hand-written slug validation.** Judgement. Payload ships `slugField()` (auto-generate from title, lock and unlock) and the template uses it [D:fields/text; T:src/collections/Pages/index.ts]. The docs mark it "experimental and may change, or even be removed". The prototype's slug rules (`home` means `/`, a strict regex) are tested and simple. Revisit on Payload 4.
- **L5. Put the global and its component in one folder.** Convention. Effort S. The template keeps `Header/` and `Footer/` with `config.ts`, `Component.tsx` and `hooks/` [T:src/Header]. The same pattern would put `globals/SiteSettings.ts` and `components/SiteFooter.tsx` together.
- **L6. Move to on-demand revalidation only if traffic needs it.** See the `force-dynamic` notes under deviations below. Effort L.
- **Not needed: `blockReferences`.** It avoids repeating a block config that is used in several fields [D:fields/blocks, "Block References"; D:performance/overview]. The prototype has one blocks field, so it gains nothing, and Payload 4 removes the option.

### What the prototype already does in line with the guidance

- **Postgres workflow.** The prototype uses `push` in development only, committed migrations everywhere else, and a CI drift check. This is the documented Postgres workflow, including "do not mix push and migrations" [D:database/migrations, "Postgres"; D:database/postgres].
- **`prodMigrations`.** Running migrations at start-up through `prodMigrations` is the documented choice for long-running containers [D:database/migrations, "Running migrations in production"]. The CI-run alternative (`"ci": "payload migrate && pnpm build"`) is aimed at platforms where the build can reach the database [same page; T-postgres `package.json`]. `instrumentation.ts` initialising Payload at boot is the prototype's own addition. It is consistent with "Payload will only be initialized at startup".
- **Drafts and access.** `publishedOrAuthenticated` matches the template's `authenticatedOrPublished` line for line [T:src/access/authenticatedOrPublished.ts]. `getPage` with `draft` and `overrideAccess: draft` matches the documented draft query [D:admin/preview, "Step 3"]. Wrapping it in React `cache` matches the template.
- **Preview route.** It authenticates with `payload.auth` before `draftMode().enable()`, as documented [D:admin/preview, "Step 2"]. H2 covers the redirect check.
- **Live preview.** Server-side live preview with `RefreshRouteOnSave` plus `router.refresh()` is the documented React pattern [D:live-preview/server]. The docs recommend autosave alongside it, and the prototype's `interval: 375` is the value in the docs' own example. The template uses 100 [T:src/collections/Pages/index.ts].
- **Admin config.** `useAsTitle`, `defaultColumns`, `livePreview.url` and `preview` on Pages match the template. So do the live preview breakpoints in the root config, which are identical to the template's.
- **Local API.** `getPayload({ config })` returns the cached instance, as the performance docs ask [D:performance/overview, "Using the cached Payload instance"; D:local-api/overview]. `depth: 2` is set explicitly where it is needed [D:queries/depth]. `slug` has `index: true` [D:queries/overview, "Indexes"].
- **Reusable field factories.** `fields/link.ts` follows the template's `link()` and `linkGroup()` approach [T:src/fields/link.ts, linkGroup.ts]. The template's version also supports internal links to documents (a `reference` or `custom` radio). Add that only if editors need to link to pages by reference instead of typing paths.
- **Production.** The secret is required, cookies are `secure` in production, uploads sit on a persistent volume, and the Dockerfile uses the standalone multi-stage pattern [D:production/deployment]. Login lockout is already on through the default `maxLoginAttempts: 5` [S:collections/config/defaults.ts]. `alt` is required on Media, which is stricter than the template, where it's commented out.
- **Versions.** React 19.2.9 and Next 16.4.6 are at or above the patched versions for the two critical RSC advisories that Payload 4 cites (GHSA-xqc2-xf4c-x3h3, fixed in 19.2.9; GHSA-673q-mjm6-r5xr, fixed in 16.4.1).

### Deliberate deviations, judged

- **`force-dynamic` on every page.** Payload's docs list it as one way to avoid needing a database at build time. They also warn that it "will disable static optimization and your site will be slower" [D:production/building-without-a-db-connection]. The template instead builds pages statically with `generateStaticParams` and refreshes them from `afterChange` and `afterDelete` hooks with `revalidatePath` and `revalidateTag(tag, 'max')` [T:src/collections/Pages/hooks/revalidatePage.ts]. Globals are cached with `unstable_cache` plus tags [T:src/utilities/getGlobals.ts, src/Header/hooks/revalidateHeader.ts]. Seeding passes `context: { disableRevalidate: true }` [T:src/endpoints/seed/index.ts]. That flag is a template convention built on the documented `context` mechanism [D:hooks/context].
  My verdict: the deviation is fine here. Four pages, low traffic, one container and a database on the same host mean a 50 to 100 ms render costs little. Static rendering would also need cross-document invalidation: a story, partner, media item or the global can change any page. That is more code than the gain justifies today. If you switch later, note that Next 16 recommends `'use cache'` over `unstable_cache` [N:unstable_cache]. Calling `revalidateTag` without a profile is deprecated [N:revalidateTag]. With Cache Components enabled, the `dynamic` export is removed entirely [N:route-segment-config]. ARCHITECTURE.md documents the trade-off accurately.
- **No `generateStaticParams`.** This follows from `force-dynamic`, so it's fine for the same reason.
- **Plain `<img>` and original files.** Acceptable for a prototype, because the photos are already WebP and screenshot parity was the goal. The real cost is page weight on mobile (M3).
- **No `serverURL`.** Relative media URLs work behind any domain. The only side effect is an empty CSRF allowlist (M2).
- **Live preview URLs are relative.** `livePreview.url` is used as the iframe `src` [D:live-preview/overview]. A relative path works because the admin and the site share an origin. The template builds the same relative `/next/preview?...` URL [T:src/utilities/generatePreviewPath.ts].

## Findings

### 1. Project structure

- The website template's layout: `collections/<Name>/index.ts` with `hooks/`, `blocks/<Name>/{config.ts,Component.tsx}`, `blocks/RenderBlocks.tsx`, `fields/` (`link.ts`, `linkGroup.ts`, `defaultLexical.ts`), `access/` (one function per file), `hooks/` (shared hooks), `heros/` (a group field with its own `RenderHero`), `Header/` and `Footer/` (globals with components and hooks), `plugins/index.ts`, `utilities/`, `endpoints/seed/` [T:src]. All of this is convention. The docs only show block configs typed with `Block` from separate files [D:fields/blocks].
- `interfaceName` exists on blocks, groups and arrays, and creates a named TS interface and GraphQL type [D:fields/blocks; D:typescript/generating-types, "Custom Field Interfaces"].
- Field factories in the template return `Field` and accept `overrides`, merged with `deepMerge` [T:src/fields/link.ts, linkGroup.ts]. The prototype's `link(name, overrides)` is simpler and fine.

### 2. Content modelling

- Blocks are for ordered, mixed sections. A collection plus a relationship is for content reused across documents. The prototype uses blocks for page sections and collections for stories and partners. That fits the relationship docs, which also mention `join` fields for the reverse direction [D:fields/relationship].
- Depth defaults to 2. Lower it per query where you can, and use `maxDepth` per field [D:queries/depth]. Use `select`, `defaultPopulate` and `populate` to cut fields [D:queries/select]. For queries on unique fields, combine index + `limit: 1` + `pagination: false` [D:queries/overview].
- Slugs: `slugField()` from `payload` is experimental [D:fields/text].
- SEO: `@payloadcms/plugin-seo` adds a `meta` group, and its fields can be placed by hand [D:plugins/seo; T:src/collections/Pages/index.ts].

### 3. Access control, auth and admin config

- Access functions return a boolean or a query constraint. The default is "logged in" [D:access-control/overview; D:production/deployment].
- Roles are a field on the user that access functions check [D:access-control/collections].
- `maxLoginAttempts` (default 5) and `lockTime` [D:authentication/overview; S:collections/config/defaults.ts]. `csrf` allowlist [D:authentication/cookies]. GraphQL `maxComplexity` or `disable` [D:production/preventing-abuse].

### 4. Drafts, versions, live preview

- Draft preview pattern: the preview URL points to a route that checks an optional secret, authenticates with `payload.auth`, validates the path, enables `draftMode()` and redirects. The page then queries with `draft: isDraftMode, overrideAccess: isDraftMode` [D:admin/preview]. The template uses `getSafeRedirect` for the path [T:src/app/(frontend)/next/preview/route.ts]. Next.js describes the shared-secret approach as the way to secure such a handler [N:draft-mode].
- Server-side live preview: `RefreshRouteOnSave` with `router.refresh()`, and autosave is recommended [D:live-preview/server]. Autosave defaults to 800 ms [D:versions/autosave].
- `versions.drafts.schedulePublish` lets editors schedule publish and unpublish. The template turns it on. The docs warn it needs extra setup [D:versions/drafts].

### 5. Next.js integration

- Local API in server components through `getPayload({ config })`. It's HMR-aware in development and cached in production [D:local-api/overview; D:performance/overview].
- Revalidation from Payload hooks: `revalidatePath` works in Route Handlers and Server Functions and marks the path for the next visit [N:revalidatePath]. `revalidateTag(tag, 'max')` is the recommended form [N:revalidateTag]. Template hooks: [T:src/collections/Pages/hooks/revalidatePage.ts].
- `generateStaticParams` with `select: { slug: true }`, `overrideAccess: false`, `draft: false` [T:src/app/(frontend)/[slug]/page.tsx]. Paths not returned are rendered on first visit unless `dynamicParams = false` [N:generate-static-params].
- Images: `sharp` in the config, `imageSizes`, `focalPoint` [D:upload/overview]. `next/image` with `localPatterns` for `/api/media/file/**` [T:next.config.ts; N:image].

### 6. Rich text

- Features are configured per field. `defaultFeatures` and `rootFeatures` let you extend or prune [D:rich-text/overview]. The default set is listed in [D:rich-text/official-features].
- JSX rendering: `RichText` from `@payloadcms/richtext-lexical/react` with custom `converters`. Internal links need `internalDocToHref`. Lexical blocks need a converter entry per block. Query depth must be high enough to populate uploads [D:rich-text/converting-jsx]. Template example: [T:src/components/RichText/index.tsx].

### 7. Database and migrations

- Postgres: develop with `push`, run `migrate:create` when a feature is done, review the SQL, and run migrations in CI or through `prodMigrations` on long-running servers [D:database/migrations].
- Watch for environment-specific config. Migrations are generated from the development config [D:database/migrations, "Environment-Specific Configurations"]. Relevant here: `push` depends on `NODE_ENV`, but it doesn't change the schema.
- Postgres options worth knowing: `idType`, `readReplicas`, `blocksAsJSON` (for very many blocks), and `beforeSchemaInit` for custom indexes [D:database/postgres]. None is needed at this size.
- `with-postgres` ships a committed initial migration [T-postgres: `src/migrations/`].

### 8. Type safety

- `payload generate:types` writes `payload-types.ts` and adds a `declare module 'payload'` so the Local API is typed [D:typescript/generating-types]. The prototype regenerates types in development and checks in CI that they're committed.
- `CollectionConfig<'slug'>` types `defaultPopulate` [D:queries/select].

### 9. Testing

- Template: Vitest integration tests in `tests/int/*.int.spec.ts` (jsdom environment, one `payload.find` smoke test) and Playwright e2e tests in `tests/e2e/` (admin login, frontend) with a `webServer` running `pnpm dev` [T:vitest.config.mts, tests/int/api.int.spec.ts, playwright.config.ts]. This is convention only. The docs have no testing guide at v3.93.0.
- The prototype's Vitest suite runs on real Postgres built from the committed migrations. It covers more than the template: rendering, ordering, drafts and access.

### 10. Production and performance

- Database close to the server. Index the fields you query often. Combine depth, select, limit and pagination. Keep hooks and validations light [D:performance/overview].
- Security checklist: strong secret, tested access control, secure cookies, abuse limits, persistent file storage or a cloud adapter [D:production/deployment; D:production/preventing-abuse].
- Building without a database: `next build --experimental-build-mode compile`, or `force-dynamic` with its performance cost [D:production/building-without-a-db-connection].

## Payload 4 notes (beta)

Source: `docs/migration-guide/v4.mdx` on `main`, where `payload` is `4.0.0-beta.9` (released 2026-11-13). This is beta and may change. Items that affect this prototype:

- **`overrideAccess` defaults to `false` in the Local API.** `src/seed/seed.ts` relies on the old default (its comment at line 92 says so), and so does `src/seed/run.ts` when it counts and creates users. Both would start failing access checks. `getSiteSettings` keeps working because the global's `read` is public. A codemod adds `overrideAccess: true` where it's needed.
- **Default depth drops from 2 to 1.** The prototype passes `depth` explicitly everywhere it matters, so nothing changes.
- **Versions are on by default for every collection and global.** Stories, Partners, Media and SiteSettings would get version tables unless you set `versions: false`. Auth collections are excluded. Either way you need a migration.
- **Every block gets a top-level interface named after its slug.** `interfaceName` becomes an override. Doing H1 now keeps the names stable.
- **`blockReferences` is removed.** `blocks` accepts slugs instead.
- **`sharp` moves to `@payloadcms/transformer-sharp`.** `upload.imageSizes` becomes `variants` and fails the build if left in place. This affects the timing of M3.
- **Minimum versions.** Node 24.22.3 (`.nvmrc` already matches), Next 16.4.1 (fine), TypeScript 6.0.3 (prototype has 5.9.3), React `^19.3.1` (prototype has 19.2.9).
- After upgrading, generate and review one migration [v4 guide, "Database migrations"]. A codemod `npx @payloadcms/codemod` covers most breaking changes.

## Sources

Payload docs (text read from `docs/*.mdx` at tag `v3.93.0`; published at `https://payloadcms.com/docs/<path>`):

- fields/blocks, fields/text, fields/relationship, fields/upload
- queries/overview, queries/depth, queries/select
- performance/overview
- database/migrations, database/postgres
- production/deployment, production/building-without-a-db-connection, production/preventing-abuse
- authentication/overview, authentication/cookies
- access-control/overview, access-control/collections
- admin/preview, live-preview/overview, live-preview/server
- versions/drafts, versions/autosave
- upload/overview
- rich-text/overview, rich-text/official-features, rich-text/converting-jsx
- typescript/generating-types
- plugins/seo, email/overview, local-api/overview, hooks/context

Payload repository (`https://github.com/payloadcms/payload`):

- Website template: `templates/website/` at `v3.93.0`. Files cited: `src/payload.config.ts`, `src/plugins/index.ts`, `src/collections/Pages/index.ts`, `src/collections/Pages/hooks/revalidatePage.ts`, `src/collections/Media.ts`, `src/collections/Users/index.ts`, `src/blocks/RenderBlocks.tsx`, `src/blocks/*/config.ts`, `src/blocks/CallToAction/Component.tsx`, `src/fields/link.ts`, `src/fields/linkGroup.ts`, `src/fields/defaultLexical.ts`, `src/access/authenticatedOrPublished.ts`, `src/app/(frontend)/[slug]/page.tsx`, `src/app/(frontend)/next/preview/route.ts`, `src/utilities/generatePreviewPath.ts`, `src/utilities/getGlobals.ts`, `src/utilities/generateMeta.ts`, `src/Header/config.ts`, `src/Header/hooks/revalidateHeader.ts`, `src/components/RichText/index.tsx`, `src/components/Media/ImageMedia/index.tsx`, `src/components/LivePreviewListener/index.tsx`, `src/endpoints/seed/index.ts`, `next.config.ts`, `package.json`, `vitest.config.mts`, `playwright.config.ts`, `tests/int/api.int.spec.ts`
- Postgres template: `templates/with-postgres/` at `v3.93.0` (`src/payload.config.ts`, `package.json`, `src/migrations/`)
- Source at `v3.93.0`: `packages/payload/src/utilities/getSafeRedirect.ts`, `packages/payload/src/auth/extractJWT.ts`, `packages/payload/src/collections/config/defaults.ts`
- v4 migration guide (beta): `docs/migration-guide/v4.mdx` on `main` (4.0.0-beta.9)
- Releases: `gh api repos/payloadcms/payload/releases` (v3.93.0 stable 2026-11-04; v4.0.0-beta.9 2026-11-13)

Next.js docs:

- https://nextjs.org/docs/app/api-reference/functions/revalidatePath
- https://nextjs.org/docs/app/api-reference/functions/revalidateTag
- https://nextjs.org/docs/app/api-reference/functions/unstable_cache
- https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config
- https://nextjs.org/docs/app/api-reference/functions/generate-static-params
- https://nextjs.org/docs/app/guides/draft-mode
- https://nextjs.org/docs/app/api-reference/components/image

Security advisories (GitHub Advisory Database): GHSA-xqc2-xf4c-x3h3 (React Server Components), GHSA-673q-mjm6-r5xr (Next.js).
