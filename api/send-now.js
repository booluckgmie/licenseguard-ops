import { guard, sql, nonEmpty, safe } from './_lib.js';
import { ESCALATION_STAGES, calculateDaysRemaining, getStageForDays } from '../src/escalation.js';
import { sendEmail, sendTelegram, buildMessages } from './_notify.js';

const todayInKL = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/send-now  { license_id, channel?: 'email'|'telegram'|'both', stage?: '30D', email_to?: 'me@example.com' }
// Sends for ONE license right now. Does not mark the stage as sent, so the daily job is unaffected.
// email_to redirects the email to a test address instead of the client's contact.
async function handler(req, res) {
  if (req.method !== 'POST') return res.setHeader('Allow', 'POST').status(405).end();
  if (!guard(req, res)) return;

  const b = req.body || {};
  const channel = b.channel || 'both';
  if (!nonEmpty(b.license_id)) return res.status(400).json({ error: 'license_id is required.' });
  if (!['email', 'telegram', 'both'].includes(channel)) return res.status(400).json({ error: "channel must be 'email', 'telegram' or 'both'." });
  if (b.email_to !== undefined && !EMAIL_RE.test(b.email_to)) return res.status(400).json({ error: 'email_to is not a valid address.' });
  if (b.stage !== undefined && !ESCALATION_STAGES.some((s) => s.code === b.stage))
    return res.status(400).json({ error: `stage must be one of ${ESCALATION_STAGES.map((s) => s.code).join(', ')}.` });

  const db = sql();
  const [l] = await db`
    select l.license_id, l.license_type, l.authority, l.license_number, l.expiry_date::text as expiry_date,
           l.renewal_status, c.company_name, c.contact_name, c.contact_email, c.subscription_status, c.account_manager_tg
    from licenses l join clients c using (client_id)
    where l.license_id = ${b.license_id}`;
  if (!l) return res.status(404).json({ error: 'License not found.' });

  const redirected = Boolean(b.email_to);
  if (l.subscription_status !== 'ACTIVE' && !redirected && channel !== 'telegram')
    return res.status(409).json({ error: 'Client subscription is not ACTIVE. Use email_to to send a test copy to yourself.' });

  const daysLeft = calculateDaysRemaining(l.expiry_date, todayInKL());
  const stage = b.stage ? ESCALATION_STAGES.find((s) => s.code === b.stage) : getStageForDays(daysLeft);
  if (!stage) return res.status(400).json({ error: `Expiry is ${daysLeft} days away (outside the 90-day window). Pass a stage to force one.` });

  const { subject, emailBody, telegramBody } = buildMessages(l, stage, daysLeft);
  const results = {};
  if (channel !== 'telegram') {
    const to = b.email_to || l.contact_email;
    results.email = { to, ...(await sendEmail(to, redirected ? `[TEST] ${subject}` : subject, emailBody)) };
  }
  if (channel !== 'email') results.telegram = await sendTelegram(redirected ? `[TEST]\n${telegramBody}` : telegramBody);

  for (const [ch, r] of Object.entries(results))
    await db`insert into notification_log (license_id, stage, channel, status, detail)
             values (${l.license_id}, ${stage.code}, ${ch.toUpperCase()}, ${r.status}, ${`MANUAL${redirected ? ' TEST' : ''}${r.detail ? ': ' + r.detail : ''}`})`;

  res.json({ license_id: l.license_id, stage: stage.code, daysLeft, results });
}

export default safe(handler);
