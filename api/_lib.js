import { neon } from '@neondatabase/serverless';
import { timingSafeEqual } from 'node:crypto';

export const sql = () => neon(process.env.DATABASE_URL);

function safeEqual(a, b) {
  const x = Buffer.from(a || '');
  const y = Buffer.from(b || '');
  return x.length === y.length && x.length > 0 && timingSafeEqual(x, y);
}

// Returns 'user' (APP_PASSWORD), 'cron' (CRON_SECRET) or null.
export function authRole(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (safeEqual(token, process.env.APP_PASSWORD)) return 'user';
  if (safeEqual(token, process.env.CRON_SECRET)) return 'cron';
  return null;
}

export function guard(req, res, roles = ['user']) {
  if (!process.env.DATABASE_URL || !process.env.APP_PASSWORD) {
    res.status(500).json({ error: 'Server is missing DATABASE_URL or APP_PASSWORD.' });
    return null;
  }
  const role = authRole(req);
  if (!role || !roles.includes(role)) {
    res.status(401).json({ error: 'Unauthorized' });
    return null;
  }
  return role;
}

export const newId = (prefix) => `${prefix}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

export const TIERS = ['BASIC', 'PRO', 'ENTERPRISE'];
export const SUB_STATUSES = ['ACTIVE', 'SUSPENDED'];
export const RENEWAL_STATUSES = ['PENDING', 'RENEWAL_IN_PROGRESS', 'RENEWED'];
export const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !Number.isNaN(Date.parse(v));
export const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

// Turns thrown errors into JSON so the dashboard can show a real message instead of "server did not answer".
export const safe = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (e) {
    console.error(e);
    if (res.headersSent) return;
    if (e?.code === '42P01') return res.status(503).json({ error: 'The database tables have not been created yet.', code: 'NO_TABLES' });
    res.status(500).json({ error: `Server error: ${String(e?.message || e).slice(0, 200)}` });
  }
};
