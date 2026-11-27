# conference-2026

Section registration for the regional conference and the school's 5th anniversary, **28 November 2026**.

Guests scan one QR poster, find themselves by phone number, and book one of 24 section rooms or the poster session (11:30–12:30).
There is no door check-in: guests only register. Leads watch registrations live on a read-only dashboard.

## Rules (all enforced in the database: `supabase/002_functions.sql`)

| Rule | Detail |
|---|---|
| One section per guest | 11:30–12:30 is the only registration slot; booking another room switches the registration |
| Capacity | 20 per room; Мәжіліс залы (4.1) and the poster session (Спорт зал) 50 |
| Booking closes | at 11:30; until then a guest may switch or cancel |
| Seats | a registration keeps its seat all day (nobody scans at the door, so nothing is released) |
| Moderators/speakers | matched by name from the program; can't book, they see their own room |
| Walk-ins | guests not on the list register with name + phone |

## Setup

```bash
npm install
cp .env.example .env        # paste DATABASE_URL from Supabase
npm run sql -- supabase/001_schema.sql supabase/002_functions.sql supabase/003_policies.sql supabase/004_talk_times.sql supabase/seed_schedule.sql
npm run import:guests -- "C:\Users\User\Documents\mero\Guests_final_list.xlsx"   # writes private/guests.sql (not in git)
npm run sql -- private/guests.sql
```

Leads: create the user in Supabase → Authentication → Users, then
`insert into lead_emails values ('their@email');` and turn **off** "Allow new users to sign up".

## Pages

- `https://conference-2026-mu.vercel.app/`: guests (entrance QR)
- `/sections`: choosing a section (theme chips, "free seats only" switch)
- `/leads`: organizers' dashboard: live counts per room, who is where, Excel export

## Poster

`npm run poster` writes `private/poster.pdf`: one A4 page with the QR code to the app and how-to steps in Kazakh.
The QR holds only the public site address, so print as many copies as you need and hang them anywhere.

## Event-day checklist

1. Leads test on the link.
2. `npm run sql -- supabase/reset_registrations.sql`: clears test registrations and test walk-ins.
3. Share the link.

## Schedule updates

Edit `supabase/seed_schedule.sql` and re-run it, then `select * from refresh_roles();`.
Section ids never change, so registrations survive re-imports.

## Guest list updates

`npm run import:guests -- <file.xlsx>` then `npm run sql -- private/guests.sql`.
People are matched by name (list numbers change between versions), so their registrations survive;
people no longer on the list are removed. Staff = yellow rows; if the file has none, existing staff flags are kept.

## "Now" marks and preview

On the day, "Менің күнім" marks the current event (ҚАЗІР), labels the next one with a countdown and fades
past events; inside a section the talk on stage is outlined. The clock is the server's (via the Date header),
so phones with a wrong clock still switch together.

To see it before the day, open `https://conference-2026-mu.vercel.app/?now=2026-11-28T11:45` (Turkestan time).
A bar at the top shows the pretend time; "Шығу" (or `?now=off`) ends it. Preview only changes what the screen
shows: booking still follows the real time in the database.
