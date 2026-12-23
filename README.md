# ROSE Event Hub

ROSE Event Hub is a booking system for free events with limited places. Leaders share their own links, and the site works in English and Malay. It is the Northumbria RR2 group project for Challenge 5.

ROSE's fear of overpromotion can lead to under-promotion and then to poor attendance at events, because ROSE is unsure how much to promote their events. The platform is designed for women from low-income communities in Malaysia, community leaders, and ROSE staff: women can discover and book events, community leaders can share promoted events and track their sign-ups, and ROSE staff can create events, manage bookings and attendance, monitor promotion, and communicate with participants.

It is built with Next.js 16 (App Router, Cache Components), Supabase (Postgres, Auth, Row Level Security, pg_cron), next-intl, Tailwind CSS 4 and shadcn/ui.

## Quick Links

- [GitHub repository](https://github.com/Team-RR2-Event-Management/ROSE-Event-Hub)
- Live site: https://rose-event-hub.vercel.app (deployed on Vercel from `main`; every merge to `main` goes live)

## Test Login Details

Ask the team for the test logins. Never write a password in this file: the repository is shared.

| Role   | Email | Password | Where to log in    |
| ------ | ----- | -------- | ------------------ |
| Staff  |       |          | `/en/staff/login`  |
| Leader |       |          | `/en/leader/login` |

## What to Try

- Book a place as a woman, and confirm the booking.
- Switch the Event Hub to Malay and check that the booking and navigation remain easy to use.
- Log in as staff and watch an event fill up through new bookings and attendance information.
- Log in as a leader and view the promotion status and sign-ups for promoted events.

## Setup

You need **Node.js 24**.

```bash
npm ci
cp .env.example .env.local      # then fill in the keys (see below)
npx playwright install chromium # once, for the browser tests
npm run dev                     # http://localhost:3000 redirects to /en
```

Get the keys from the Supabase dashboard (Project Settings → API Keys) and put them in `.env.local`:

| Variable                               | Where it can be used                                                        |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Browser and server                                                          |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser and server                                                          |
| `SUPABASE_SECRET_KEY`                  | **Server only.** Never give it a `NEXT_PUBLIC_` prefix, and never commit it |

Optional server-only email settings:

| Variable         | Purpose                                                              |
| ---------------- | -------------------------------------------------------------------- |
| `RESEND_API_KEY` | Enables email sending with Resend; leave empty to log skipped emails |
| `EMAIL_FROM`     | Verified sender address and display name used for outgoing emails    |
| `APP_URL`        | Public app URL used to build email and action links                  |

For browser tests against a real Supabase project, also set `E2E_STAFF_EMAIL` and `E2E_STAFF_PASSWORD`. Set `E2E_REMINDERS` separately to run the deployed reminder-function test.

## Scripts

| Command                                   | What it does                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run dev`                             | Development server                                                                         |
| `npm run build` / `npm start`             | Production build and server                                                                |
| `npm run lint`                            | ESLint                                                                                     |
| `npm run format` / `npm run format:check` | Format with Prettier, or check that files are formatted                                    |
| `npm run typecheck`                       | Generates Next.js route types, then runs `tsc`                                             |
| `npm test`                                | Unit tests (Vitest, `tests/unit`)                                                          |
| `npm run test:e2e`                        | Browser tests (Playwright, `tests/e2e`). Builds and starts the app on port 3100            |
| `npm run db:types`                        | Regenerates `lib/supabase/database.types.ts` from the linked Supabase project              |
| `npm run seed`                            | Replaces the test seed data (`[Seed] ` events, seed leaders, ~40 bookings); no emails sent |
| `npm run seed:clear`                      | Removes the test seed data and nothing else                                                |

CI (`.github/workflows/ci.yml`) runs lint, format check, type check and unit tests on pushes and pull requests. The Playwright job also builds and serves the app on port 3100 before running browser tests.

## Folders

```
app/[locale]/           every page, under /en/... or /ms/...
  (public)/             event booking, booking management, screening and public information
  leader/               login, event booking, signups, share kits and leader stats
  staff/                dashboard, event management, leaders, notifications and attendance
app/global-not-found.tsx 404 for paths proxy.ts skips (/api, files); other unknown URLs get a translated 404
i18n/                   locale routing, request config, Link/redirect helpers
messages/en.json, ms.json  all text the user sees
lib/supabase/           Supabase clients (browser, server, admin) and session refresh
proxy.ts                runs on every request: session refresh + locale routing
supabase/migrations/    database schema (run in filename order)
supabase/functions/     scheduled reminder Edge Function
emails/                 React Email templates
tests/unit, tests/e2e   Vitest and Playwright tests
```

## Rules

**Languages**

- Put every piece of text the user sees in **both** `messages/en.json` and `messages/ms.json`. A unit test fails if their keys differ.
- Use `Link`, `redirect`, `useRouter` and `usePathname` from `@/i18n/navigation`, not from `next/link` or `next/navigation`. These keep the current language.
- In Server Actions and Route Handlers, pass the locale explicitly: `getTranslations({ locale, namespace: "Booking" })`. The automatic locale lookup only works in Server Components.

**Supabase**

| Client                  | Use it in                                         | Access rules                                                                                                                                                                                |
| ----------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@/lib/supabase/client` | Client Components                                 | The user's access rules apply                                                                                                                                                               |
| `@/lib/supabase/server` | Server Components, Server Actions, Route Handlers | The logged-in user's access rules apply                                                                                                                                                     |
| `@/lib/supabase/admin`  | Server code only                                  | **Bypasses all access rules.** Only use it for the public booking pages and the booking functions (`book_slot`, `cancel_booking`, …), after validating input and checking the caller's role |

Other Supabase rules:

- Check who is logged in with `supabase.auth.getClaims()`. Never use `getSession()` on the server.

**Cache Components**

- Any component that reads cookies (including `lib/supabase/server.ts`) or reads `headers()` must be wrapped in `<Suspense>`. Otherwise the build fails with "uncached data outside of `<Suspense>`".

**Next.js 16**

- APIs differ from older tutorials. For example, `middleware.ts` is now `proxy.ts`. Check the docs in `node_modules/next/dist/docs/`.

## Database

The schema lives in `supabase/migrations/`. To apply it to a project, run each file in the Supabase SQL Editor in filename order.

After any schema change, regenerate the types:

```bash
npx supabase login          # once
npx supabase link --project-ref <ref>   # once
npm run db:types
```

Email and scheduled-reminder setup:

- Set `RESEND_API_KEY`, `EMAIL_FROM` and `APP_URL` as Supabase Edge Function secrets.
- Deploy the reminder function with `npx supabase functions deploy send-reminders --use-api` (`--use-api` builds it on Supabase's side, so Docker isn't needed).
- Apply `20261120000000_reminders_job_and_message_updates.sql`, following its instructions for the project URL and secret-key Vault entries.

## Troubleshooting

- **Type errors that mention deleted files:** stop `npm run dev`, delete the `.next` folder, and try again.
- **A 500 error saying "Missing environment variable …":** create `.env.local` from `.env.example`.
- **"'next' is not recognized":** run `npm ci` first to install the project dependencies.
- **"Events can't be loaded right now":** usually means there is a mistake in a key in `.env.local`; check the Supabase URL, secret and publishable key against the values in the Supabase dashboard.

## Our Team

- **Project Manager: Sean Aditjandra**
- **Lead Developer: Siraj Imran**
- **Lead Designer: James Blair**
- **Lead Cyber Consultant: Mohamed Alkhabbaz**
- **Designer/Developer: Yousef Faraj**
- **Cyber Consultant/Developer: Callum Sharp**
