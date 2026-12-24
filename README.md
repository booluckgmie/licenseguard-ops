# LicenseGuard Ops

Dashboard and daily job that track regulatory license expiry and escalate reminders (client email + internal Telegram).

## How it runs

The dashboard needs `/api` (Vercel functions) and a Neon Postgres database. It asks for `APP_PASSWORD`, then reads and writes the database. There is no sample-data mode; without the API it shows an error screen. Use `vercel dev` to run it locally.

## Setup (Vercel + Neon)

1. Import this repo in Vercel (framework preset: Vite).
2. Project -> Storage -> add the **Neon** integration. It sets `DATABASE_URL`.
3. Add environment variables (see `.env.example`): `APP_PASSWORD`, `CRON_SECRET`, `DRY_RUN=true`.
4. Create the tables once: `curl -X POST https://<your-site>/api/setup -H "Authorization: Bearer <APP_PASSWORD>"` (or locally: `DATABASE_URL=... node db/setup.mjs`).
5. Deploy. Open the site, enter the password, add clients and licenses under **Manage Data**.

## Daily job

`vercel.json` runs `/api/cron` at 00:00 UTC (08:00 Malaysia time). With `DRY_RUN=true` it only reports what it would send.
To send for real, set `DRY_RUN=false` and add `GMAIL_USER` + `GMAIL_APP_PASSWORD` (email, sent through Gmail SMTP; needs 2-step verification and an app password) and `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHAT_ID` (Telegram).
A stage is marked as sent only if every channel it attempted succeeded, so failures retry the next day.
The dashboard's "Run Daily Cron Check" button in live mode only previews (dry run) for the simulated date.

## Send now (manual test)

`POST /api/send-now` sends for one license immediately, using the same messages as the daily job. It does not mark the stage as sent, so the daily job is unaffected. Results are written to `notification_log` (detail starts with `MANUAL`).

```bash
curl -X POST https://<your-site>/api/send-now \
  -H "Authorization: Bearer <APP_PASSWORD>" -H "Content-Type: application/json" \
  -d '{"license_id":"LIC-XXXXXX","channel":"both","email_to":"you@example.com"}'
```

- `license_id` (required): shown in the dashboard table data, or query it from `licenses`.
- `channel`: `email`, `telegram` or `both` (default `both`).
- `email_to`: sends the email to this address instead of the client's contact and prefixes `[TEST]`. Without it the real client is emailed, and the client's subscription must be ACTIVE.
- `stage`: force a stage code (`90D`, `60D`, `30D`, `14D`, `3D`, `0D`). Default is the stage for the license's current days left; licenses more than 90 days from expiry need this.

## Not built yet

- Telegram inline buttons (Mark Renewed, Snooze) need a bot webhook endpoint.
- Editing a client or license after creation (renewal status and subscription status are editable; delete and re-add for other changes).
