// Usage: DATABASE_URL=... node db/setup.mjs
import { neon } from '@neondatabase/serverless';
import { readFileSync } from 'node:fs';

if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL first.');
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const statements = readFileSync(new URL('./schema.sql', import.meta.url), 'utf8')
  .split(';')
  .map((s) => s.trim())
  .filter(Boolean);
for (const st of statements) await sql.query(st);
console.log(`Schema applied (${statements.length} statements).`);
