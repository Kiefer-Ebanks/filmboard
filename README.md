# FilmBoard

Plan a film or short story from the first idea to the finished script.
FilmBoard runs in the browser on desktop and installs to your phone's home screen as an app (a PWA).
It is **local-first**: everything saves on your device straight away, works with no signal, and syncs to the cloud when you're online.

## Run it locally

```bash
npm install
npm run dev
```

Then open the address Vite prints (usually http://localhost:5173).
Until you connect Supabase (below), the app runs in "this device only" mode: everything works, nothing syncs.

## Scripts

| Command           | What it does                                          |
| ----------------- | ----------------------------------------------------- |
| `npm run dev`     | Starts the dev server with live reload                |
| `npm run build`   | Type-checks and builds the app into `dist/`           |
| `npm run preview` | Serves the built `dist/` folder to try it out         |
| `npm test`        | Runs the automated tests                              |
| `npm run lint`    | Checks the code for common mistakes                   |
| `npm run icons`   | Regenerates every app icon from `public/logo.svg`     |

## How the code is organised

```
src/
  main.tsx              starts the app
  App.tsx               which screen shows for which URL
  index.css             design tokens (colours, fonts, spacing) and all styles
  auth/                 login state and the guard that keeps pages behind login
  components/           small reusable pieces (icons, doodle background, sync badge)
  data/                 the on-device database, the outbox and sync
  layout/               the app shell: top bar, phone tab bar, desktop sidebar
  lib/supabase.ts       the connection to Supabase
  pages/                one file per screen
supabase/migrations/    the cloud database's tables and security rules (SQL)
.github/workflows/      the daily job that keeps Supabase awake
```

How saving works: a screen calls a function in `src/data/` (like `createIdea`), which saves the record on the device and adds an entry to the **outbox**. `SyncProvider` notices and, when online, `sync.ts` sends the outbox to Supabase and pulls changes made on your other devices. If two devices edited the same thing offline, the newer edit wins.

## One-time setup: Supabase (database and login)

Supabase is free and needs no server of your own.

1. Sign up at [supabase.com](https://supabase.com) and create a **new project** (any name, e.g. `filmboard`; pick the region nearest you; save the database password somewhere safe).
2. **Create the tables.** In the project, open **SQL Editor**, click **New query**, paste the whole of the first file in `supabase/migrations/`, and press **Run**. Then do the same for each following file, in filename order.
3. **Turn off public sign-ups**, so only you can have an account: **Authentication > Sign In / Providers > Email**, keep Email enabled, and switch **off** "Allow new users to sign up".
4. **Create your account:** **Authentication > Users > Add user > Create new user**, enter your email and a password, and tick **Auto Confirm User**.
5. **Allow the app's addresses** for password-reset emails: **Authentication > URL Configuration**. Set **Site URL** to your Vercel address (step below) and add `http://localhost:5173/**` under **Redirect URLs**.
6. **Copy the two settings into the app.** Copy `.env.example` to a new file named `.env.local` and fill in:
   - `VITE_SUPABASE_URL`: **Project Settings > Data API > Project URL**
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: **Project Settings > API Keys**, the **publishable** key (`sb_publishable_...`)

   Restart `npm run dev` and sign in.

### About keys

Only the **publishable** key goes in the app. It is meant to be public: the security rules in the SQL file (Row Level Security) mean it can only ever read or change the rows of whoever is logged in.
Never put the **secret** key (`sb_secret_...`) or the old `service_role` key in this app or in git. `.env.local` is already ignored by git.

## Updating the database for a new phase

Some phases add a new file to `supabase/migrations/`. Run it in the Supabase SQL Editor (paste it and press Run) **before** merging that phase into `main`, because merging puts the new app live straight away and the new app expects the new tables. Migrations only add things, so running one early never breaks the live app.

| File | Phase | Adds |
| ---- | ----- | ---- |
| `20261220000000_ideas.sql` | 0 | ideas table, sync helpers, security rules |
| `20261222000000_phase1_premise_beats_notes.sql` | 1 | premise fields, pin and archive on ideas; beats; notes |
| `20261222010000_purge_deleted_rows.sql` | 1 | daily job that permanently removes deleted rows after 30 days |
| `20261222020000_idea_template.sql` | 1 | remembers which roadmap template each idea uses |
| `20261224000000_phase2_events_moodboards.sql` | 2 | timeline events, mood boards and their pictures; clean-up job covers them |
| `20261224010000_event_side.sql` | 2 | which side of the timeline's line each event sits on |
| `20261224020000_phase3_cast_relationships.sql` | 3 | characters, who's in each event, relationship lines and their changes |
| `20261224030000_phase4_scenes.sql` | 4 | scenes, locations, threads (subplots) and scene pictures; threads on events |
| `20261224040000_phase5_scripts.sql` | 5 | scene drafts (screenplay lines or prose), and which draft counts |
| `20261224050000_phase6_revisions.sql` | 6 | snapshots of drafts, and revision notes |
| `20261224060000_phase7_production.sql` | 7 | shot lists with storyboard frames, props, and the props each scene needs |
| `20261224070000_shot_names.sql` | 7 | your own names for shots |

## One-time setup: Vercel (hosting)

1. Sign in at [vercel.com](https://vercel.com) with GitHub and click **Add New > Project**, then import this repo. Vercel detects Vite by itself.
2. Before deploying, open **Environment Variables** and add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` with the same values as `.env.local`.
3. Deploy. Every pull request also gets its own preview link you can open on your phone.

`vercel.json` holds the hosting settings:

- **rewrites**: any URL without a file extension (like `/ideas/abc/timeline`) serves `index.html`, so React Router can show the right screen when you open a link directly.
- **headers**: `sw.js` (the service worker) is never cached by the browser, so new versions are picked up straight away; the manifest is sent with its proper content type.

## Keeping the free Supabase project awake

Supabase pauses free projects after 7 days without activity. `.github/workflows/keep-supabase-awake.yml` pings it once a day.
Add two secrets in GitHub (**Settings > Secrets and variables > Actions > New repository secret**): `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. You can test it from the **Actions** tab with **Run workflow**.
If a project ever does pause, resume it from the Supabase dashboard; nothing is lost.

## Installing on your phone

- **iPhone:** open the site in Safari, tap **Share**, then **Add to Home Screen**. Install it rather than using a Safari tab: Safari may clear a website's saved data if you don't visit it for a while, and installed apps are far less likely to be cleared. Once synced, your work is also safe in Supabase.
- **Android:** in Chrome, open the ⋮ menu and tap **Install app**.
- **Desktop:** in Chrome or Edge, click the install icon in the address bar; in Safari on a Mac, **File > Add to Dock**.
