-- 003_policies.sql: Row Level Security.
-- RLS on = a table returns nothing to the browser unless a policy below allows it.
-- Guests (anon key):   can read the public program only; everything else goes through functions.
-- Leads (logged in, email listed in lead_emails): can read everything, change nothing.

alter table guests        enable row level security;
alter table sections      enable row level security;
alter table talks         enable row level security;
alter table open_events   enable row level security;
alter table registrations enable row level security;
alter table lead_emails   enable row level security;
alter table app_settings  enable row level security;

-- Public program. door_token is excluded below so nobody can check in without standing at the door.
create policy "program is public" on sections    for select to anon, authenticated using (true);
create policy "program is public" on talks       for select to anon, authenticated using (true);
create policy "program is public" on open_events for select to anon, authenticated using (true);

revoke select on sections from anon, authenticated;
grant select (id, theme_no, theme_title, moderator, room, capacity, starts_at, ends_at, is_cancelled, sort)
  on sections to anon, authenticated;

-- Leads: read-only
create policy "leads read guests"        on guests        for select to authenticated using (is_lead());
create policy "leads read registrations" on registrations for select to authenticated using (is_lead());

-- No insert/update/delete policies anywhere: the browser can't write to tables directly.
