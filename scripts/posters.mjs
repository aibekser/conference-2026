// Printable A4 posters: one entrance poster + one per section door.
//   npm run posters                       (uses the deployed URL below)
//   npm run posters -- https://other.url  (if the site moves)
// Output: private/posters.html and private/posters.pdf (gitignored: door codes let anyone check in).
// Re-run after re-seeding the schedule; door codes don't change on re-seed, so printed posters stay valid.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import pg from 'pg';
import QRCode from 'qrcode';

const BASE = (process.argv[2] ?? 'https://conference-2026-mu.vercel.app').replace(/\/$/, '');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TITLE = '«Ынтымақтастықтан өзгеріске» І аймақтық ғылыми-тәжірибелік конференция';

process.loadEnvFile('.env');
// Same password handling as run-sql.mjs: the password may contain / & @ etc.
const raw = process.env.DATABASE_URL;
const at = raw.lastIndexOf('@');
const colon = raw.indexOf(':', raw.indexOf('://') + 3);
const url = raw.slice(0, colon + 1) + encodeURIComponent(raw.slice(colon + 1, at)) + raw.slice(at);

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
const { rows: sections } = await client.query(
  `select id, room, theme_title, moderator, door_token, is_cancelled,
          to_char(starts_at at time zone interval '+05:00', 'HH24:MI') as t1,
          to_char(ends_at   at time zone interval '+05:00', 'HH24:MI') as t2
     from sections order by sort, id`,
);
await client.end();

const qr = (text) => QRCode.toString(text, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const pages = [];
pages.push(`
<section class="page entrance">
  <p class="kicker">28 қараша · Түркістан</p>
  <h1 class="welcome">Қош келдіңіз!</h1>
  <p class="title">${esc(TITLE)}</p>
  <div class="qr">${await qr(BASE + '/')}</div>
  <p class="call">Телефонмен сканерлеңіз</p>
  <p class="hint">Бағдарламаны көріп, 11:30–12:30 секциялық отырыстардың біріне тіркеліңіз</p>
  <p class="url">${esc(BASE.replace(/^https?:\/\//, ''))}</p>
</section>`);

for (const s of sections.filter((s) => !s.is_cancelled)) {
  const name = s.id === 'online' ? 'Онлайн секция' : `${s.id} секция`;
  pages.push(`
<section class="page door">
  <p class="kicker">${esc(s.t1)}–${esc(s.t2)} · Секциялық отырыс</p>
  <h1 class="room">${esc(s.room)}</h1>
  <p class="section">${esc(name)}</p>
  ${s.theme_title !== name ? `<p class="theme">${esc(s.theme_title)}</p>` : ''}
  ${s.moderator ? `<p class="mod">Модератор: ${esc(s.moderator)}</p>` : ''}
  <div class="qr">${await qr(`${BASE}/d/${s.door_token}`)}</div>
  <p class="call">Кірерде QR-кодты сканерлеңіз</p>
  <p class="hint">Тіркелмеген болсаңыз да, бос орын болса, осы код арқылы кіре аласыз</p>
  <p class="foot">${esc(TITLE)}</p>
</section>`);
}

const html = `<!doctype html>
<html lang="kk"><head><meta charset="utf-8"><title>Постерлер</title>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; }
  .page { width: 210mm; height: 297mm; padding: 20mm 18mm; display: flex; flex-direction: column;
          align-items: center; text-align: center; page-break-after: always; overflow: hidden; }
  .kicker { font-size: 14pt; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #0c4a6e; }
  .welcome { font-size: 54pt; font-weight: 800; margin-top: 8mm; color: #082f49; }
  .title { font-size: 17pt; font-weight: 600; margin-top: 5mm; max-width: 160mm; line-height: 1.3; }
  .room { font-size: 60pt; font-weight: 800; margin-top: 6mm; line-height: 1.05; color: #082f49; }
  .section { font-size: 30pt; font-weight: 700; margin-top: 2mm; color: #0369a1; }
  .theme { font-size: 13pt; margin-top: 4mm; max-width: 165mm; line-height: 1.3; color: #334155; }
  .mod { font-size: 13pt; margin-top: 2mm; color: #334155; }
  .qr { width: 125mm; height: 125mm; margin-top: auto; padding: 6mm; border: 1.2mm solid #0c4a6e; border-radius: 6mm; }
  .entrance .qr { width: 140mm; height: 140mm; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .call { font-size: 24pt; font-weight: 800; margin-top: 7mm; }
  .hint { font-size: 13pt; margin-top: 2mm; color: #475569; max-width: 150mm; line-height: 1.3; }
  .url { font-size: 13pt; margin-top: auto; color: #64748b; }
  .foot { font-size: 10pt; margin-top: auto; padding-top: 6mm; color: #94a3b8; }
</style></head><body>${pages.join('\n')}</body></html>`;

mkdirSync('private', { recursive: true });
const htmlPath = resolve('private/posters.html');
const pdfPath = resolve('private/posters.pdf');
writeFileSync(htmlPath, html);

if (existsSync(EDGE)) {
  execFileSync(EDGE, [
    '--headless',
    '--disable-gpu',
    '--no-pdf-header-footer',
    `--print-to-pdf=${pdfPath}`,
    'file:///' + htmlPath.replace(/\\/g, '/'),
  ]);
  console.log(`${pages.length} pages → ${pdfPath}`);
} else {
  console.log(`Edge not found. Open ${htmlPath} in a browser and print to PDF (A4, no margins).`);
}
