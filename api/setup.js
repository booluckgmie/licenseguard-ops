import { guard, sql, safe } from './_lib.js';
import { statements } from '../db/schema.js';

// POST once after the first deploy to create the tables. Safe to repeat (create ... if not exists).
async function handler(req, res) {
  if (req.method !== 'POST') return res.setHeader('Allow', 'POST').status(405).end();
  if (!guard(req, res)) return;
  const db = sql();
  const list = statements();
  for (const st of list) await db.query(st);
  res.json({ ok: true, statements: list.length });
}

export default safe(handler);
