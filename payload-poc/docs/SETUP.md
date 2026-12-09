# First-time setup

This is the one-time checklist that gets the POC running on the Plesk server. Do it once. For releases after that, how the pieces fit together, and the scripts, backups and troubleshooting, see [OPERATIONS.md](OPERATIONS.md).

## Before you start

Do these in order. Run the commands on the server as root (`sudo -i`). The deploy folder holds the secrets, so only root can open it.

The examples use `example.org` as the Plesk subscription, `poc.example.org` as the subdomain and `gallardocode` as the GitHub owner. Keep the real subdomain out of this repository. It belongs only in the server's `.env` and in Plesk.

What has been tested so far:

- CI ran green on GitHub for branch pushes: checks, tests, image build and smoke test.
- A full rehearsal ran on a local machine, with a local registry in place of GHCR. It covered a first deploy on an empty database, restoring content, a release with a migration, and a rollback.
- **Not tested yet:** publishing to GHCR from a real tag, and the Plesk steps (nginx directives, Docker extension) on a real Plesk server. Check those against your Plesk version the first time.

## 1. Create the subdomain in Plesk

1. Add the subdomain, for example `poc.example.org`, and point its DNS record at the server.
2. Issue a Let's Encrypt certificate for it.
3. Turn on the permanent HTTP to HTTPS redirect.

The redirect isn't optional. The admin's login cookie is marked `Secure` in production, so logging in over plain HTTP fails.

## 2. Install Docker

Install the Plesk Docker extension, or Docker Engine from Docker's own packages. Then check that Compose is there:

```bash
docker compose version
```

## 3. Publish the first release

Releases come from the `prototype/payload-cms` branch. `main` doesn't need the CMS. A release is a tag on a commit of that branch, and the server runs the image CI builds from that commit.

Before you tag, make sure everything you want to deploy is committed on `prototype/payload-cms`, pushed to `fork`, and green in CI. The tag only includes what that commit has, and step 4 downloads the deploy files from it.

On your machine, tag the branch's latest commit and push the tag to the fork:

```bash
git switch prototype/payload-cms && git pull fork prototype/payload-cms
git tag cms-v0.1.0
git push fork cms-v0.1.0
```

Wait for the `payload-poc` workflow to go green on GitHub. It publishes `ghcr.io/gallardocode/bridge2ukraine-cms:0.1.0` and creates a GitHub release.

Then check the package on GitHub (your profile, then *Packages*). If it's private, either make it public or log the server in to GHCR in step 6.

## 4. Create the folder and download the deploy files

The deploy folder goes in the subscription's directory, next to the document roots and never inside one:

```text
/var/www/vhosts/example.org/
├── httpdocs/            main site, served by nginx
├── poc.example.org/     subdomain document root, served by nginx
└── bridge2ukraine/      the deploy folder: compose.yml, .env, scripts, backups/
```

Inside a document root, nginx could serve `.env` and the backups to anyone. The rest of this guide calls the folder `$DIR`. Set it again if you open a new shell.

Take the deploy files from the same tag you're deploying, so the scripts and the image match:

```bash
DIR=/var/www/vhosts/example.org/bridge2ukraine
mkdir -p "$DIR/backups" && chmod 700 "$DIR" && cd "$DIR"
TAG=cms-v0.1.0
BASE=https://raw.githubusercontent.com/gallardocode/Bridge2Ukraine/$TAG/payload-poc/deploy
for f in compose.yml deploy.sh backup.sh restore.sh .env.example; do curl -fsSLO "$BASE/$f"; done
chmod +x deploy.sh backup.sh restore.sh
```

The folder belongs to root with mode 700, so the subscription's system user can't read `.env`. If someone runs `plesk repair fs` on the subscription, check afterwards that the folder still belongs to root.

The scripts work from whatever folder they're in. The database and uploaded media aren't in this folder: they're Docker volumes under `/var/lib/docker`.

## 5. Write the `.env` file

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

- `IMAGE` must name the account whose repository you push tags to, in lowercase. CI publishes there. The stack refuses to start without it.
- `PUBLIC_URL` must match the browser address exactly, scheme and host. A trailing slash is ignored. The stack refuses to start without it.
- `NOINDEX=true` keeps the POC out of search engines. It duplicates the live site's content, so leave it on.
- Set `POSTGRES_PASSWORD` now and don't change it later. Postgres only reads it when it creates its data folder.

