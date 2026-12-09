# Operations: production server and deployment

How the platform runs in production, how it gets there, and how to set up the server. Decision and alternatives:
[ADR-0008](../adr/0008-aws-server-behind-nginx.md).

## What runs where

```
Internet ──HTTPS──▶ nginx on the server (<subdomain>.duckdns.org, Let's Encrypt certificate)
                     ├─ /api, /docs, /openapi.json ──▶ 127.0.0.1:8000 ──▶ API container ──▶ PostgreSQL container
                     └─ everything else ───────────▶ /var/www/epimobility (web app, static files)
```

| Part | Defined in | Maintained by |
|---|---|---|
| DNS (DuckDNS), firewall, nginx and its certificate | `deploy/nginx/`, set up by hand once | the owner of the server |
| PostgreSQL and the API | `deploy/docker-compose.yml` | the `deploy` job of CI, on every merge |
| Web app | `apps/web`, built by the `deploy` job | the `deploy` job of CI, on every merge |

The API port is bound to `127.0.0.1`: only nginx can reach it. The database has no published port at all.

## Deployment

Every push to `main` runs CI (`.github/workflows/ci.yml`). When every check passes, its last job, `deploy`:

1. builds the web app, before the deploy key is written to the runner, and without npm install scripts;
2. copies the code to `~/epimobility` on the server (`rsync`);
3. builds the API image on the server and restarts PostgreSQL and the API (`docker compose up --build --wait`). The API
   applies the database migrations when it starts, and loads the demo data if the database is empty;
4. checks that `http://127.0.0.1:8000/api/health` answers on the server;
5. copies the web app to `/var/www/epimobility`.

The job never runs on a pull request: the deploy secrets never meet code that is not merged.

A deployment restarts the API: a few seconds without service. To deploy again by hand (after changing the env file,
for instance): **Actions → CI → Run workflow** on `main`. CI runs again, then deploys.

**Rollback**: revert the faulty change on `main` through a pull request; the deployment follows. The database is not
rolled back: migrations only go forward, so a migration that drops data needs a backup first.

## First setup of the server (once)

### 1. Server (owner of the server)

- Linux with Docker Engine and its Compose plugin, `rsync` and `curl`. 2 GB of RAM: the API image is built there.
- A user for deployments, member of the `docker` group (`sudo usermod -aG docker <user>`).
- A fixed public address (Elastic IP) and the DuckDNS subdomain pointing to it.
- Firewall (security group): 80 and 443 open to everyone, 22 for SSH.
- The web directory, writable by the deployment user:
  `sudo mkdir -p /var/www/epimobility && sudo chown <user>: /var/www/epimobility`.

### 2. nginx (owner of the server)

The configuration lives in `deploy/nginx/`. Whatever its details, it must keep what the API relies on:

```nginx
server {
    listen 443 ssl;
    server_name <subdomain>.duckdns.org;
    # ssl_certificate lines: added by certbot (sudo certbot --nginx -d <subdomain>.duckdns.org)

    location ~ ^/(api|docs|openapi\.json) {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-For $remote_addr;  # replace, never $proxy_add_x_forwarded_for
    }

    location / {
        root /var/www/epimobility;
        try_files $uri /index.html;  # the web app handles its own routes
    }
}
```

Plus a `listen 80` server that redirects to HTTPS (certbot adds it). Two points matter:

- **HTTPS is required**: in production the session cookie is `Secure`, so signing in on the web app fails over HTTP.
- **`X-Forwarded-For` must be replaced, not appended to.** The API limits failed logins per client address and takes
  that address from this header. With `$proxy_add_x_forwarded_for`, a client can put any address in front of its own
  and never get blocked (checked: 7 failed attempts in a row, then a successful login).

### 3. Secrets of the application (on the server, as the deployment user)

```bash
umask 077
printf 'POSTGRES_PASSWORD=%s\nDEMO_PASSWORD=%s\n' "$(openssl rand -hex 24)" '<password of the demo accounts>' > ~/epimobility.env
```

- `POSTGRES_PASSWORD`: hexadecimal only, because it goes into a connection URL. Set it before the first start and never
  change it: PostgreSQL keeps the password it was created with.
- `DEMO_PASSWORD`: password of the demo accounts (`admin@exemple.test`, `etudiant1@exemple.test`…) in production.
  Share it with the team privately, never in the repository.

### 4. Secrets of the pipeline (owner of the GitHub repository)

A key used only by the `deploy` job:

```bash
ssh-keygen -t ed25519 -f epimobility-deploy -N "" -C "epimobility deploy"
```

Add `epimobility-deploy.pub` to `~/.ssh/authorized_keys` of the deployment user on the server, then these repository
secrets (**Settings → Secrets and variables → Actions**; on a personal repository, only its owner can):

| Secret | Value |
|---|---|
| `DEPLOY_HOST` | public address of the server |
| `DEPLOY_USER` | deployment user |
| `DEPLOY_SSH_KEY` | content of `epimobility-deploy` (the private key) |
| `DEPLOY_KNOWN_HOSTS` | output of `ssh-keyscan <public address>` |

Then delete the local copy of the private key.

## Day-to-day commands (on the server)

The Compose file needs the env file for every command, so define a shortcut once:

```bash
alias epi='docker compose -f ~/epimobility/deploy/docker-compose.yml --env-file ~/epimobility.env'
epi ps                                        # state of PostgreSQL and the API
epi logs --tail 100 api                       # API logs
epi exec db psql -U epimobility -d epimobility  # SQL shell on the production database
```

## Not done yet

- **Database backups**: a nightly `pg_dump`, copied off the server. Until then, the data created in production
  (configurations, runs, changed wishes) exists only on the server's disk.
