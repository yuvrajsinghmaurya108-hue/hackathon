# TestPilot AI

An autonomous website QA tester, built by Team 1 for the Mini Hackathon.

Enter a website URL and a testing objective. TestPilot AI explores the site, writes test cases, runs them in a real browser, and shows a QA report with screenshots and suggested fixes.

## Setup

You need Node.js 22.18 or newer (check with `node -v`). Node runs the TypeScript backend directly, so it has no build step.

```
git clone https://github.com/yuvrajsinghmaurya108-hue/hackathon.git
cd hackathon/backend
npm run setup
cd ../frontend
npm install
```

`npm run setup` installs the backend packages and the Chromium browser.

## Run

Use two terminals, both starting in the project folder.

```
cd backend
npm start
```

```
cd frontend
npm run dev
```

Open http://localhost:5173.

## Settings

In `backend`, copy `.env.example` to `.env`, fill in your values, and restart the backend. The app also starts without a `.env` file, in demo mode.

```
cd backend
cp .env.example .env
```

To use accounts, projects and test history, set `DATABASE_URL` and `JWT_SECRET`. Without `DATABASE_URL`, the app runs without login and keeps runs only until the backend restarts.

Everyone who registers is a tester and sees only their own runs. To create an admin, who sees all runs and users, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` and run `npm run create-admin` in `backend`.

## Turn on AI

Without an API key, the app runs in **demo mode**: test cases come from built-in templates, but they still run for real.

To use Gemini, set `GEMINI_API_KEY` in `backend/.env` and restart the backend. The label at the top right changes to "AI connected". Never commit `.env`.

| Setting | Purpose |
|---|---|
| `GEMINI_API_KEY` | Turns on Gemini. |
| `GEMINI_MODEL` | Gemini model to use. If it is busy, the app uses `gemini-3.5-flash-lite`. |
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Used only when there is no Gemini key. |
| `DATABASE_URL` | Neon PostgreSQL connection, for accounts and history. |
| `JWT_SECRET` | Signs logins. At least 32 characters. |
| `ALLOWED_HOSTS` | Approved sites, separated by commas. `*` allows any public site. |
| `SHOW_BROWSER` | `true` shows the browser while tests run. |
| `PORT` | Backend port. If you change it, also change `BACKEND_URL` in `frontend/.env`. |

## Demo

1. Keep the default URL, `https://www.saucedemo.com`, and select **Start AI Testing**. In demo mode, 4 tests pass and 1 fails. The failure is real: Sauce Demo's `problem_user` account has a deliberate bug in the checkout form.
2. Try `https://the-internet.herokuapp.com/broken_images`. The test finds two broken images.
3. Try `http://localhost`. It is refused.

## How it works

1. **Explore:** Playwright opens up to 4 pages and records links, buttons and form fields.
2. **Plan:** the AI returns test cases as JSON, using a fixed list of actions. It never writes code that we run.
3. **Test:** Playwright runs each test in a clean browser session.
4. **Review:** the AI suggests fixes for tests that did not pass.

| Result | Meaning |
|---|---|
| Passed | Every step ran and every check was true. |
| Failed | A check was false, or a page returned an HTTP error. |
| Blocked | A step could not be carried out, so nothing was proved. |

Playwright decides the result, not the AI.

## Project structure

```
backend/
  server.ts             API server
  config.ts             settings
  types.ts              types shared with the frontend
  routes/               login, runs, projects, users
  middleware/auth.ts    login and role checks
  prisma/               database tables and migrations
  scripts/              create the admin
  services/
    runManager.ts       explore, plan, test, review
    explorer.ts         reads pages
    scenarios.ts        test case format and validation
    runner.ts           runs test cases
    urlPolicy.ts        approved sites and private address checks
    safeProxy.ts        applies those checks to all browser traffic
    browser.ts          starts Chromium
    ai/                 Gemini, OpenAI and demo providers, fallback
    auth.ts, db.ts      passwords, login cookie, database client
    runStore.ts         saves and loads runs
  tests/
frontend/src/
  App.tsx, api.ts, styles.css
  pages/                login, register, new test, run, history, projects, users
  components/           form, progress, report
```

Run the backend tests with `npm test` in `backend`. Check types with `npm run typecheck` in either folder.

## Limitations

- Exploration does not log in, so the AI cannot see pages behind a login when it plans tests.
- A failed or blocked test can be caused by a wrong test, not only by a website bug. Check the screenshot.
- One run at a time. Screenshots stay on the computer that ran the test, so other computers show the report without them.
- No CAPTCHA, file upload, or visual design checks.
- Tests can submit forms, so use practice or staging sites.
- With AI on, page content, the objective and failure screenshots are sent to the AI provider. The objective is also saved in `backend/runs`. Use test accounts only.
