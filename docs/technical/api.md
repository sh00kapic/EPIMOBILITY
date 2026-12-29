# API reference for web and mobile developers

This page describes the API as it runs on `main` today. Every example below is a real response from the demo dataset.
The web app and the mobile app are two clients of the same API: a wish saved on one appears on the other.

The generated reference is always in sync with the code: <http://localhost:8000/docs> (interactive) and
<http://localhost:8000/openapi.json> (to generate a typed client). This page adds what OpenAPI does not say: how to
sign in, what errors look like, how to display a result, and what is not built yet.

The target design, including routes that do not exist yet, is in [architecture.md §7](architecture.md#7-rest-api).

## Run the API locally

```bash
docker compose up --build    # API at http://localhost:8000/api, PostgreSQL, demo data loaded on first start
docker compose down -v       # stop and delete the data: the next start loads the demo data again
```

Without Docker, from the repository root, the API uses a SQLite file:

```bash
uv sync
uv run uvicorn app.main:app --app-dir apps/api --reload
```

Demo data: 100 universities, 1,000 generated students (seed 42) and the default rule configuration.
Until the real universities are imported, their names are placeholders (`Université fictive 000`).

| Account | Password | Role | Student |
|---|---|---|---|
| `admin@exemple.test` | `demo1234` | admin | none |
| `etudiant1@exemple.test` … `etudiant3@exemple.test` | `demo1234` | student | `S00000` … `S00002` |

The password is the `DEMO_PASSWORD` variable (`.env`); `demo1234` is the development default.

### Base URL

| Client | Base URL |
|---|---|
| Web, in development | `/api`, through the Vite proxy below |
| iOS simulator | `http://localhost:8000/api` |
| Android emulator | `http://10.0.2.2:8000/api` |
| Physical phone on the same Wi-Fi | `http://<computer's LAN address>:8000/api` (without Docker, add `--host 0.0.0.0` to `uvicorn`) |

The API sends no CORS headers: a page served from `localhost:5173` cannot call `localhost:8000` directly. In
development, let Vite forward `/api` so the browser sees a single origin and the session cookie works:

```ts
// apps/web/vite.config.ts
export default defineConfig({
  server: { proxy: { '/api': 'http://localhost:8000' } },
});
```

Native mobile apps are not subject to CORS.

## Authentication

```http
POST /api/auth/login
Content-Type: application/json

{"email": "etudiant1@exemple.test", "password": "demo1234"}
```

```http
HTTP/1.1 200 OK
set-cookie: session=example-session-token; HttpOnly; Max-Age=604800; Path=/; SameSite=lax

{"token": "example-session-token", "role": "student"}
```

The same session works in two ways:

- **Web**: the browser keeps the `session` cookie (HttpOnly, so JavaScript cannot read it; `Secure` in production).
  Call the API with relative URLs (`fetch('/api/me')`): same-origin requests send the cookie by default. Do not store
  the token.
- **Mobile**: store `token` in the Keychain (iOS) or the Keystore (Android) and send it on every request:
  `Authorization: Bearer <token>`.

A session lasts 7 days after the last authenticated request. The email is case-insensitive.

| Request | Response |
|---|---|
| `POST /api/auth/logout` | `204`, the session is revoked on the server and the cookie deleted |
| `GET /api/me` | `{"email": "etudiant1@exemple.test", "role": "student", "student_id": "S00000"}`; `student_id` is `null` for an admin |

After 5 failed logins in 60 seconds for the same email from the same address, the API answers `429` for one minute,
even with the right password.

## Errors

Every error is JSON with a `detail` field, in one of two shapes:

- **a string**, for business rules: `{"detail": "Wishes are closed: the results are published"}`;
- **a list**, when the request body does not match the expected format (`422` produced by the framework). Each item
  names the field in `loc`:

```json
{"detail": [{"type": "too_short", "loc": ["body", "wishes"], "msg": "List should have at least 5 items after validation, not 4", "input": ["U010", "U003", "U042", "U007"], "ctx": {"field_type": "List", "min_length": 5, "actual_length": 4}}]}
```

The messages are in English and written for developers. Choose the text shown to the user from the status code (and
from `loc` for a form field), as the mobile app does.

| Status | Meaning | What the client does |
|---|---|---|
| `401` | no session, or expired | go to the sign-in screen |
| `403` | signed in with the wrong role | hide the screen: a student never sees admin routes |
| `404` | unknown resource, or result not published yet | see each route |
| `409` | action closed (wishes after publication, publication of a Boston run) | explain why, no retry |
| `422` | invalid input | show the error next to the field |
| `429` | too many failed logins | ask to wait one minute |
| `500` | server error | generic message, retry later |

## Catalogue

Any signed-in user, student or admin.

| Request | Response |
|---|---|
| `GET /api/universities` | list of the 100 universities, sorted by `id` |
| `GET /api/universities?continent=Asie` | only that continent; an unknown value returns `[]` |
| `GET /api/universities/U001` | one university, or `404` `{"detail": "Unknown university"}` |

```json
{"id": "U001", "name": "Université fictive 001", "continent": "Asie", "capacity": 10, "min_gpa": 2.7, "min_cefr": "B2", "attributes": {}}
```

| Field | Type | Content |
|---|---|---|
| `id` | string | stable identifier, used in wishes and results |
| `name` | string | display name |
| `continent` | string | one of `Europe`, `Asie`, `Afrique`, `Amérique du Nord`, `Amérique du Sud`, `Océanie` (exact values, in French, also for the filter) |
| `capacity` | integer | number of seats |
| `min_gpa` | number | minimum GPA, on a 0–4 scale |
| `min_cefr` | string | minimum English level: `A1`, `A2`, `B1`, `B2`, `C1` or `C2` |
| `attributes` | object | extra attributes added by the administration; empty today |

The university page fields (city, country, GPS coordinates, photos, description, cost of living, language of
instruction, practical information) are not in the API yet: see [Not built yet](#not-built-yet). The list is small:
the mobile app can keep a copy for offline use and reload it at launch.

## Wishes (student)

Five universities, in order: index 0 is the first choice.

| Request | Response |
|---|---|
| `GET /api/me/wishes` | `{"wishes": ["U009", "U043", "U004", "U065", "U056"]}` |
| `PUT /api/me/wishes` with `{"wishes": ["U010", "U003", "U042", "U007", "U099"]}` | `200`, the saved list |

`PUT` replaces the whole list in one step. The server checks it:

| Case | Response |
|---|---|
| not exactly 5 items | `422`, list shape, `type` `too_short` or `too_long` |
| the same university twice | `422`, list shape, `msg` `Value error, the 5 wishes must be distinct` |
| an unknown `id` | `422`, string shape: `Unknown universities: ['NOPE']` |
| results already published | `409` `Wishes are closed: the results are published` |
| called with an admin session | `403` |

There is no student identifier in any route: the session decides whose wishes are read or written. The server keeps
the only copy, and the last save wins: reload the list when the screen opens.

## Result (student)

`GET /api/me/result` answers `404` `{"detail": "No published result"}` until the administration publishes a run.
Then:

```json
{
  "run_id": 1,
  "university_id": "U073",
  "rank": 5,
  "explanation": [
    {"rank": 1, "university": "U000", "score": 56.011, "status": "rejected", "cutoff": 56.586},
    {"rank": 2, "university": "U072", "score": 56.011, "status": "rejected", "cutoff": 61.776},
    {"rank": 3, "university": "U075", "score": 56.011, "status": "ineligible", "failed": [
      {"key": "gpa", "value": 2.41, "op": ">=", "threshold": 2.7, "ref": "min_gpa"},
      {"key": "english_cefr", "value": "B1", "op": ">=", "threshold": "B2", "ref": "min_cefr"}
    ]},
    {"rank": 4, "university": "U067", "score": 56.011, "status": "rejected", "cutoff": 56.939},
    {"rank": 5, "university": "U073", "score": 56.011, "status": "assigned", "cutoff": 54.549}
  ]
}
```

`university_id` and `rank` are `null` when the student gets no seat. `explanation` has one entry per wish, in the
student's order. `university` is an `id`: take the name from the catalogue.

| `status` | Meaning | Extra field |
|---|---|---|
| `assigned` | the student got this wish | `cutoff`: lowest score admitted there |
| `rejected` | eligible, but the seats went to students ranked higher | `cutoff`: lowest score admitted there; `null` if the university had no seat open |
| `ineligible` | at least one threshold not met | `failed`: one item per threshold not met |
| `not_considered` | ranked after the assigned wish, so never examined | none |

`score` is the student's score for that university (out of 100 with the default configuration). A `rejected` wish
always has `score` ≤ `cutoff`; when they are equal, the tie-break rules of the configuration (by default GPA, then
English, then a draw) went against the student.

Each item of `failed` reads as "`key` `value` should be `op` `threshold`": `gpa` 2.41 should be ≥ 2.7. `ref` is the
university attribute holding the threshold, or `null` for a threshold set in the configuration. English levels are
given as letters (`B1`).

This answers "why this wish and not the previous one?". For the example above, the screen can say: *wishes 1, 2 and 4
were full with students who scored higher (you: 56.0; last admitted: 56.6, 61.8 and 56.9); wish 3 asks for a GPA of
2.7 and English B2 (you: 2.41 and B1); you got your wish 5.*

## Administration

Admin role only; a student session gets `403`.

### Rule configurations

| Request | Response |
|---|---|
| `GET /api/admin/configs` | `[{"id": "0105de869c445535", "name": "Default configuration", "config": {…}}]` |
| `POST /api/admin/configs` with a configuration | `201` `{"id": "541b214856f1ecd4", "name": "GPA only"}` |

The configuration format (criteria, thresholds, bonuses, tie-breaks, per-university overrides) is described with an
annotated example in [architecture.md §5.1](architecture.md#51-configuration-format-valid-annotated-example).

A configuration is never modified: its `id` is computed from its content. Sending the same rules again, even under
another `name`, returns `200` with the existing version and its first name. An invalid configuration returns `422`
with every error in one string, separated by `; `:

```json
{"detail": "invalid configuration: criteria[0]: unknown key 'gpaa' (built-in: ['associative', 'english_cefr', 'english_pct', 'english_score', 'gpa', 'lottery'], attributes: []); criteria[0]: numeric 'weight' required; criteria[0]: 'min' < 'max' required; eliminatory[0]: unknown op '~'; eliminatory[0]: exactly one of 'ref' or 'value'"}
```

Most errors start with the path of the faulty entry (`criteria[0]`), which lets the form point at it.

### Student attributes

A rule can use a value the platform does not know yet (absences, personal project, campus…). Import the values first,
then create the configuration that uses them: a key that no student has is rejected.

```http
PUT /api/admin/students/attributes
{"S00001": {"absences": 2, "personal_project": true}, "S00002": {"absences": 12}}
```

The response is `200` `{"updated": 2}`, the number of students in the request. A value is a number, a text or
`true`/`false`. The attributes named are added or replaced; the other attributes and the other students do not change.

One error and nothing is saved. The `422` lists every error in one string, separated by `; `:

```json
{"detail": "invalid attributes: 'S99999': unknown student; 'S00001'.'gpa': reserved name; 'S00002'.'absences': number, text or true/false required"}
```

The reserved names are those the rules already use: `gpa`, `english_score`, `english_pct`, `english_cefr`,
`associative` and `lottery`.

Two traps to show in the admin screen:

- a student **without** the value gets 0 points for a criterion, but is **ineligible** everywhere for a threshold,
  unless the rule sets `default`;
- a text only works with `==`, `!=` and `in`. With any other rule, starting a run returns `422` and names the student.

### Runs

| Request | Response |
|---|---|
| `POST /api/admin/runs` with `{"config_id": "0105de869c445535", "algorithm": "gale_shapley", "seed": 7}` | `201`, the run |
| `GET /api/admin/runs` | every run, newest first |
| `GET /api/admin/runs/1` | one run, or `404` `{"detail": "Unknown run"}` |
| `GET /api/admin/runs/1/compare/2` | what-if mode: both runs and the students whose assignment differs |
| `POST /api/admin/runs/1/replay` | `201`, a new run computed from the data saved with run 1 |
| `POST /api/admin/runs/1/publish` | `200`, the run with `published_at` set |

`algorithm` is `gale_shapley` or `boston`. `seed` is optional: without it the server draws one and saves it. The call
returns when the run is finished: about 0.1 s on the demo data, locally.

```json
{
  "id": 1, "config_id": "0105de869c445535", "algorithm": "gale_shapley", "seed": 7, "engine_version": "1.0.1",
  "input_hash": "4ee0d6b719ed0a6b", "output_hash": "945db1755a4e4f5e",
  "metrics": {
    "algorithm": "gale_shapley", "students": 1000, "assigned": 822, "pct_first": 63.0, "pct_unassigned": 17.8,
    "mean_rank": 1.391, "rank_hist": {"1": 630, "2": 111, "3": 44, "4": 26, "5": 11}, "blocking_pairs": 0,
    "fill_rate": 73.7, "violations": []
  },
  "duration_ms": 16.81, "created_at": "2026-12-08T16:10:19.143573", "published_at": null, "replay_of": null
}
```

| Metric | Meaning |
|---|---|
| `assigned` | students who got a seat |
| `pct_first` | % of all students who got their first wish |
| `pct_unassigned` | % of all students without a seat |
| `mean_rank` | average rank of the wish obtained, among assigned students (1 = first wish) |
| `rank_hist` | number of students per wish rank obtained; the keys are strings |
| `blocking_pairs` | 0 means the assignment is stable; Boston usually has some |
| `fill_rate` | % of all seats filled |
| `violations` | consistency checks of the engine; always empty, anything else is a bug to report |

Dates are in UTC, without a time zone suffix. In JavaScript, `new Date("2026-12-08T16:10:19.143573")` reads them as
local time: add the `Z` first (`new Date(value + "Z")`).

**Compare** returns `{"a": <run>, "b": <run>, "moved": [{"student_id": "S00010", "a": "U073", "b": "U000"}, …]}`.
In `moved`, `a` and `b` are the universities obtained in each run, `null` when the student has none.

**Replay** returns `{"run": <new run>, "identical": true, "engine_version": {"original": "1.0.1", "current": "1.0.1"}}`.
The new run has `replay_of` set to the original. `identical` is `false` only if the engine changed in between.

**Publish** makes this run the result every student sees, and closes wishes for good. Only a `gale_shapley` run can be
published: a `boston` run returns `409`. Publishing another run later replaces the result.

## Not built yet

These routes and fields are planned in [architecture.md §7](architecture.md#7-rest-api) but do not exist. Ask before
building a screen that depends on one of them, so it is built first.

| Missing | Screen that needs it |
|---|---|
| University page fields: city, country, GPS coordinates, photos with credits, description, cost of living, language of instruction, practical information | university page, map |
| Catalogue filters other than `continent`: country, language, English level, cost of living, text search | map and list filters |
| `ETag` and `304` on the catalogue | offline catalogue refresh |
| A wishes deadline set by the administration | wishes screen (see the limitation below) |
| Device registration for the push notification at publication | mobile notification |
| `GET /api/admin/stats` (demand per university, distributions) | admin dashboard |
| Admin management of students, universities and settings | admin back office |
| Export of a run's assignments | admin run page |
| Errors in one format, with a field for each error | every form |

## Known limitations

- **Wishes saved between a run and its publication are ignored by that run.** The run uses the wishes as they were
  when it was computed. A student who changes their list afterwards gets `200`, then sees a result explained with
  their old list. The wishes deadline above will close this gap.
- University names are placeholders until the real data is imported.
- Continent values are in French, while the rest of the API is in English.
