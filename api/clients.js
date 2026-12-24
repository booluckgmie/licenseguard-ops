import { guard, sql, newId, nonEmpty, TIERS, SUB_STATUSES, safe } from './_lib.js';

async function handler(req, res) {
  if (!guard(req, res)) return;
  const db = sql();
  const b = req.body || {};

  if (req.method === 'POST' && Array.isArray(b.clients)) {
    if (b.clients.length === 0 || b.clients.length > 500)
      return res.status(400).json({ error: 'Send between 1 and 500 clients.' });
    const problems = [];
    b.clients.forEach((c, i) => {
      const row = `Row ${i + 1}`;
      if (!nonEmpty(c.company_name) || !nonEmpty(c.contact_name) || !nonEmpty(c.contact_email)) problems.push(`${row}: company, contact and email are required.`);
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.contact_email.trim())) problems.push(`${row}: invalid email "${c.contact_email}".`);
      if (c.subscription_tier && !TIERS.includes(c.subscription_tier)) problems.push(`${row}: plan must be BASIC, PRO or ENTERPRISE.`);
    });
    if (problems.length) return res.status(400).json({ error: 'Some rows need fixing. Nothing was imported.', details: problems.slice(0, 10) });
    for (const c of b.clients)
      await db`insert into clients (client_id, company_name, contact_name, contact_email, subscription_tier, account_manager_tg)
               values (${newId('CL')}, ${c.company_name.trim()}, ${c.contact_name.trim()}, ${c.contact_email.trim()},
                       ${c.subscription_tier || 'BASIC'}, ${c.account_manager_tg?.trim() || null})`;
    return res.status(201).json({ created: b.clients.length });
  }

  if (req.method === 'POST') {
    if (!nonEmpty(b.company_name) || !nonEmpty(b.contact_name) || !nonEmpty(b.contact_email))
      return res.status(400).json({ error: 'company_name, contact_name and contact_email are required.' });
    const tier = b.subscription_tier || 'BASIC';
    if (!TIERS.includes(tier)) return res.status(400).json({ error: 'Invalid subscription_tier.' });
    const [row] = await db`
      insert into clients (client_id, company_name, contact_name, contact_email, subscription_tier, account_manager_tg)
      values (${newId('CL')}, ${b.company_name.trim()}, ${b.contact_name.trim()}, ${b.contact_email.trim()},
              ${tier}, ${b.account_manager_tg?.trim() || null})
      returning *`;
    return res.status(201).json(row);
  }

  if (req.method === 'PATCH') {
    if (!nonEmpty(b.client_id) || !SUB_STATUSES.includes(b.subscription_status))
      return res.status(400).json({ error: 'client_id and a valid subscription_status are required.' });
    const [row] = await db`
      update clients set subscription_status = ${b.subscription_status}
      where client_id = ${b.client_id} returning *`;
    return row ? res.json(row) : res.status(404).json({ error: 'Client not found.' });
  }

  if (req.method === 'DELETE') {
    if (!nonEmpty(b.client_id)) return res.status(400).json({ error: 'client_id is required.' });
    const rows = await db`delete from clients where client_id = ${b.client_id} returning client_id`;
    return rows.length ? res.json({ deleted: b.client_id }) : res.status(404).json({ error: 'Client not found.' });
  }

  res.setHeader('Allow', 'POST, PATCH, DELETE').status(405).end();
}

export default safe(handler);
