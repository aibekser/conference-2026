# conference-2026: section registration for a 400-guest school conference

A mobile web app for the regional teachers' conference and **5th anniversary of Nazarbayev Intellectual School, Turkistan** (28 November 2026).
Guests scanned one QR poster, found themselves by phone number and booked one of 25 parallel sessions; organizers watched it live on a dashboard.

**[Live demo →](https://conference-2026-mu.vercel.app)** · Kazakh UI · guest data from the day has been deleted, so the demo signs you up as a new guest

| Entrance | My day, during the sessions | Choosing a session | Session details |
|---|---|---|---|
| ![Entrance screen](docs/screenshots/1-entrance.png) | ![My day with the live session](docs/screenshots/2-my-day.png) | ![Sessions list with theme filters](docs/screenshots/4-sections.png) | ![Session sheet with the talk on stage](docs/screenshots/5-section-sheet.png) |

![Organizers' dashboard](docs/screenshots/6-dashboard.png)

> Names in the screenshots and in this repository's program data are invented; see [Privacy](#privacy).

## On the day

| | |
|---|---|
| Invited guests | 363 |
| Signed up on the spot (not on the list) | 68 |
| Session registrations | 152 |
| Parallel sessions | 24 rooms + a poster session |
| Program shown in the app | 95 talks in 10-minute slots, 29 posters |

## What it does

- **One QR code.** Guests scan the entrance poster, type their phone number and are recognised from the invitation list. People not on the list sign up with name and phone.
- **Book one session** out of 25 (11:30–12:30). Seats are limited (20 per room, 50 in the two large halls). Theme chips and a "free seats only" switch cut the list down; switching sessions frees the old seat.
- **"My day"**: the guest's session and the day's timeline. During the conference it marks the event happening now (ҚАЗІР), counts down to the next one and fades what is over. Inside a session, the talk on stage is highlighted.
- **Moderators and speakers** are matched by name from the program; they see their own room instead of a booking button.
- **Organizers' dashboard** (`/leads`, login): live counts per room, who is where, search and filters, Excel export.
- **Printable QR poster** with Kazakh how-to steps, generated as a PDF (`npm run poster`).

## How it works

```
 phone ──▶ React app (Vercel) ──RPC──▶ Postgres functions (Supabase) ──▶ tables
                                        └─ every rule lives here
 leads ──▶ /leads (Supabase Auth) ──▶ RLS: is_lead() ──▶ read-only views of guests & registrations
```

**All rules are enforced in the database**, not the browser ([`002_functions.sql`](supabase/002_functions.sql)).
The browser holds a public key, so anyone could call the API directly; the functions refuse anything invalid on their own.

- **No overbooking under load.** Booking locks the section row (`select … for update`), so when two people tap the last seat in the same second, the second call waits and then sees the room as full.
- **Least privilege.** The guests table is not readable from the browser at all. Guests act only through `security definer` functions that return what one screen needs; `execute` is revoked from everyone and granted back function by function. Organizers read through row-level-security policies that check `is_lead()`.

## Engineering notes

Things that turned out to matter, in the order they came up:

- **Kazakh glyphs.** A font's "cyrillic-ext" subset label does not promise ә ғ қ ң ө ұ ү һ і. Several popular display fonts (Unbounded, Manrope) fall back to a system font for exactly those letters. I measured candidate fonts in a browser (canvas text widths) and chose Geologica + Onest.
- **Brand colours from the school logo**, with every text/background pair checked against WCAG AA (4.5:1). The contrast ratios are documented next to the tokens in [`index.css`](web/src/index.css).
- **The final guest list renumbered everyone.** The importer first matched people by list number, which would have attached registrations to the wrong person. It now matches by name, keeps each person's id, and removes people who left the list ([`import-guests.mjs`](scripts/import-guests.mjs)).
- **Merged table cells in the program (.docx).** Word stores a vertically merged cell's text only in the first row, so co-authors looked like posters without a title. The importer reads the `vMerge` markers and gives co-authors the title of their poster.
- **A shared clock.** "Now" is computed from the server's time (the `Date` header of a same-origin request), so phones with a wrong clock still switch together. A `?now=2026-11-28T11:45` preview mode let the organizers see the day before it happened ([`clock.ts`](web/src/lib/clock.ts)).
- **Requirements changed live**, and the database-first design made that cheap: door check-in with QR codes per room was dropped the day before (one function and a few screens), the poster session became bookable, and on the day itself the 11:30 registration cut-off was removed in one function update while guests were using the app.
- **Small on the guest's phone.** No router library (a few lines around `pushState`); the dashboard and the Excel library are separate chunks that guests never download.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · Supabase (Postgres, RLS, Auth) · Vercel · Playwright (UI checks) · Node scripts (`pg`, `exceljs`, `qrcode`) · headless Edge for the PDF poster

## Run it yourself

```bash
npm install && (cd web && npm install)
cp .env.example .env          # DATABASE_URL of your Supabase project
npm run sql -- supabase/001_schema.sql supabase/002_functions.sql supabase/003_policies.sql \
               supabase/004_talk_times.sql supabase/seed_schedule.sql
npm run import:guests -- path/to/guests.xlsx   # writes private/guests.sql (gitignored)
npm run sql -- private/guests.sql
cd web && npm run dev
```

In `web/src/lib/api.ts`, put your project's URL and publishable key. Organizers: create the user in Supabase Auth, then
`insert into lead_emails values ('their@email');` and turn off "Allow new users to sign up".

| Path | What |
|---|---|
| `supabase/` | schema, functions (all rules), RLS policies, program seed, reset script |
| `web/src/pages/` | Identify, My day, Sections, Leads dashboard |
| `web/src/lib/` | API wrappers, clock, hooks, Kazakh messages |
| `scripts/` | guest import, SQL runner, poster PDF |

## Privacy

- The guest list (names, phones, workplaces) never entered git: `private/` and `*.xlsx` are ignored. After the conference the guest data was exported for the school and **deleted from the live database**.
- The program data in this repository (moderators, speakers, poster authors) uses **invented names**; topics, rooms and times are the real ones.

---

**Қазақша:** Түркістандағы Назарбаев Зияткерлік мектебінің 5 жылдығына арналған аймақтық конференцияның секцияларына тіркелу қосымшасы. Қонақтар бір QR-кодты сканерлеп, телефон нөмірімен 25 секцияның біріне тіркелді; ұйымдастырушылар тіркелуді панельден тікелей бақылады.
