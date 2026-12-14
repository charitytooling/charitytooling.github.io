# CharityTooling

Phone-first PWA for charity reps to research, contact, and follow up with donors.

- Static SPA hosted on GitHub Pages at `https://charitytooling.com`
- Auth, data, edge functions, and storage on a single Supabase project, shared with CostTooling and other apps (see `docs/multi-app-tenancy.md`)
- Sign-in with Google, an emailed magic link, or a password. A new Google account waits for a super admin's approval; email sign-up is by invite or join code only
- Resend for transactional email and donation receipts
- Web Push (VAPID) for iOS/Android home-screen PWA notifications
- Stripe Connect for card donations (built; no charity has connected an account yet)
- Twilio for calls from the app (built, not switched on: to-do card #7)
- An MCP server for agents at `https://mcp.charitytooling.com/mcp`, a Cloudflare Worker (see `mcp/README.md`)

**What is open, and how to work on this repo without breaking the live site, is in [`to-dos/README.md`](to-dos/README.md).** Read "Notes for any session" there before a first change: a merge to `main` deploys, and the database is production.

Run `npm test` for the offline suites, `npm run lint` for TypeScript and `npm run build` for the site.
See [testing](docs/testing.md), [release review](docs/release-review.md) and [mailbox verification](docs/charity-mailboxes.md).
Run `npm run punch-list` after changing a card.

## Local sponsor walkthrough

Run `npm run preview:meetings` after installing dependencies. Open
[the local walkthrough](http://127.0.0.1:49325/walkthrough) to try meetings, messaging and
receipts with fictional sponsors. See the [review guide](docs/meeting-preview.md) for setup and release checks.

## Tech stack

- React 18 + Vite + TypeScript
- Tailwind CSS, HashRouter (avoids SPA rewrite tricks on GitHub Pages)
- `@tanstack/react-query`, `react-hook-form` + `zod`
- `@supabase/supabase-js`
- `vite-plugin-pwa` with a custom service worker (`src/sw.ts`)
- Edge Functions written in TypeScript on Deno

## Repo layout

```
src/                  # React app
  auth/               # AuthProvider, RequireAuth, the sign-in screen (Google, magic link, password)
  components/         # Layout, BottomNav, TopBar, CharitySwitcher, Tutorial, ConfirmDialog
  lib/                # Supabase client, DB types, and the logic that needs no screen
  routes/             # One file per page: Landing, Ledger, Search, Contact, Update, Calendar,
                      # Me, Metrics, Settings, Admin, and the sign-in and legal pages
  state/              # Lightweight client state hooks (react-query)
  sw.ts               # Custom service worker (precache + push handlers)
supabase/
  migrations/         # Versioned SQL. On the live project each is pasted into the SQL editor: see below
  functions/          # Edge Functions (one folder per function; _shared/ is bundled into each)
  config.toml         # Which functions check for a sign-in (verify_jwt)
mcp/                  # The MCP server: a Cloudflare Worker, deployed apart from the site
scripts/              # Data loaders (BMF, DAF, research findings) and replay checks for the functions
docs/
  multi-app-tenancy.md  # The apps that share this project: what is shared, what is per app, how to add one
to-dos/               # The punch list. Not part of the site build
public/
  CNAME               # charitytooling.com
  icon.svg            # Source icon (SVG)
.github/workflows/    # Pages deploy, on every push to main
```

## Local development

```bash
npm ci
npm run lint                       # tsc, no output files
npm run build                      # the check before a merge
```

`npm run build` rewrites `tsconfig.app.tsbuildinfo` and `tsconfig.node.tsbuildinfo`, which are tracked. Put them back with `git checkout --` before committing.

**There is no test database.** The one Supabase project is production and is shared with other apps. A dev server with a filled-in `.env.local` reads and writes live records:

```bash
cp .env.example .env.local        # fill in VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
npm run dev
```

So day to day a screen is checked against a stand-in with made-up records, and the functions are checked by the replay scripts, which touch nothing live:

```bash
node scripts/phone-replay.mjs          # phone-call and phone-webhook
node scripts/test-sign-in-replay.mjs   # test-sign-in
node scripts/standin-backend.mjs       # the built site on a stand-in backend; how to build for it is at the top of the script
(cd mcp && npm ci && npm test)         # the MCP server, end to end on a stand-in
```

`package.json` still carries scripts for a local Supabase stack (`supabase start`, `supabase db reset`). Nobody works that way today, and whether every migration replays cleanly on an empty database is not known.

## Changing the live system

Three things are deployed apart from each other. `to-dos/README.md` has the full rules.

- **The site.** A merge to `main` builds and deploys it. Ask the owner before merging. Signed-in tabs check for a new version on opening, returning and every 15 minutes while visible. Once downloaded, the app reloads after a minute of inactivity when no edits, calls, dialogs or saves are in progress. Settings → App preferences & help still has a manual reload.
- **The database.** A file under `supabase/migrations/` does nothing until it is pasted whole into the SQL editor in the Supabase dashboard, with the owner's OK. Never `supabase db push`: the project is shared. New screens are written to hide until their tables or columns exist, so a merge before a migration is safe.
- **The functions.** A function runs the code it was last deployed with. Deploy one on the owner's word, from the repo's top folder on an up-to-date `main`: `supabase functions deploy <name> --project-ref <ref>`.
- **The MCP server** is a fourth: `mcp/README.md`, "Switching it on".

## One-time setup

These steps are manual and must be performed by a human with the right credentials.
Numbered roughly in the order you'll need them.

### 1. Supabase project

1. Create a project at https://app.supabase.com (free tier is fine to start).
2. Note the **Project URL** and **anon/publishable key** for client-side use.
3. Note the **service-role key** - it will be set as an Edge Function secret only.
4. In **Auth -> Providers**: ensure **Email** is enabled and **Confirm email** is on.
5. In **Auth -> Settings**: leave **"Allow new users to sign up"** on, and in **Auth -> Providers** turn on **Google**. A new Google sign-in gets an account but is not let into the app until a super admin approves it on Admin > Sign-in requests (see `docs/multi-app-tenancy.md`). Row-level security keeps an unapproved account out of every charity's data. Email sign-up stays closed in the app itself: the sign-in screen never creates an email account.
6. In **Auth -> URL configuration**: add `https://charitytooling.com` and `http://localhost:5173` to **Site URL** and **Redirect URLs**.

### 2. Apply the database schema

This is for a brand-new project only. On the live project a migration goes through the SQL editor, one file at a time: see "Changing the live system".

```bash
supabase link --project-ref <your-ref>
supabase db push                   # applies every file under supabase/migrations/, in order
```

After the migrations run, set the bootstrap email used by `handle_new_user`:

```sql
alter database postgres set app.bootstrap_admin_email = 'you@example.com';  -- your own address
```

(Put your own address in place of `'you@example.com'`. The trigger also has a fallback address hard-coded, the first owner's, so set this before the first account is made.)

When the account with the bootstrap email is first created, it is automatically promoted to `is_super_admin = true`. All other accounts are normal users.

### 3. Custom domain (charitytooling.com)

1. In the GitHub repo: **Settings -> Pages -> Custom domain** = `charitytooling.com`. Enforce HTTPS.
2. At your DNS provider, add these records:
   - `A` `@` -> `185.199.108.153`
   - `A` `@` -> `185.199.109.153`
   - `A` `@` -> `185.199.110.153`
   - `A` `@` -> `185.199.111.153`
   - `AAAA` `@` -> `2606:50c0:8000::153`
   - `AAAA` `@` -> `2606:50c0:8001::153`
   - `AAAA` `@` -> `2606:50c0:8002::153`
   - `AAAA` `@` -> `2606:50c0:8003::153`
3. `public/CNAME` already contains `charitytooling.com` so it ships in the build artifact.

### 4. Resend (transactional email)

1. Create a Resend account and add `charitytooling.com` (or a subdomain like `mail.charitytooling.com`) as a sending domain.
2. Add the SPF, DKIM, and DMARC DNS records Resend gives you, and click "Verify".
3. Create an API key. Store it as a Supabase function secret (see step 6).

### 5. GitHub Actions secrets

Repo **Settings -> Secrets and variables -> Actions**:

| Name | Value |
| --- | --- |
| `VITE_SUPABASE_URL` | Project URL from step 1 |
| `VITE_SUPABASE_ANON_KEY` | Anon/publishable key from step 1 |
| `VITE_VAPID_PUBLIC_KEY` | Generated in Phase 7 (leave empty until then) |

### 6. Supabase Edge Function secrets

```bash
supabase secrets set RESEND_API_KEY=re_...
supabase secrets set RESEND_DEFAULT_FROM=...          # the sender used when a charity has none of its own
supabase secrets set SEND_EMAIL_HOOK_SECRET=...        # signs Supabase Auth's Send Email hook (auth-email)
supabase secrets set RESEND_WEBHOOK_SECRET=whsec_...  # delivery status (email-webhook): docs/email-delivery-status.md
# Phase 7
supabase secrets set VAPID_PUBLIC_KEY=...
supabase secrets set VAPID_PRIVATE_KEY=...
supabase secrets set VAPID_SUBJECT=mailto:you@example.com  # your own contact address
# Phase 8
supabase secrets set STRIPE_SECRET_KEY=sk_...
supabase secrets set STRIPE_CLIENT_ID=ca_...
supabase secrets set STRIPE_WEBHOOK_SECRET=whsec_...
# Calls from the app (to-do card #7): the main account's id and auth token, not an API key
supabase secrets set TWILIO_ACCOUNT_SID=...
supabase secrets set TWILIO_AUTH_TOKEN=...
```

A charity's own "Resend from email" only works once its domain is verified at Resend and the API key may send from it. Until then leave the box empty: with a wrong address every email from that charity is refused, receipts included.

### 7. Deploy the Edge Functions

One command for each, from the repo's top folder on an up-to-date `main`. Whether a function checks for a sign-in comes from `supabase/config.toml`, so no flag is needed.

```bash
supabase functions deploy <name> --project-ref <ref>
```

| Function | What it is for |
| --- | --- |
| `invite-user`, `join-with-code`, `access-requests` | Letting people in: invites, join codes, Google sign-in requests |
| `admin-reset`, `admin-accounts` | A super admin's account actions, for every app on the project |
| `auth-email` | Supabase Auth's Send Email hook: every sign-in email, through Resend |
| `send-email`, `check-link` | The email composer, and the materials library's link check |
| `send-receipt`, `send-payment-instructions`, `send-card-instructions` | Donation receipts (PDF) and how-to-give emails |
| `send-push`, `cron-digest`, `activity-digest` | Push messages, the hourly follow-up digest, the super admin's activity digest |
| `stripe-connect`, `stripe-webhook` | Card donations |
| `calendar-feed` | A rep's follow-ups as a calendar subscription |
| `test-sign-in` | Signing a test account in on a waiting device (to-do card #12) |
| `phone-call`, `phone-webhook` | Calls from the app. **Not deployed**: to-do card #7 has the order |

### 8. Generate VAPID keys (Phase 7)

```bash
npx web-push generate-vapid-keys
```

Put the public key in `VITE_VAPID_PUBLIC_KEY` (GitHub Actions secret) and the private key in `VAPID_PRIVATE_KEY` (Supabase function secret). Set `VAPID_SUBJECT` to a `mailto:` URL you own.

## Build phases

| # | Status | Description |
| --- | --- | --- |
| 0 | done | Vite/React/Tailwind scaffold, PWA, GH Pages deploy |
| 1 | done | Auth, schema, RLS, super-admin bootstrap, Edge Function stubs |
| 2 | done | Admin console: charities, members, invitations |
| 3 | done | Ledger: list, search, manual add, CSV import |
| 4 | done | Contact: detail, notes, follow-ups, send-email |
| 5 | done | Update queue: completeness, autosave |
| 6 | done | Donations + receipts (PDF, Resend) |
| 7 | done | iOS install, Web Push, pg_cron digests |
| 8 | done | Stripe Connect |
| 9 | done | App session tracking + super-admin activity digest emails (Resend, pg_cron) |

"Done" means built and deployed. Much of it has not yet carried real use: no donation has been recorded, no charity has connected Stripe, and no device is subscribed to push. The first real receipt is still to be sent.

Built since the phases, through the to-do cards: Google sign-in with approval, the research backfill and Suggested panel, fit on a sponsor, relationships and the Calendar, "locked in" approaches, charity facts with fill-in wording for the FAQ, call script and emails, the materials library, the meeting link, the new-user tutorial, Users and their charities, the test device sign-in, and the MCP server. What is still open is in [`to-dos/README.md`](to-dos/README.md).

## License

Unlicensed: no license is granted. The repository itself is public, so no real person's details, live record, key or account id belongs in it.