[Configuration and secrets](#configuration-and-secrets) explains every setting.

## 6. Log in to GHCR (only if the package is private)

Create a GitHub token with only the `read:packages` scope, then:

```bash
echo "$TOKEN" | docker login ghcr.io -u gallardocode --password-stdin
```

## 7. Point Plesk's nginx at the app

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

## 8. Deploy

```bash
cd "$DIR"
./deploy.sh 0.1.0
```

This starts Postgres and the app. The app creates the database tables from the migrations as it starts. The script finishes when `/healthz` reports `{"status":"ok","version":"0.1.0"}`.

Anyone who opens `/admin` now can create the first admin account, so go straight on to steps 9 and 10.

The site is empty at this point. Visiting it shows a "No home page yet" message.

## 9. Add content

Do this and step 10 straight after deploying, before you share the address.

Pick one:

- **Start fresh.** Skip to step 10 and build pages in the admin afterwards.
- **Import the current site.** `pnpm content:export` builds a separate database from the committed migrations, seeds it with the static site's content, and writes a bundle in the same format as a backup. The bundle's tables come from your checkout's migrations, so it must come from the same commit as the release you deployed. The script records that version in the bundle's `VERSION` file, and warns if your checkout isn't at a release tag.

  If you haven't committed anything since you tagged in step 3, your branch is still at the tag. In `payload-poc/`, run:

  ```bash
  pnpm content:export
  ```

  If the branch has moved on, export from the tag instead, then go back to the branch:

  ```bash
  git switch --detach cms-v0.1.0
  pnpm install --frozen-lockfile
  pnpm content:export
  git switch prototype/payload-cms
  pnpm install
  ```

  Copy the bundle to your home folder on the server, then move it into the deploy folder as root:

  ```bash
  # on your machine
  scp -r content-export/<timestamp> <you>@<server>:
  # on the server, as root
  mv /home/<you>/<timestamp> "$DIR/backups/"
  cd "$DIR"
  ./restore.sh backups/<timestamp>
  docker compose up -d app
  ```

  A restore replaces the whole database. That's why it comes before you create any users.

Never copy your local dev database to production. Dev builds its tables with schema push, and a pushed database makes Payload stop at an interactive prompt on start-up. In a container, that prompt quietly exits.

## 10. Create the first admin user

Open `https://poc.example.org/admin`. While the database has no users, Payload shows a *Create first user* form to anyone who opens `/admin`, so create your account now. The content bundle from step 9 contains no users.

If you can't do steps 9 and 10 straight away, turn on the password protection in step 12 first.

## 11. Check it works

- `https://poc.example.org/` shows the site with photos.
- You can log in at `/admin`, edit a page, publish it, and see the change.
- Uploading an image in *Media* works. If a large upload fails with "413", the `client_max_body_size` line from step 7 is missing.
- `https://poc.example.org/robots.txt` says `Disallow: /`.

## 12. Optional hardening

- **Schedule backups.** See [Backups](OPERATIONS.md#backups) for a nightly cron line.
- **Password-protect the subdomain.** Plesk's *Password-Protected Directories* adds a browser password prompt in front of the whole site, so only people you give it to can see the POC. The admin keeps its own login behind it.

## Configuration and secrets

| Setting | Where it's set | What it does |
| --- | --- | --- |
| `APP_VERSION` | server `.env` | The image version to run. `deploy.sh` rewrites it. |
| `IMAGE` | server `.env`, required | The image name, `ghcr.io/<owner>/bridge2ukraine-cms`, where `<owner>` is the GitHub account whose repository published the release. |
| `APP_PORT` | server `.env` | The port on 127.0.0.1 that nginx proxies to. Defaults to 3000. |
| `PUBLIC_URL` | server `.env`, required | The address visitors use, such as `https://poc.example.org`. The admin login cookie only works from these addresses, which protects against cross-site request forgery. Separate several with commas. A trailing slash is ignored. |
| `NOINDEX` | server `.env`, defaults to `true` | `true` adds a `noindex` robots tag to every page and makes `robots.txt` disallow everything. Only an explicit `false` lets search engines in. |
| `PAYLOAD_SECRET` | server `.env`, required | Signs login tokens. Changing it logs everyone out. Passwords and content are unaffected. |
| `POSTGRES_PASSWORD` | server `.env`, required | The database password, used by both containers. Postgres only reads it when it first creates its data folder. |
| `DATABASE_URL` | built in `compose.yml` | Points the app at the `postgres` container. |
| `MEDIA_DIR` | set in the image | The upload folder, `/app/media`, stored on the `media` volume. |
| `NODE_ENV=production` | set in the image | Turns off schema push and marks the login cookie `Secure`. |

Secrets live only in the server's `.env`, with mode 600. They aren't in the image, the repository or CI. CI needs no deployment secrets. It publishes with GitHub's built-in token, and the server pulls the image itself.

Local development uses `payload-poc/.env`, copied from `.env.example`, with throwaway values. Dev and production run the same code. They differ in `NODE_ENV`, where Postgres runs, and whether the tables come from schema push or from migrations.
