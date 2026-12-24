import { guard, sql } from './_lib.js';

export default async function handler(req, res) {
  if (!guard(req, res)) return;
  const db = sql();
  const [clients, licenses] = await Promise.all([
    db`select * from clients order by company_name`,
    db`select license_id, client_id, license_type, authority, license_number,
              expiry_date::text as expiry_date, renewal_status, alerts_sent
       from licenses order by expiry_date`
  ]);
  res.json({
    clients,
    licenses,
    config: {
      email: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
      telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      dryRun: process.env.DRY_RUN !== 'false'
    }
  });
}
