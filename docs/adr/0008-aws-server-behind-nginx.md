# ADR-0008 — Production on an AWS server behind nginx, deployed over SSH

Status: accepted · Date: 2026-12-08 · Replaces the Fly.io + Neon choice of `architecture.md` §3

## Context
The project brief requires that every merge to the main branch updates an online environment. The team decided on
2026-12-08 to host the platform on an AWS server provided by one of its members, with a DuckDNS subdomain and nginx,
deployed by 2026-12-13. The owner of the server sets up DNS and nginx; the deployment pipeline is part of CI/CD.

## Options
1. **Fly.io + Neon** (the earlier plan): managed hosting and database, but two outside accounts, and Fly.io's free
   plan changed in November 2026.
2. **AWS server, Docker Compose, deployment over SSH from GitHub Actions**: the code is copied to the server, the image
   is built there, `docker compose up --wait` restarts the services.
3. **Same, with an image registry** (GitHub Container Registry): the image is built in CI and pulled by the server.
   The server builds nothing, but it needs a registry token or a public package.

## Decision
Option 2. PostgreSQL runs in a container on the same server, with a Docker volume. nginx (HTTPS with Let's Encrypt)
runs on the server itself and is maintained by the owner of the server; its configuration is versioned in
`deploy/nginx/`. The API listens on `127.0.0.1:8000` only. Setup and commands: `docs/technical/operations.md`.

## Consequences
- `+` One server and one Compose file close to the one used locally; no registry.
- `+` Few secrets: four for SSH in GitHub, and an env file on the server for the application.
- `−` No managed backups: a nightly `pg_dump` copied off the server has to be set up.
- `−` The image is built on the server, which needs about 2 GB of RAM.
- `−` One instance: migrations at startup are safe, but each deployment interrupts the API for a few seconds. With
  several instances, run the migrations in a separate deployment step first.
