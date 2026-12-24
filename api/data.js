import { guard, sql, safe } from './_lib.js';

async function handler(req, res) {
  if (!guard(req, res)) return;
  const db = sql();
  const [clients, licenses, history] = await Promise.all([
    db`select * from clients order by company_name`,
    db`select license_id, client_id, license_type, authority, license_number,
              expiry_date::text as expiry_date, renewal_status, alerts_sent
       from licenses order by expiry_date`,
    db`select n.id, n.license_id, n.stage, n.channel, n.status, n.detail, n.created_at,
              l.license_type, c.company_name
       from notification_log n
       join licenses l using (license_id) join clients c using (client_id)
       order by n.created_at desc limit 50`
  ]);
  res.json({
    clients,
    licenses,
    history,
    config: {
      email: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
      telegram: Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
      dryRun: process.env.DRY_RUN !== 'false'
    }
  });
}

export default safe(handler);
