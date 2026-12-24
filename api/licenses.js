import { guard, sql, newId, nonEmpty, isDate, RENEWAL_STATUSES, safe } from './_lib.js';

async function handler(req, res) {
  if (!guard(req, res)) return;
  const db = sql();
  const b = req.body || {};

  if (req.method === 'POST') {
    // Accepts one license or { licenses: [...] } for bulk import.
    const items = Array.isArray(b.licenses) ? b.licenses : [b];
    if (items.length === 0 || items.length > 500)
      return res.status(400).json({ error: 'Send between 1 and 500 licenses.' });

    const clientIds = new Set((await db`select client_id from clients`).map((c) => c.client_id));
    const errors = [];
    items.forEach((l, i) => {
      for (const f of ['client_id', 'license_type', 'authority', 'license_number'])
        if (!nonEmpty(l[f])) errors.push(`Row ${i + 1}: ${f} is required.`);
      if (!isDate(l.expiry_date)) errors.push(`Row ${i + 1}: expiry_date must be YYYY-MM-DD.`);
      if (nonEmpty(l.client_id) && !clientIds.has(l.client_id)) errors.push(`Row ${i + 1}: unknown client_id ${l.client_id}.`);
    });
    if (errors.length) return res.status(400).json({ error: 'Validation failed.', details: errors.slice(0, 20) });

    const created = [];
    for (const l of items) {
      const [row] = await db`
        insert into licenses (license_id, client_id, license_type, authority, license_number, expiry_date)
        values (${newId('LIC')}, ${l.client_id}, ${l.license_type.trim()}, ${l.authority.trim()},
                ${l.license_number.trim()}, ${l.expiry_date})
        returning license_id`;
      created.push(row.license_id);
    }
    return res.status(201).json({ created });
  }

  if (req.method === 'PATCH') {
    if (!nonEmpty(b.license_id) || !RENEWAL_STATUSES.includes(b.renewal_status))
      return res.status(400).json({ error: 'license_id and a valid renewal_status are required.' });
    const [row] = await db`
      update licenses set renewal_status = ${b.renewal_status}
      where license_id = ${b.license_id} returning license_id, renewal_status`;
    return row ? res.json(row) : res.status(404).json({ error: 'License not found.' });
  }

  if (req.method === 'DELETE') {
    if (!nonEmpty(b.license_id)) return res.status(400).json({ error: 'license_id is required.' });
    const rows = await db`delete from licenses where license_id = ${b.license_id} returning license_id`;
    return rows.length ? res.json({ deleted: b.license_id }) : res.status(404).json({ error: 'License not found.' });
  }

  res.setHeader('Allow', 'POST, PATCH, DELETE').status(405).end();
}

export default safe(handler);
