// Runs SQL files against the Supabase database from DATABASE_URL in .env.
//
//   npm run sql -- supabase/001_schema.sql supabase/002_functions.sql
//
// The output of the last statement in each file is printed as a table.

import pg from 'pg';
import { readFileSync } from 'node:fs';

process.loadEnvFile('.env');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing in .env');

// Passwords with / & @ # ? break URLs, so encode the password part ourselves.
// postgresql://user:PASSWORD@host:port/db  -> password = between the first ':' after '://' and the last '@'
const raw = process.env.DATABASE_URL.trim();
const userStart = raw.indexOf('://') + 3;
const pwStart = raw.indexOf(':', userStart) + 1;
const pwEnd = raw.lastIndexOf('@');
const connectionString = raw.slice(0, pwStart) + encodeURIComponent(raw.slice(pwStart, pwEnd)) + raw.slice(pwEnd);

const client = new pg.Client({ connectionString, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  for (const file of process.argv.slice(2)) {
    console.log(`\n▶ ${file}`);
    const res = await client.query(readFileSync(file, 'utf8'));
    const last = [res].flat().at(-1);
    if (last?.rows?.length) console.table(last.rows);
    else console.log('  ok');
  }
} finally {
  await client.end();
}
