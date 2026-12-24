import { guard, sql, isDate, safe } from './_lib.js';
import { sendEmail, sendTelegram, buildMessages } from './_notify.js';
import { calculateDaysRemaining, getStageForDays } from '../src/escalation.js';

const todayInKL = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kuala_Lumpur' });

async function handler(req, res) {
  const role = guard(req, res, ['user', 'cron']);
  if (!role) return;

  // The dashboard can only preview. Only the scheduled job (CRON_SECRET) may send,
  // and only when DRY_RUN=false.
  const dry = role === 'user' || process.env.DRY_RUN !== 'false';
  const asOf = role === 'user' && isDate(req.query?.date) ? req.query.date : todayInKL();

  const db = sql();
  const rows = await db`
    select l.license_id, l.license_type, l.authority, l.license_number, l.expiry_date::text as expiry_date,
           l.renewal_status, l.alerts_sent,
           c.company_name, c.contact_name, c.contact_email, c.subscription_status, c.account_manager_tg
    from licenses l join clients c using (client_id)`;

  const actions = [];
  for (const l of rows) {
    const daysLeft = calculateDaysRemaining(l.expiry_date, asOf);
    const stage = getStageForDays(daysLeft);
    const base = { license_id: l.license_id, company: l.company_name, daysLeft, stage: stage?.code ?? null };

    if (l.subscription_status !== 'ACTIVE') { actions.push({ ...base, result: 'SKIP_INACTIVE_SUBSCRIPTION' }); continue; }
    if (l.renewal_status === 'RENEWED') { actions.push({ ...base, result: 'SKIP_RENEWED' }); continue; }
    if (!stage) { actions.push({ ...base, result: 'WAIT_OUTSIDE_WINDOW' }); continue; }
    if (l.alerts_sent.includes(stage.code)) { actions.push({ ...base, result: 'SKIP_ALREADY_SENT' }); continue; }

    const emailHalted = l.renewal_status === 'RENEWAL_IN_PROGRESS' && stage.haltOnInProgress;
    const wantEmail = stage.sendEmail && !emailHalted;
    const wantTg = stage.sendTelegram;
    const plan = { ...base, result: dry ? 'WOULD_SEND' : 'SENDING', email: wantEmail ? l.contact_email : null, telegram: wantTg, emailHalted };
    if (dry) { actions.push(plan); continue; }

    const { subject, emailBody, telegramBody: tgBody } = buildMessages(l, stage, daysLeft);

    const results = [];
    if (wantEmail) results.push(['EMAIL', await sendEmail(l.contact_email, subject, emailBody)]);
    if (wantTg) results.push(['TELEGRAM', await sendTelegram(tgBody)]);
    for (const [channel, r] of results)
      await db`insert into notification_log (license_id, stage, channel, status, detail)
               values (${l.license_id}, ${stage.code}, ${channel}, ${r.status}, ${r.detail ?? null})`;

    // Mark the stage done only if every attempted channel went out, so failures retry tomorrow.
    if (results.length > 0 && results.every(([, r]) => r.status === 'SENT'))
      await db`update licenses set alerts_sent = array_append(alerts_sent, ${stage.code}) where license_id = ${l.license_id}`;
    actions.push({ ...plan, channels: Object.fromEntries(results.map(([c, r]) => [c, r.status])) });
  }

  res.json({ dry, asOf, actions });
}

export default safe(handler);
