# EpiMobility web app

The React app uses the same FastAPI backend as the mobile app. The backend generates fictional universities and students on first start. The six illustrations represent continents, not the locations of individual campuses.

## Start locally

Use Node.js 22.22.2+ or 24.15+ and uv. Open two terminals at the repository root.

In the first terminal, start FastAPI with its default SQLite database.

```sh
uv run --frozen uvicorn app.main:app --host 127.0.0.1 --port 8000
```

If you already run the API through Docker Compose on port 8000, skip that step.

In the second terminal, start Vite.

```sh
cd apps/web
npm ci
npm run dev
```

Open [the web app](http://localhost:5173). The **Student** and **Admin** buttons fill in the default demo credentials in development. Choose **Sign in** to continue. If you changed the demo password, enter your own.

## Try both roles

1. As a student, search by university name, ID or region. Use the bookmark to add a university or replace an existing choice.
2. Open **Wishlist**, rank five choices and select **Save wishlist**. Only saved choices survive a reload or sign-out.
3. Sign out from the account menu and sign in as an admin. Choose rules, an algorithm and an optional seed. Select **Run matching**. Try the other algorithm with the same seed to compare the results.
4. **Publish** makes a Gale-Shapley run visible to all students and permanently closes wishlist editing in that database. The result uses the choices from the time of the run. Make a fresh run before publishing if choices have changed.
5. Sign back in as a student and open **Results** to read the decision for each choice.

## Run the web tests

From `apps/web`, run `npm ci` once after installing or updating dependencies. Then choose a command.

| Command | What it does |
| --- | --- |
| `npm test` | Run all web tests once, as GitHub Actions does. |
| `npm run test:watch` | Rerun affected tests when you edit a file. Press `q` to quit. |
| `npm test -- Catalogue` | Run just the catalogue tests. |

Vitest runs the tests in `src/tests`. React Testing Library renders the components in jsdom and lets
tests interact with them through their labels and buttons. The tests replace `fetch` with a local
function that returns sample responses, so they run without FastAPI, Docker or a database.

Start with `Catalogue.test.tsx` to see how to render a component, type a search and check the results.
In `api.test.ts`, the tests call the API helpers directly to check how they handle HTTP responses.

## Find the code

| File in `src/` | Responsibility |
| --- | --- |
| `api.ts` | HTTP requests, response types and errors |
| `App.tsx` | Sign-in, session restoration and account menu |
| `Catalogue.tsx` | Search, filters and university cards |
| `Student.tsx` | Ranked choices, replacements and saving |
| `Results.tsx` | Published placement and explanations |
| `Admin.tsx` | Matching, comparison, replay and publication |
| `RuleEditor.tsx` | Save a new version of scoring weights |
| `index.css` and `App.css` | Shared styles and responsive layouts |

Vite forwards `/api` requests to FastAPI on port 8000. The browser manages the session cookie. For production, serve the contents of `dist/` and route `/api` to FastAPI on the same origin.

Run `npm run lint` and `npm run build` from `apps/web` to check the code and create the production build.
