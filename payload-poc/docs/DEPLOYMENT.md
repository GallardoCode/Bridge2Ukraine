# Deployment and releases

This guide has three parts:

1. [How it fits together](#how-it-fits-together): what runs where, and how a change reaches the server.
2. [First-time setup](#first-time-setup): one checklist, in order, to get the POC running on the Plesk server.
3. [Releasing changes](#releasing-changes): what to do for a content edit, a patch, a minor release and a major release.

The [reference](#reference) at the end covers configuration, migrations, the scripts, backups and troubleshooting.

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
- Deploying is manual. You log in to the server and run `./deploy.sh` with the version you want.

### Why deploys are manual

We decided to keep deploys manual for the POC. Automating them would mean storing an SSH key to the Plesk server in GitHub, on a public repository. A self-hosted runner avoids the key, but GitHub advises against runners on public repositories, because anyone can open a pull request that runs code on them. Each deploy also takes a backup and runs migrations, and a person should pick the moment for that.

If that changes, the safe option is a GitHub-hosted deploy job that waits for approval in a `production` environment and connects with an SSH key restricted to `deploy.sh`.

### What has been tested

- CI ran green on GitHub for branch pushes: checks, tests, image build and smoke test.
- A full rehearsal ran on a local machine, with a local registry in place of GHCR. It covered a first deploy on an empty database, restoring content, a release with a migration, and a rollback.
- **Not tested yet:** publishing to GHCR from a real tag, and the Plesk steps (nginx directives, Docker extension) on a real Plesk server. Check those against your Plesk version the first time.

## First-time setup

Do these in order. Commands on the server assume you're root, or a user in the `docker` group.

The examples use `poc.example.org` as the subdomain and `gallardocode` as the GitHub owner. Keep the real subdomain out of this repository. It belongs only in the server's `.env` and in Plesk.

### 1. Create the subdomain in Plesk

1. Add the subdomain, for example `poc.example.org`, and point its DNS record at the server.
2. Issue a Let's Encrypt certificate for it.
3. Turn on the permanent HTTP to HTTPS redirect.

The redirect isn't optional. The admin's login cookie is marked `Secure` in production, so logging in over plain HTTP fails.

### 2. Install Docker

Install the Plesk Docker extension, or Docker Engine from Docker's own packages. Then check that Compose is there:

```bash
docker compose version
```

### 3. Publish the first release

On your machine, tag the commit you want to deploy and push the tag to the fork:

```bash
git tag cms-v0.1.0
git push fork cms-v0.1.0
```

Wait for the `payload-poc` workflow to go green on GitHub. It publishes `ghcr.io/gallardocode/bridge2ukraine-cms:0.1.0` and creates a GitHub release.

Then check the package on GitHub (your profile, then *Packages*). If it's private, either make it public or log the server in to GHCR in step 6.

### 4. Create the folder and download the deploy files

Take the deploy files from the same tag you're deploying, so the scripts and the image match:

```bash
sudo mkdir -p /opt/bridge2ukraine && cd /opt/bridge2ukraine
TAG=cms-v0.1.0
BASE=https://raw.githubusercontent.com/gallardocode/Bridge2Ukraine/$TAG/payload-poc/deploy
for f in compose.yml deploy.sh backup.sh restore.sh .env.example; do curl -fsSLO "$BASE/$f"; done
chmod +x deploy.sh backup.sh restore.sh
```

`/opt/bridge2ukraine` is only a suggestion. The scripts work from whatever folder they're in.

### 5. Write the `.env` file

```bash
cp .env.example .env
chmod 600 .env
openssl rand -hex 32    # run twice: one value for PAYLOAD_SECRET, one for POSTGRES_PASSWORD
```

Edit `.env` until it looks like this:

```bash
APP_VERSION=0.1.0
IMAGE=ghcr.io/gallardocode/bridge2ukraine-cms
APP_PORT=3000
PUBLIC_URL=https://poc.example.org
NOINDEX=true
PAYLOAD_SECRET=<64 hex characters>
POSTGRES_PASSWORD=<64 hex characters>
```

- `IMAGE` must name your fork. Without it, the compose file pulls the upstream owner's image.
- `PUBLIC_URL` must match the browser address exactly, scheme and host, with no trailing slash. The stack refuses to start without it.
- `NOINDEX=true` keeps the POC out of search engines. It duplicates the live site's content, so leave it on.
- Set `POSTGRES_PASSWORD` now and don't change it later. Postgres only reads it when it creates its data folder.

[Configuration and secrets](#configuration-and-secrets) explains every setting.

### 6. Log in to GHCR (only if the package is private)

Create a GitHub token with only the `read:packages` scope, then:

```bash
echo "$TOKEN" | docker login ghcr.io -u gallardocode --password-stdin
```

### 7. Point Plesk's nginx at the app

Pick one of these for the subdomain.

**A. Additional nginx directives.** Under *Apache & nginx Settings*, turn off *Proxy mode* so nginx serves the subdomain itself, and add:

```nginx
client_max_body_size 200m;   # video uploads through the admin

location ~ / {
    proxy_pass http://127.0.0.1:3000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_read_timeout 120s;
}
```

Plesk already defines `location /`. The regex form `location ~ /` avoids a duplicate-location error.

**B. Docker Proxy Rules.** If the Plesk Docker extension lists the containers, *Websites & Domains → Docker Proxy Rules* can map `/` to the `app` container's port 3000. You still need the `client_max_body_size` line from option A.

If you change `APP_PORT`, use the same port here.

### 8. Deploy

```bash
cd /opt/bridge2ukraine
./deploy.sh 0.1.0
```

This starts Postgres and the app. The app creates the database tables from the migrations as it starts. The script finishes when `/healthz` reports `{"status":"ok","version":"0.1.0"}`.

Anyone who opens `/admin` now can create the first admin account, so go straight on to steps 9 and 10.

The site is empty at this point. Visiting it shows a "No home page yet" message.

### 9. Add content

Do this and step 10 straight after deploying, before you share the address.

Pick one:

- **Start fresh.** Skip to step 10 and build pages in the admin afterwards.
- **Import the current site.** On your machine, in `payload-poc/`, run `pnpm content:export`. It builds a separate database from the committed migrations, seeds it with the static site's content, and writes a bundle in the same format as a backup. Copy it to the server and restore it:

  ```bash
  # on your machine
  scp -r content-export/<timestamp> <you>@<server>:/opt/bridge2ukraine/backups/
  # on the server
  cd /opt/bridge2ukraine
  ./restore.sh backups/<timestamp>
  docker compose up -d app
  ```

  A restore replaces the whole database. That's why it comes before you create any users.

Never copy your local dev database to production. Dev builds its tables with schema push, and a pushed database makes Payload stop at an interactive prompt on start-up. In a container, that prompt quietly exits.

### 10. Create the first admin user

Open `https://poc.example.org/admin`. While the database has no users, Payload shows a *Create first user* form to anyone who opens `/admin`, so create your account now. The content bundle from step 9 contains no users.

If you can't do steps 9 and 10 straight away, turn on the password protection in step 12 first.

### 11. Check it works

- `https://poc.example.org/` shows the site with photos.
- You can log in at `/admin`, edit a page, publish it, and see the change.
- Uploading an image in *Media* works. If a large upload fails with "413", the `client_max_body_size` line from step 7 is missing.
- `https://poc.example.org/robots.txt` says `Disallow: /`.

### 12. Optional hardening

- **Schedule backups.** See [Backups](#backups) for a nightly cron line.
- **Password-protect the subdomain.** Plesk's *Password-Protected Directories* adds a browser password prompt in front of the whole site, so only people you give it to can see the POC. The admin keeps its own login behind it.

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
- [ ] Whether any file in `payload-poc/deploy/` changed. If one did, download the new copy on the server before deploying (step 4 of the setup, with the new tag).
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

| Setting | Where it's set | What it does |
| --- | --- | --- |
| `APP_VERSION` | server `.env` | The image version to run. `deploy.sh` rewrites it. |
| `IMAGE` | server `.env` | The image name. Defaults to `ghcr.io/apivahnenko/bridge2ukraine-cms`, so a fork must set it. |
| `APP_PORT` | server `.env` | The port on 127.0.0.1 that nginx proxies to. Defaults to 3000. |
| `PUBLIC_URL` | server `.env`, required | The address visitors use, such as `https://poc.example.org`. The admin login cookie only works from these addresses, which protects against cross-site request forgery. Separate several with commas. |
| `NOINDEX` | server `.env` | `true` adds a `noindex` robots tag to every page and makes `robots.txt` disallow everything. |
| `PAYLOAD_SECRET` | server `.env`, required | Signs login tokens. Changing it logs everyone out. Passwords and content are unaffected. |
| `POSTGRES_PASSWORD` | server `.env`, required | The database password, used by both containers. Postgres only reads it when it first creates its data folder. |
| `DATABASE_URL` | built in `compose.yml` | Points the app at the `postgres` container. |
| `MEDIA_DIR` | set in the image | The upload folder, `/app/media`, stored on the `media` volume. |
| `NODE_ENV=production` | set in the image | Turns off schema push and marks the login cookie `Secure`. |

Secrets live only in the server's `.env`, with mode 600. They aren't in the image, the repository or CI. CI needs no deployment secrets. It publishes with GitHub's built-in token, and the server pulls the image itself.

Local development uses `payload-poc/.env`, copied from `.env.example`, with throwaway values. Dev and production run the same code. They differ in `NODE_ENV`, where Postgres runs, and whether the tables come from schema push or from migrations.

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
15 3 * * * root cd /opt/bridge2ukraine && ./backup.sh nightly >/dev/null && find backups -maxdepth 1 -name '*-nightly' -mtime +14 -exec rm -rf {} +
```

These backups sit on the same disk as the data, so they don't survive a lost server. Copy `backups/` somewhere else as well, for example with the Plesk Backup Manager's remote storage or `rclone`. Every so often, test a restore on a scratch machine.

### Operations

```bash
docker compose ps                         # status and health
docker compose logs -f --tail=100 app     # app logs, rotated at 5 × 10 MB
curl -s 127.0.0.1:3000/healthz            # {"status":"ok","version":"…"}
docker compose exec postgres psql -U payload bridge2ukraine
```

To rotate `PAYLOAD_SECRET`, put a new `openssl rand -hex 32` value in `.env` and run `docker compose up -d app`. Everyone has to log in again.

### Troubleshooting

- **`docker compose pull` fails with "denied" or "not found".** The package is private and the server isn't logged in (setup step 6), or `IMAGE` in `.env` doesn't name your fork.
- **`deploy.sh` says the app reports a different version.** The image tag and the version baked into the image don't match. Check that you're deploying an image CI published from a `cms-v` tag.
- **The container never turns healthy.** Run `docker compose logs --tail=200 app`. A failed migration shows up here. Roll back to the previous version.
- **Admin saves fail as if you were logged out**, often after a domain change. `PUBLIC_URL` doesn't match the browser address exactly. Fix it in `.env`, then run `docker compose up -d app`.
- **Login fails straight away.** The site is being served over plain HTTP. Turn on the HTTPS redirect (setup step 1).
- **Large uploads fail with "413".** `client_max_body_size` is missing from the nginx directives (setup step 7).
- **The POC shows up in search results.** Check that `.env` has `NOINDEX=true` and that `/robots.txt` says `Disallow: /`.
- **Everyone was logged out.** `PAYLOAD_SECRET` changed. That's expected after a rotation.

### Upgrading Postgres to a new major version

A Postgres data folder can't be reused across major versions, so move the data with a dump instead:

1. `./backup.sh before-postgres-upgrade`.
2. Change the image tag in `compose.yml`, for example `postgres:18-alpine` to `postgres:19-alpine`.
3. `docker compose down`, then remove the database volume: `docker volume rm bridge2ukraine_pgdata`.
4. `docker compose up -d postgres`, then `./restore.sh backups/<timestamp>-before-postgres-upgrade`.
5. `docker compose up -d app`.
