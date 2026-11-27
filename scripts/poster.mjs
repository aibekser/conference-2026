// The one printable A4 poster: a QR code that opens the app, with how-to steps in Kazakh.
//   npm run poster                        (uses the deployed URL below)
//   npm run poster -- https://other.url   (if the site moves)
// Output: private/poster.html and private/poster.pdf. Print as many copies as you need.
// The QR holds only the public site address, so the poster is safe to hang anywhere.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import QRCode from 'qrcode';

const BASE = (process.argv[2] ?? 'https://conference-2026-mu.vercel.app').replace(/\/$/, '');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TITLE = '«Ынтымақтастықтан өзгеріске» І аймақтық ғылыми-тәжірибелік конференция';

const fileUrl = (p) => 'file:///' + resolve(p).split('\\').join('/');

// The app's own font files (they include the Kazakh letters), so printing needs no internet.
const fontFaces = ['geologica', 'onest']
  .map((f) => {
    const dir = resolve('web/node_modules/@fontsource-variable', f);
    return readFileSync(resolve(dir, 'index.css'), 'utf8').replaceAll('url(./files/', `url(${fileUrl(dir)}/files/`);
  })
  .join('\n')
  .replaceAll("'Geologica Variable'", "'Geologica'")
  .replaceAll("'Onest Variable'", "'Onest'");

const qr = await QRCode.toString(BASE + '/', { type: 'svg', margin: 0, errorCorrectionLevel: 'M' });

// Each step quotes the app's real button and tab names, so guests can match the poster to the screen.
const steps = [
  ['Сканерлеңіз', 'Телефон камерасын QR-кодқа бағыттап, шыққан сілтемені ашыңыз.'],
  [
    'Нөміріңізді енгізіңіз',
    'Телефон нөміріңізді жазып, «Жалғастыру» батырмасын басыңыз. Тізімде болмасаңыз, аты-жөніңізді жазып, «Тіркелу» батырмасын басыңыз.',
  ],
  [
    'Секцияны таңдаңыз',
    '«Секциялар» бетінен өзіңізге қызықты секцияны ашып, «Тіркелу» батырмасын басыңыз.',
  ],
  [
    'Дайын!',
    '«Менің күнім» бетінде секцияңыз, бөлмесі және күн бағдарламасы тұрады.',
  ],
];

const html = `<!doctype html>
<html lang="kk"><head><meta charset="utf-8"><title>Постер</title>
<style>${fontFaces}</style>
<style>
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Onest', 'Segoe UI', sans-serif; color: #2b1508; }
  .page { width: 210mm; height: 297mm; overflow: hidden; display: flex; flex-direction: column;
          border-top: 9mm solid #2b1508; padding: 10mm 16mm 12mm; }
  h1, h2, .num, .badge b { font-family: 'Geologica', 'Segoe UI', sans-serif; }

  .top { display: flex; align-items: center; justify-content: space-between; }
  .logo { height: 22mm; }
  .badge { text-align: right; line-height: .85; }
  .badge b { display: block; font-size: 44pt; font-weight: 800; color: #c8961f; }
  .badge span { font-size: 8pt; font-weight: 600; letter-spacing: .2em; text-transform: uppercase; color: #855a0c; }

  .kicker { margin-top: 5mm; font-size: 12pt; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: #855a0c; }
  h1 { margin-top: 2mm; font-size: 38pt; font-weight: 800; line-height: 1.05; }
  .title { margin-top: 3mm; font-size: 13pt; font-weight: 600; line-height: 1.3; max-width: 165mm; }

  .scan { margin-top: 6mm; display: flex; gap: 9mm; align-items: center; }
  .qr { flex: none; width: 86mm; height: 86mm; padding: 5mm; border: 1.4mm solid #c8961f; border-radius: 6mm; }
  .qr svg { width: 100%; height: 100%; display: block; }
  .scan-text h2 { font-size: 22pt; font-weight: 700; line-height: 1.15; }
  .scan-text p { margin-top: 3mm; font-size: 12pt; line-height: 1.35; color: #4a3a30; }
  .url { margin-top: 4mm; font-size: 11pt; font-weight: 600; color: #855a0c; word-break: break-all; }

  .page > ol { margin-bottom: 6mm; }
  ol { list-style: none; margin-top: 7mm; display: grid; gap: 4mm; }
  li { display: flex; gap: 5mm; align-items: flex-start; }
  .num { flex: none; width: 11mm; height: 11mm; border-radius: 50%; background: #2b1508; color: #f0d68a;
         font-size: 15pt; font-weight: 700; display: flex; align-items: center; justify-content: center; }
  li h2 { font-size: 15pt; font-weight: 700; line-height: 1.2; }
  li p { margin-top: 1mm; font-size: 12pt; line-height: 1.35; color: #4a3a30; }

  .rules { margin-top: auto; flex: none; border-radius: 5mm; background: #f8ecc4; padding: 5mm 6mm; font-size: 11.5pt; line-height: 1.45; }
  .rules b { font-weight: 700; }
</style></head><body>
<section class="page">
  <div class="top">
    <img class="logo" src="${fileUrl('web/src/assets/nis-turkistan-logo.webp')}" alt="">
    <div class="badge"><b>5</b><span>жыл</span></div>
  </div>

  <p class="kicker">28 қараша · Түркістан</p>
  <h1>Секцияға тіркеліңіз</h1>
  <p class="title">${TITLE}</p>

  <div class="scan">
    <div class="qr">${qr}</div>
    <div class="scan-text">
      <h2>Телефон камерасымен сканерлеңіз</h2>
      <p>Бағдарламаны көріп, 11:30–12:30 секциялық отырыстардың біріне тіркеліңіз.</p>
      <p class="url">${BASE.replace(/^https?:\/\//, '')}</p>
    </div>
  </div>

  <ol>
    ${steps.map(([h, p], i) => `<li><span class="num">${i + 1}</span><div><h2>${h}</h2><p>${p}</p></div></li>`).join('\n    ')}
  </ol>

  <div class="rules">
    <b>Есте сақтаңыз:</b> әр қонақ тек бір секцияға тіркеледі. Орын саны шектеулі.
    Секцияны 11:30-ға дейін ауыстыруға немесе тіркеуден бас тартуға болады.
  </div>
</section>
</body></html>`;

mkdirSync('private', { recursive: true });
const htmlPath = resolve('private/poster.html');
const pdfPath = resolve('private/poster.pdf');
writeFileSync(htmlPath, html);

if (existsSync(EDGE)) {
  execFileSync(EDGE, [
    '--headless',
    '--disable-gpu',
    '--no-pdf-header-footer',
    '--virtual-time-budget=5000', // let the fonts and the logo arrive before printing
    `--print-to-pdf=${pdfPath}`,
    'file:///' + htmlPath.replace(/\\/g, '/'),
  ]);
  console.log(`poster → ${pdfPath}`);
} else {
  console.log(`Edge not found. Open ${htmlPath} in a browser and print to PDF (A4, no margins).`);
}
