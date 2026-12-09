# Releases and operations

How the POC is deployed, how to release a change, and how to look after the server. Getting the server ready the first time is in [SETUP.md](SETUP.md).

## How it fits together

The POC runs as two containers on the Plesk server, managed with Docker Compose:

```text
browser ──HTTPS──▶ Plesk nginx (TLS, Let's Encrypt)
                       │ proxy_pass http://127.0.0.1:3000
                       ▼
                 app  (ghcr.io/<owner>/bridge2ukraine-cms:<version>)
                   │  volume: media  → /app/media
                   ▼
                 postgres:18-alpine
                      volume: pgdata → /var/lib/postgresql
```

Plesk's nginx is the only reverse proxy. The app listens on `127.0.0.1` only, and Postgres publishes no port at all.

A change reaches the server in three steps, and only the middle one involves GitHub:

```text
your machine                 GitHub                                Plesk server
────────────                 ──────                                ────────────
git push branch  ──▶  CI checks the code, publishes nothing
git push tag     ──▶  CI checks, then publishes image X.Y.Z
                                                          ./deploy.sh X.Y.Z
                                                          (backup, pull, migrate, health check)
```

- A branch push or pull request is only a check.
- A tag like `cms-v1.2.3` is a release. It's the only thing that publishes an image.
- Deploying is manual. You log in to the server and run `./deploy.sh` with the version you want. [ARCHITECTURE.md](ARCHITECTURE.md#why-deploys-are-manual) explains why.

## Releasing changes

### Pick the level

Every change fits one of these levels. The version number tells whoever deploys it how risky it is.

| Level | Examples | Version | Rolling back |
| --- | --- | --- | --- |
| Content | New text, photos, reordered sections | no release | Edit again, or restore an older version in the admin |
| Patch | Fix styling, fix a bug, copy in a component | `0.2.0 → 0.2.1` | Instant: deploy the previous version |
| Minor | New feature. Migrations only add tables or columns. | `0.2.1 → 0.3.0` | Instant: the older version ignores the new tables and columns |
| Major | Removes or renames fields, a big upgrade such as Payload 4, or anything needing manual steps | `0.3.0 → 1.0.0` | Needs the database restored from the backup taken before the deploy |

While the version starts with `0.`, treat a breaking change as major anyway and note it in the release.

Two rules for tags:

- Never move or reuse a tag. A published version always means the same image.
- A broken release gets fixed by the next version, not by changing the old one.

### The usual flow

Work on a branch and open a pull request into `prototype/payload-cms`. CI runs on every pull request and on pushes to `main` and `prototype/**`. Releases are tagged from `prototype/payload-cms`, the branch the POC lives on. Tags are pushed to the `fork` remote, because `origin` is the upstream repository, which you can only read.

Before you tag, check:

- [ ] The pull request is merged, and CI is green on the commit you're tagging.
- [ ] `pnpm migrate:check` passes. If the change has a migration, you've read its SQL and know which level it is.
- [ ] Whether any file in `payload-poc/deploy/` changed. If one did, download the new copy on the server before deploying ([setup step 4](SETUP.md#4-create-the-folder-and-download-the-deploy-files), with the new tag).
- [ ] Whether `.env` needs a new setting. If it does, add it on the server first.

After every deploy, check:

- [ ] `deploy.sh` printed `✓` with the new version.
- [ ] The home page loads and the admin login works.
- [ ] The feature you shipped works on the live POC.

### Content changes: no release

An editor logs in at `/admin`, edits, checks the live preview, and clicks **Publish changes**. The next visitor sees it.

Content lives in the database, not in the image. No tag, no CI and no deploy are involved. Most day-to-day changes are this level.

### Patch release

Example: the donate button text wraps badly on phones.

1. On your machine, create a branch: `git switch -c fix/donate-button-wrap`.
2. Fix it with `pnpm dev` running. It reloads as you save.
3. Run `pnpm lint && pnpm typecheck && pnpm test`. `pnpm migrate:check` should report no schema change.
4. Commit, push, and open a pull request. Merge it when CI is green.
5. Tag and push:

   ```bash
   git switch prototype/payload-cms && git pull fork prototype/payload-cms
   git tag cms-v0.2.1
   git push fork cms-v0.2.1
   ```

6. When the workflow is green, deploy on the server with `./deploy.sh 0.2.1`.
7. If it's wrong, `./deploy.sh 0.2.0` puts the previous version back.

### Minor release

Example: add a Journeys collection with its own pages.

1. On a branch, write the collection and its routes, with `pnpm dev` running. Dev updates your local database's tables automatically as you go.
2. When it's right, capture the schema change:

   ```bash
   pnpm migrate:create journeys
   pnpm generate:types
   ```

3. Read the new file in `src/migrations/`. For a minor release, you should only see `CREATE TABLE`, `ADD COLUMN` and `CREATE INDEX`. A `DROP` or `RENAME` makes it a major release.
4. Commit the code, the migration and the types. Push and open a pull request. CI builds a fresh database from every migration, and the smoke test starts the image on an empty database, so a broken migration fails here, not on the server.
5. Merge, then tag `cms-v0.3.0` and push the tag.
6. On the server, run `./deploy.sh 0.3.0`. It backs up first, then the new container applies the migration as it starts.
7. Rolling back with `./deploy.sh 0.2.1` stays instant. The older code doesn't know the new tables exist and ignores them.

### Major release

Use this whenever a migration removes or renames something, or for a big upgrade.

**Removing or renaming a field takes two releases.** Example: rename the story field `caption` to `summary`.

1. **Release A (minor).** Add `summary` next to `caption`. Edit the generated migration to copy the data across, by adding `UPDATE stories SET summary = caption;` after the `ADD COLUMN` line. Switch the code to read `summary`. Rolling back from this release is still instant.
2. Run release A for a while and confirm nothing reads `caption` any more.
3. **Release B (major).** Remove `caption`. Its migration drops the column. Rolling back past release B means restoring the database:

   ```bash
   ./restore.sh backups/<timestamp>-before-<B's version>
   ./deploy.sh <A's version>
   ```

**For a big upgrade such as Payload 4:**

1. Do the work on a long-lived branch, following Payload's upgrade guide.
2. CI must be green, and the pages should still match the static site.
3. Rehearse on a copy of production before you tag. Download last night's backup, restore it into a scratch copy of the stack on another machine, and deploy the new version there.
4. Tag the major version and deploy. Keep the `before-` backup until you're sure.

### When something breaks after a deploy

1. Roll back first and investigate afterwards: `./deploy.sh <previous version>`. If the release you're leaving was major, run `./restore.sh` with its `before-` backup first.
2. Look at what went wrong with `docker compose logs --tail=200 app`.
3. Fix it on a branch and release the fix as the next version. Don't retag.

## Reference

### What CI checks

The workflow is `.github/workflows/payload-poc.yml`. It runs when a change touches `payload-poc/`, `photos/` or the workflow itself.

1. Lint and typecheck. It also checks that the generated types and admin import map are committed.
2. `pnpm migrate:check`, which fails if the config changed the schema without a migration.
3. Integration tests on Postgres 18. They build the schema from the committed migrations, seed the content, and check rendering, reordering, drafts and access control.
4. shellcheck on the deploy scripts.
5. A production image build, then a smoke test against an empty database. It checks that the container applies migrations, answers `/healthz`, `/admin` and `/`, and runs as a non-root user.

For a `cms-vX.Y.Z` tag, two more steps run:

- The image that passed the smoke test is tagged `X.Y.Z`, `X.Y` and `sha-<commit>`, and pushed to `ghcr.io/<owner>/bridge2ukraine-cms`. Nothing is rebuilt, so the published image is the tested one.
- A GitHub release is created, with notes generated from the commits.

There's no `latest` tag on purpose. The server always runs an exact version, so every deploy is reproducible.

### Configuration and secrets

Every `.env` setting, and where secrets live, is in [SETUP.md](SETUP.md#configuration-and-secrets).

### Database migrations

- Locally, `pnpm dev` changes the dev database's tables directly to match the config. Treat that database as disposable, and wipe it with `pnpm db:reset` when you need to.
- When a feature is finished, `pnpm migrate:create <name>` writes the SQL for the change into `src/migrations/`. Read it and commit it. CI fails the branch if you forget.
- In production, the app applies pending migrations as it starts, before it serves any request. If a migration fails, the container never turns healthy and `deploy.sh` reports it.

Each migration runs in a transaction. Payload records applied migrations in the `payload_migrations` table, so each one runs once.

Which migrations allow an instant rollback:

- Adding a table, a nullable column or an index is safe in one release. The rehearsal rolled 0.2.0, which added a nullable column, back to 0.1.0 with no database change.
- Renaming or removing a field takes two releases. See [Major release](#major-release).
- Anything destructive in a single release needs a restore to roll back. That's why `deploy.sh` takes a backup before every deploy.

Payload migrations also have `down()` functions. The rollback steps here don't use them, because a restore is easier to reason about.

### The scripts

All three live in `payload-poc/deploy/` and run on the server, from the folder that holds `.env`.

`./deploy.sh X.Y.Z` deploys a version, or rolls back to one:

1. It refuses anything that doesn't look like `1.4.0`.
2. It backs up the database and media to `backups/<timestamp>-before-X.Y.Z/`.
3. It pulls the image, writes `APP_VERSION` into `.env`, and restarts the stack.
4. It waits up to two minutes for `/healthz` to report `X.Y.Z`. If that doesn't happen, it prints the rollback command.

`./backup.sh [label]` writes a backup. See [Backups](#backups).

`./restore.sh backups/<folder>` replaces the whole database and all media with a backup. It asks for confirmation first, and stops the app while it works. Start the app again afterwards with `docker compose up -d app`, after checking that `APP_VERSION` in `.env` matches the version the backup came from.

### Backups

`./backup.sh [label]` writes three files to `backups/<timestamp>[-label]/`:

- `db.dump`, the database in `pg_dump` custom format
- `media.tar.gz`, every uploaded file
- `VERSION`, the app version running at the time

The database and the media refer to each other, so always back them up and restore them together. The scripts do.

A nightly backup that keeps 14 days:

```cron
# /etc/cron.d/bridge2ukraine
15 3 * * * root cd /var/www/vhosts/example.org/bridge2ukraine && ./backup.sh nightly >/dev/null && find backups -maxdepth 1 -name '*-nightly' -mtime +14 -exec rm -rf {} +
```

These backups sit on the same disk as the data, so they don't survive a lost server. Copy `backups/` somewhere else as well. Because the deploy folder sits in the subscription's directory, a Plesk Backup Manager backup of the subscription to remote storage should include it. Check that it does after the first one runs. `rclone` works too. Every so often, test a restore on a scratch machine.

### Operations

```bash
docker compose ps                         # status and health
docker compose logs -f --tail=100 app     # app logs, rotated at 5 × 10 MB
curl -s 127.0.0.1:3000/healthz            # {"status":"ok","version":"…"}
docker compose exec postgres psql -U payload bridge2ukraine
```

To rotate `PAYLOAD_SECRET`, put a new `openssl rand -hex 32` value in `.env` and run `docker compose up -d app`. Everyone has to log in again.

### Troubleshooting

- **`docker compose pull` fails with "denied" or "not found".** The package is private and the server isn't logged in ([setup step 6](SETUP.md#6-log-in-to-ghcr-only-if-the-package-is-private)), or `IMAGE` in `.env` doesn't name the account whose repository published the release.
- **`deploy.sh` says the app reports a different version.** The image tag and the version baked into the image don't match. Check that you're deploying an image CI published from a `cms-v` tag.
- **The container never turns healthy.** Run `docker compose logs --tail=200 app`. A failed migration shows up here. Roll back to the previous version.
- **Admin saves fail as if you were logged out**, often after a domain change. `PUBLIC_URL` doesn't match the browser address exactly. Fix it in `.env`, then run `docker compose up -d app`.
- **Login fails straight away.** The site is being served over plain HTTP. Turn on the HTTPS redirect ([setup step 1](SETUP.md#1-create-the-subdomain-in-plesk)).
- **Large uploads fail with "413".** `client_max_body_size` is missing from the nginx directives ([setup step 7](SETUP.md#7-point-plesks-nginx-at-the-app)).
- **The POC shows up in search results.** Check that `.env` doesn't say `NOINDEX=false` and that `/robots.txt` says `Disallow: /`.
- **Everyone was logged out.** `PAYLOAD_SECRET` changed. That's expected after a rotation.

### Upgrading Postgres to a new major version

A Postgres data folder can't be reused across major versions, so move the data with a dump instead:

1. `./backup.sh before-postgres-upgrade`.
2. Change the image tag in `compose.yml`, for example `postgres:18-alpine` to `postgres:19-alpine`.
3. `docker compose down`, then remove the database volume: `docker volume rm bridge2ukraine_pgdata`.
4. `docker compose up -d postgres`, then `./restore.sh backups/<timestamp>-before-postgres-upgrade`.
5. `docker compose up -d app`.
