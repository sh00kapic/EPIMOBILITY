# EpiMobility web app

The React app uses the same FastAPI backend as the mobile app. The backend generates fictional universities and students on first start. The six illustrations represent continents, not the locations of individual campuses.

## Start locally

Install Node.js 22.12 or newer and uv. Open two terminals at the repository root.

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
