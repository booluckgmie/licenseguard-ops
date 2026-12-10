// Shared by the dashboard (browser) and the cron function (server).
export const ESCALATION_STAGES = [
  {
    code: '90D',
    maxDays: 90,
    minDays: 61,
    label: '90-Day Heads Up',
    urgency: 'low',
    sendEmail: true,
    sendTelegram: false,
    haltOnInProgress: true,
    description: 'Gentle informational email with renewal checklist.'
  },
  {
    code: '60D',
    maxDays: 60,
    minDays: 31,
    label: '60-Day Action Needed',
    urgency: 'medium',
    sendEmail: true,
    sendTelegram: true,
    haltOnInProgress: true,
    description: 'Formal reminder email + Ops digest in Telegram.'
  },
  {
    code: '30D',
    maxDays: 30,
    minDays: 15,
    label: '30-Day Urgent Warning',
    urgency: 'high',
    sendEmail: true,
    sendTelegram: true,
    haltOnInProgress: true,
    description: 'Urgent lead-time warning + @AccountManager ping.'
  },
  {
    code: '14D',
    maxDays: 14,
    minDays: 4,
    label: '14-Day Critical Escalation',
    urgency: 'critical',
    sendEmail: true,
    sendTelegram: true,
    haltOnInProgress: false,
    description: 'Penalty risk warning + High-priority Telegram alert.'
  },
  {
    code: '3D',
    maxDays: 3,
    minDays: 1,
    label: '3-Day Final Notice',
    urgency: 'critical',
    sendEmail: true,
    sendTelegram: true,
    haltOnInProgress: false,
    description: 'Immediate expiry notice + Red Alert pinned in Telegram.'
  },
  {
    code: '0D',
    maxDays: 0,
    minDays: -9999,
    label: 'Expired / Lapsed',
    urgency: 'expired',
    sendEmail: true,
    sendTelegram: true,
    haltOnInProgress: false,
    description: 'License lapsed notice + Mandatory Ops intervention.'
  }
];

export function calculateDaysRemaining(expiryDateStr, referenceDateStr) {
  const expiry = new Date(expiryDateStr + 'T00:00:00');
  const ref = new Date(referenceDateStr + 'T00:00:00');
  const diffTime = expiry.getTime() - ref.getTime();
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}


export function getStageForDays(days) {
  if (days > 90) return null;
  return ESCALATION_STAGES.find((s) => days <= s.maxDays && days >= s.minDays) || null;
}
