// Usage: DATABASE_URL=... node db/setup.mjs
import { neon } from '@neondatabase/serverless';
import { statements } from './schema.js';

if (!process.env.DATABASE_URL) {
  console.error('Set DATABASE_URL first.');
  process.exit(1);
}
const sql = neon(process.env.DATABASE_URL);
const list = statements();
for (const st of list) await sql.query(st);
console.log(`Schema applied (${list.length} statements).`);
