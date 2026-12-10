# LicenseGuard Ops

Dashboard and daily job that track regulatory license expiry and escalate reminders (client email + internal Telegram).

## Modes

- **Dummy sandbox** (default with `npm run dev`): in-memory sample data, nothing persists.
- **Live**: when `/api` is reachable (deployed on Vercel), the dashboard asks for `APP_PASSWORD` and reads/writes Neon Postgres.

## Setup (Vercel + Neon)

1. Import this repo in Vercel (framework preset: Vite).
2. Project -> Storage -> add the **Neon** integration. It sets `DATABASE_URL`.
3. Add environment variables (see `.env.example`): `APP_PASSWORD`, `CRON_SECRET`, `DRY_RUN=true`.
4. Create the tables once: `curl -X POST https://<your-site>/api/setup -H "Authorization: Bearer <APP_PASSWORD>"` (or locally: `DATABASE_URL=... node db/setup.mjs`).
5. Deploy. Open the site, enter the password, add clients and licenses under **Manage Data**.

## Daily job

`vercel.json` runs `/api/cron` at 00:00 UTC (08:00 Malaysia time). With `DRY_RUN=true` it only reports what it would send.
To send for real, set `DRY_RUN=false` and add `RESEND_API_KEY` + `EMAIL_FROM` (email) and `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (Telegram).
A stage is marked as sent only if every channel it attempted succeeded, so failures retry the next day.
The dashboard's "Run Daily Cron Check" button in live mode only previews (dry run) for the simulated date.

## Not built yet

- Telegram inline buttons (Mark Renewed, Snooze) need a bot webhook endpoint.
- Editing or deleting clients and licenses after creation (only renewal status and subscription status are editable).
