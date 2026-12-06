# Classroom server (Cloudflare Worker + D1) The [Aggregate Report Planner](https://github.com/randomthingsonlineatsk-cloud/aggregate-report-planner) uses `arp_` tables under `/arp/v1` (assignments are its missions M1, P1, P2, B1, B2 and D1; a submission is the compressed mission work, which the instructor re-scores in their own browser).

Classroom mode for the eCTD Dossier Builder, shared with the
[Variations Classifier](https://github.com/randomthingsonlineatsk-cloud/variations-classifier). The app itself stays a static site; only classroom
mode talks to this small API. Instructors create a class and share a join code; students join,
start assigned missions, and submit their project files; instructors see scores and validation
results, re-score each submission in their own browser, comment, and see a leaderboard.
Optional deadline reminders go out by email through Brevo.

Tables are prefixed `ectd_` and every route sits under `/ectd/v1`. Assignments are the builder's missions 1 to 37, including the Module 2 Summary Writer missions 26 to 37 (added in November 2026 with no server change: the routes accept mission numbers up to 99). The Variations Classifier
uses the same Worker and database with `vc_` tables and routes under `/vc/v1` (set by `VC_PREFIX`
and `VC_APP_URL` in `wrangler.toml`). The [Labelling Workbench](https://github.com/randomthingsonlineatsk-cloud/labelling-workbench) uses `lw_` tables under `/lw/v1`, and the
[CDM Query & Edit-Check Console](https://github.com/randomthingsonlineatsk-cloud/cdm-query-console) uses `cdm_` tables under `/cdm/v1` (assignments are its missions M1 to M25; a
submission is the compressed mission project, which the instructor re-scores in their own browser), and the [SDTM Mapping Trainer](https://github.com/randomthingsonlineatsk-cloud/sdtm-mapping-trainer) uses `sdtm_` tables under `/sdtm/v1` (assignments are its missions S1 to S47, at a guided, standard or expert level; a submission is likewise the compressed mission project), and the [Protocol Builder](https://github.com/randomthingsonlineatsk-cloud/protocol-builder) uses `pb_` tables under `/pb/v1` (assignments are its missions M1 to M21, M16 to M21 being Investigator's Brochure missions; a submission is the compressed mission project), and the [Plain Language Lab](https://github.com/randomthingsonlineatsk-cloud/plain-language-lab) uses `pl_` tables under `/pl/v1` (assignments are its missions PL1 to PL19; a submission is the compressed mission project). The apps never see each other's classes or keys; in the
Variations Classifier a submission is the student's mission case, which the instructor re-scores
in their own browser.

## Deploy with one click (GitHub Actions)

1. Create a Cloudflare API token (My Profile > API Tokens > Create Token) with **Workers Scripts: Edit** and **D1: Edit** permissions, and note your **Account ID** (Workers & Pages overview).
2. In the GitHub repository, open **Settings > Secrets and variables > Actions** and add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (and `BREVO_API_KEY` if you want email reminders).
3. Open **Actions > Deploy classroom server > Run workflow**.

The workflow creates the D1 database if it does not exist, creates the tables, deploys the Worker, then rebuilds the site with the classroom server built in and publishes it to GitHub Pages. The run summary shows the API address.

## Deploy by hand

You need a Cloudflare account (the free plan is enough) and Node.js 18 or newer.

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create ectd-classroom        # copy the database_id it prints into wrangler.toml
npm run db:remote                             # creates the tables
npx wrangler deploy                           # prints https://ectd-classroom.<you>.workers.dev
```

The API address to give the app is the Worker URL plus `/ectd/v1`, for example
`https://ectd-classroom.<you>.workers.dev/ectd/v1` (and `/vc/v1`, `/lw/v1`, `/cdm/v1`, `/sdtm/v1`, `/pb/v1`, `/pl/v1`, `/cs/v1` and `/rg/v1` for the other apps). Either enter it on the app's Classroom page,
or build the app with it baked in:

```bash
VITE_CLASSROOM_API=https://ectd-classroom.<you>.workers.dev/ectd/v1 npm run build
```

`ALLOWED_ORIGINS` in `wrangler.toml` lists the sites allowed to call the API (localhost is always
allowed for development). Add your own Pages address if you host the app elsewhere.

## Email reminders (optional)

Reminders go to students who gave an email address and have not submitted, once per assignment,
when the due date is within `REMINDER_HOURS` (48 by default). The cron trigger runs hourly.

```bash
npx wrangler secret put BREVO_API_KEY
```

Then set `BREVO_SENDER_EMAIL` (a sender verified in Brevo) and, if you like, `BREVO_SENDER_NAME`
in `wrangler.toml`, and deploy again. Without a key, reminders are simply off.

## Security model

- A class key (instructor) and a student key are random 256-bit bearer tokens; the database
  stores only their SHA-256 hashes. The instructor's key is shown once, so download it.
- Students see only their own submissions and comments; the leaderboard shows names and totals.
- Reported scores come from the student's browser. The instructor's "Re-score in this browser"
  runs the app's own scoring on the submitted project file and stores a verified score, which
  the leaderboard prefers.
- Project files are limited to 1.5 MB. Everything in them is fictional training content.

## Develop and test locally

```bash
npm run db:local
npx wrangler dev --local          # http://localhost:8787/ectd/v1
npm test                          # in another terminal
```

## Status page

Open the server's base address (for example https://ectd-classroom.randomthingsonlineatsk.workers.dev/) in a browser to see whether it is running. The page checks the database live and shows, for each app, its health-check link and whether its classroom tables exist. It shows no class or student data.

The page is built from the same app list as the routes (`apps()` in `src/index.js`), so an app added there appears on the page automatically. When adding an app: add its entry to `apps()`, its tables to `schema.sql`, and its prefix and app URL to `wrangler.toml`, then run the "Deploy classroom server" action. The action's last check warns if the page does not report all systems working.
