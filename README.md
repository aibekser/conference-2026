# conference-2026

Section registration for the regional conference and the school's 5th anniversary, **28 November 2026**.

Guests scan a QR code, find themselves by phone number, and book one of 25 section rooms (11:30–12:30).
A QR poster on each door checks them in. Leads watch everything live on a read-only dashboard.

## Rules (all enforced in the database: `supabase/002_functions.sql`)

| Rule | Detail |
|---|---|
| One section per guest | 11:30–12:30 is the only registration slot; booking another room switches the registration |
| Capacity | 20 per room, АКТ залы 200 |
| Online booking closes | at 11:30 |
| No-shows | 10 min after start, registered guests who haven't checked in lose their seat |
| Door check-in | registered → checked in; not registered + free seat → registered and checked in; full → refused |
| Moderators/speakers | matched by name from the program; can't book, they see their own room |
| Walk-ins | guests not on the list register with name + phone |

## Setup

```bash
npm install
cp .env.example .env        # paste DATABASE_URL from Supabase
npm run sql -- supabase/001_schema.sql supabase/002_functions.sql supabase/003_policies.sql supabase/seed_schedule.sql
npm run import:guests -- "C:\Users\User\Desktop\Guests.xlsx"   # writes private/guests.sql (not in git)
npm run sql -- private/guests.sql
```

Leads: create the user in Supabase → Authentication → Users, then
`insert into lead_emails values ('their@email');` and turn **off** "Allow new users to sign up".

## Pages

- `https://conference-2026-mu.vercel.app/`: guests (entrance QR)
- `/sections`: choosing a section (theme chips, "free seats only" switch)
- `/d/<door code>`: door check-in (door posters)
- `/leads`: organizers' dashboard: live counts per room, who is where, Excel export

## Posters

`npm run posters` writes `private/posters.pdf`: page 1 is the entrance poster, then one A4 page per section door.
It lives in `private/` because door codes let anyone check in; print it, don't share it.

## Event-day checklist

1. Leads test on the private link (test mode: door check-in works at any time).
2. `npm run sql -- supabase/reset_registrations.sql`: clears test data, turns test mode off.
3. Share the link.

## Schedule updates

Edit `supabase/seed_schedule.sql` and re-run it, then `select * from refresh_roles();`.
Section ids never change, so registrations and printed door QR codes survive re-imports.
