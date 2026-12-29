# Changelog

Notable changes to this project are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions: [semver](https://semver.org/).

## [Unreleased]

### Added

- Monorepo: `apps/`, `packages/`, `docs/`, scripts `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm bench`.
- Pre-commit hooks (format, lint, secrets) and Conventional Commits check, locally and in CI.
- Matching engine (`packages/engine`): JSON rules configurable without code, Gale-Shapley and Boston,
  automatic stability check, per-wish explanations, benchmark.
- Reproducible generator of fictional students and stress scenarios (`packages/generator`).
- Proof-of-concept API (`apps/api`): cookie and Bearer sessions, student and admin roles, catalogue, wishes,
  versioned configurations, runs, publication, explained result, replay, what-if comparison.
- Deployment to the production server on every merge to `main` (`deploy/docker-compose.yml`, last job
  of CI), documented in `docs/technical/operations.md` and ADR-0008.
- API reference for web and mobile developers (`docs/technical/api.md`): sign-in, errors, every route with a real
  example, how to display a result, routes not built yet.
- Unit, functional and end-to-end tests; CI (`ci.yml`) with Docker build and PostgreSQL.
- Docker Compose: database and API in one command, demo dataset loaded at startup.
- CI: dependency licence check and secret scan across the full history; Dependabot.
- Ruff: PEP 8 rules completed (`W`, `N`) and line length checked at 120 characters.
- Wishes deadline set by the admin (`PUT /api/admin/settings`): wishes close at that date, and
  `GET /api/me/wishes` returns it with an `open` flag.
- Database migrations (Alembic), applied by the API at startup: the schema of a deployed database can change without
  losing its data. A database created before migrations is adopted as it is.

### Fixed

- Publication: a wish changed after a run used to be accepted, then ignored by that run once published; the
  student saw a result explained with their old wishes. Only a run computed after the wishes deadline can now be
  published (not a replay, which reuses the original wishes).
- API: after the database closed its connections (Neon does it when it suspends an idle database), the next request
  answered 500. Each pooled connection is now checked before use and replaced if the server closed it.
- Rule configurations: a malformed configuration (wrong shape or type, constant that cannot be compared,
  non-finite number) is rejected with a 422 listing every error and is never stored. It used to end in a 500, at
  creation or at every run on the stored configuration.
- Rules engine: CEFR levels given in a list (`"op": "in", "value": ["C1", "C2"]`) are compared like single levels
  and explained in letters; they were silently ignored. `ENGINE_VERSION` becomes 1.0.1.
