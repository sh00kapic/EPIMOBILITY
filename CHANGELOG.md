# Changelog

Notable changes to this project are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions: [semver](https://semver.org/).

## [Unreleased]

### Added

- Monorepo: `apps/`, `packages/`, `docs/`, scripts `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm bench`.
- Pre-commit hooks (format, lint, secrets) and Conventional Commits check, locally and in CI.
- Matching engine (`packages/engine`): JSON rules configurable without code, Gale-Shapley and Boston,
  automatic stability check, per-wish explanations, benchmark.
- Gale-Shapley written with students and universities (`student_pool.py`, `models/`), each university with its own
  number of seats. The API and the benchmark use it; the assignments are the same as before.
- Reproducible generator of fictional students and stress scenarios (`packages/generator`).
- QS Asia ranking export, Wikidata suggestions and credited Wikimedia campus photos (`scraping-test/`).
- Proof-of-concept API (`apps/api`): cookie and Bearer sessions, student and admin roles, catalogue, wishes,
  versioned configurations, runs, publication, explained result, replay, what-if comparison.
- API: `PUT /api/admin/students/attributes` imports the student values used by the criteria the administration adds
  (absences, personal project…), for the whole cohort in one request.
- Deployment to the production server on every merge to `main` (`deploy/docker-compose.yml`, last job
  of CI), documented in `docs/technical/operations.md` and ADR-0008.
- API reference for web and mobile developers (`docs/technical/api.md`): sign-in, errors, every route with a real
  example, how to display a result, routes not built yet.
- User documentation: glossary and frequently asked questions for students and administrators (`docs/user/`).
- Unit, functional and end-to-end tests; CI (`ci.yml`) with Docker build and PostgreSQL.
- Docker Compose: database and API in one command, demo dataset loaded at startup.
- CI: dependency licence check and secret scan across the full history; Dependabot.
- Ruff: PEP 8 rules completed (`W`, `N`) and line length checked at 120 characters.
- Wishes deadline set by the admin (`PUT /api/admin/settings`): wishes close at that date, and
  `GET /api/me/wishes` returns it with an `open` flag.
- Database migrations (Alembic), applied by the API at startup: the schema of a deployed database can change without
  losing its data. A database created before migrations is adopted as it is.

### Fixed

- API: starting a run with a seed below 0 or above 2147483647 is rejected with a 422 naming `seed`; it used to
  answer 500 on PostgreSQL, whose integer column cannot hold the value.
- Publication: a wish changed after a run used to be accepted, then ignored by that run once published; the
  student saw a result explained with their old wishes. Only a run computed after the wishes deadline can now be
  published (not a replay, which reuses the original wishes).
- API: after the database closed its connections (Neon does it when it suspends an idle database), the next request
  answered 500. Each pooled connection is now checked before use and replaced if the server closed it.
- Rule configurations: a malformed configuration (wrong shape or type, constant that cannot be compared,
  non-finite number) is rejected with a 422 listing every error and is never stored. It used to end in a 500, at
  creation or at every run on the stored configuration.
- Rules engine: a text attribute used by a rule that needs a number stops the run with a 422 naming the student; it
  used to end in a 500.
- Rules engine: CEFR levels given in a list (`"op": "in", "value": ["C1", "C2"]`) are compared like single levels
  and explained in letters; they were silently ignored. `ENGINE_VERSION` becomes 1.0.1.
