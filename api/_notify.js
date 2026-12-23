// Message building and delivery, shared by the daily cron and the manual send-now endpoint.

import nodemailer from 'nodemailer';

let transport;
function getTransport() {
  if (!transport) {
    transport = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD }
    });
  }
  return transport;
}

export async function sendEmail(to, subject, text) {
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) return { status: 'SKIPPED_NO_CREDENTIALS' };
  try {
    await getTransport().sendMail({
      from: `LicenseGuard Ops <${process.env.GMAIL_USER}>`,
      to,
      subject,
      text
    });
    return { status: 'SENT' };
  } catch (e) {
    return { status: 'FAILED', detail: `Gmail SMTP: ${String(e.message || e).slice(0, 200)}` };
  }
}

export async function sendTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return { status: 'SKIPPED_NO_CREDENTIALS' };
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text })
  });
  return r.ok ? { status: 'SENT' } : { status: 'FAILED', detail: `Telegram ${r.status}: ${(await r.text()).slice(0, 200)}` };
}

export function buildMessages(l, stage, daysLeft) {
  return {
    subject: `[${stage.label}] ${l.authority} ${l.license_type} expires on ${l.expiry_date}`,
    emailBody:
      `Dear ${l.contact_name},\n\nThis is an automated compliance notification for ${l.company_name}.\n\n` +
      `License: ${l.license_type}\nAuthority: ${l.authority}\nLicense number: ${l.license_number}\n` +
      `Expiry date: ${l.expiry_date} (${daysLeft} days)\n\n${stage.description}\n`,
    telegramBody:
      `${stage.label} (${daysLeft} days left)\nClient: ${l.company_name}\n` +
      `License: ${l.license_type} (${l.authority})\nStatus: ${l.renewal_status}\nOwner: ${l.account_manager_tg || 'unassigned'}`
  };
}
