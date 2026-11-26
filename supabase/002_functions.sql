-- 002_functions.sql: all booking rules live here, not in the website.
--
-- Why in the database?
--  * Race conditions: two guests tap "register" for the last seat in the same second.
--    `select ... for update` locks the section row, so the second call waits and then sees 20/20.
--  * The browser holds a public key, so anyone could call these functions directly.
--    The functions must refuse anything invalid on their own.
--
-- `security definer` = the function runs with the owner's rights, so it can read the guests
-- table, which is locked for the browser (see 003_policies.sql).
-- Safe to re-run: every function is `create or replace`.

-- How long a registered seat is held after the section starts.
create or replace function grace_period() returns interval
language sql immutable as $$ select interval '10 minutes' $$;

-- "+7 (700) 123-45-67", "87001234567", "7001234567" -> "7001234567"
create or replace function phone_key(p text) returns text
language sql immutable as $$
  select nullif(right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 10), '')
$$;

create or replace function norm_name(p text) returns text
language sql immutable as $$
  select lower(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'))
$$;

-- Seats currently held in a section. A registration holds a seat while
--   it's active AND (the guest checked in OR we're still before start + grace).
-- After start + 10 min, registered-but-absent guests stop holding a seat (no cron job needed).
create or replace function seats_taken(p_section_id text) returns int
language sql stable as $$
  select count(*)::int
  from registrations r
  join sections s on s.id = r.section_id
  where r.section_id = p_section_id
    and r.status = 'active'
    and (r.checked_in_at is not null or now() < s.starts_at + grace_period())
$$;

-- Live counters for the guest screen. Counts only, no names.
create or replace function section_stats()
returns table (section_id text, capacity int, taken int, checked_in int)
language sql stable security definer set search_path = public as $$
  select s.id, s.capacity, seats_taken(s.id),
         (select count(*)::int from registrations r
          where r.section_id = s.id and r.status = 'active' and r.checked_in_at is not null)
  from sections s
$$;

-- Step 1 of the guest flow: who has this phone number?
-- Returns 0 rows (not found), 1 row, or several (people sharing a phone).
create or replace function find_guest(p_phone text)
returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select g.id, g.full_name
  from guests g
  where g.phone_key = phone_key(p_phone)
    and length(phone_key(p_phone)) = 10
    and phone_key(p_phone) <> '0000000000'
  order by g.is_walkin, g.full_name
$$;

-- Guest not on the list: create a walk-in. Re-registering with the same name and phone returns the same guest.
create or replace function create_walkin(p_name text, p_phone text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_key  text := phone_key(p_phone);
  v_id   uuid;
begin
  if length(v_name) < 3 or length(v_name) > 120 then
    raise exception 'bad_name';
  end if;
  if v_key is null or length(v_key) <> 10 then
    raise exception 'bad_phone';
  end if;

  select id into v_id from guests
  where is_walkin and phone_key = v_key and norm_name(full_name) = norm_name(v_name);
  if found then
    return v_id;
  end if;

  insert into guests (full_name, phone, phone_key, is_walkin)
  values (v_name, p_phone, v_key, true)
  returning id into v_id;
  return v_id;
end $$;

-- Everything the guest's "My day" screen needs.
-- registration.state: 'booked' | 'checked_in' | 'missed' (seat released after start + grace)
create or replace function guest_state(p_guest_id uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', g.id,
    'full_name', g.full_name,
    'role', g.role,
    'role_section_id', g.role_section_id,
    'registration', (
      select json_build_object(
        'section_id', r.section_id,
        'source', r.source,
        'state', case
          when r.checked_in_at is not null then 'checked_in'
          when now() >= s.starts_at + grace_period() then 'missed'
          else 'booked' end)
      from registrations r join sections s on s.id = r.section_id
      where r.guest_id = g.id and r.status = 'active'
    ))
  from guests g where g.id = p_guest_id
$$;

-- Book or switch. Returns {ok: bool, code: text}.
-- codes: booked | switched | already | full | closed | cancelled | has_role | not_found
create or replace function book_section(p_guest_id uuid, p_section_id text) returns json
language plpgsql security definer set search_path = public as $$
declare
  g   guests;
  s   sections;
  cur registrations;
begin
  -- Locking the guest row: a double tap on two buttons is handled one call at a time.
  select * into g from guests where id = p_guest_id for update;
  if not found then return json_build_object('ok', false, 'code', 'not_found'); end if;
  if g.role is not null then return json_build_object('ok', false, 'code', 'has_role'); end if;

  -- Locking the section row: everyone booking this room waits in line here.
  select * into s from sections where id = p_section_id for update;
  if not found then return json_build_object('ok', false, 'code', 'not_found'); end if;
  if s.is_cancelled then return json_build_object('ok', false, 'code', 'cancelled'); end if;
  if now() >= s.starts_at then return json_build_object('ok', false, 'code', 'closed'); end if;

  select * into cur from registrations where guest_id = g.id and status = 'active';
  if found and cur.section_id = s.id then
    return json_build_object('ok', true, 'code', 'already');
  end if;

  if seats_taken(s.id) >= s.capacity then
    return json_build_object('ok', false, 'code', 'full');
  end if;

  if cur.id is not null then
    update registrations set status = 'cancelled', cancelled_at = now() where id = cur.id;
  end if;
  insert into registrations (guest_id, section_id, source) values (g.id, s.id, 'online');

  return json_build_object('ok', true, 'code', case when cur.id is null then 'booked' else 'switched' end);
end $$;

-- codes: cancelled | nothing | checked_in
create or replace function cancel_registration(p_guest_id uuid) returns json
language plpgsql security definer set search_path = public as $$
declare cur registrations;
begin
  select * into cur from registrations where guest_id = p_guest_id and status = 'active' for update;
  if not found then return json_build_object('ok', true, 'code', 'nothing'); end if;
  if cur.checked_in_at is not null then
    return json_build_object('ok', false, 'code', 'checked_in');
  end if;
  update registrations set status = 'cancelled', cancelled_at = now() where id = cur.id;
  return json_build_object('ok', true, 'code', 'cancelled');
end $$;

-- Door poster scan. p_token comes from the QR code on the door.
-- codes: checked_in | already | full | too_early | ended | cancelled | has_role | bad_qr | not_found
-- On success also returns section_id, so the screen can say "Welcome to 1.1, ФМ-101".
create or replace function check_in(p_guest_id uuid, p_token text) returns json
language plpgsql security definer set search_path = public as $$
declare
  g    guests;
  s    sections;
  cur  registrations;
  test boolean;
begin
  select * into s from sections where door_token = p_token for update;
  if not found then return json_build_object('ok', false, 'code', 'bad_qr'); end if;

  select * into g from guests where id = p_guest_id for update;
  if not found then return json_build_object('ok', false, 'code', 'not_found'); end if;
  if g.role is not null then
    return json_build_object('ok', false, 'code', 'has_role', 'section_id', g.role_section_id);
  end if;
  if s.is_cancelled then return json_build_object('ok', false, 'code', 'cancelled', 'section_id', s.id); end if;
  if now() > s.ends_at then return json_build_object('ok', false, 'code', 'ended', 'section_id', s.id); end if;

  -- Outside test mode, door check-in opens 30 min before start
  -- (so a morning scan in the corridor doesn't count as attendance).
  select test_mode into test from app_settings;
  if not test and now() < s.starts_at - interval '30 minutes' then
    return json_build_object('ok', false, 'code', 'too_early', 'section_id', s.id);
  end if;

  select * into cur from registrations where guest_id = g.id and status = 'active' for update;

  -- Registered for this room
  if found and cur.section_id = s.id then
    if cur.checked_in_at is not null then
      return json_build_object('ok', true, 'code', 'already', 'section_id', s.id);
    end if;
    -- Arrived after the grace period: their seat was released, so they need a free one like a walk-in.
    if now() >= s.starts_at + grace_period() and seats_taken(s.id) >= s.capacity then
      return json_build_object('ok', false, 'code', 'full', 'section_id', s.id);
    end if;
    update registrations set checked_in_at = now() where id = cur.id;
    return json_build_object('ok', true, 'code', 'checked_in', 'section_id', s.id);
  end if;

  -- Not registered here (or registered elsewhere): needs a free seat
  if seats_taken(s.id) >= s.capacity then
    return json_build_object('ok', false, 'code', 'full', 'section_id', s.id);
  end if;
  if cur.id is not null then
    update registrations set status = 'cancelled', cancelled_at = now() where id = cur.id;
  end if;
  insert into registrations (guest_id, section_id, source, checked_in_at)
  values (g.id, s.id, 'door', now());
  return json_build_object('ok', true, 'code', 'checked_in', 'section_id', s.id);
end $$;

-- Marks moderators and speakers by matching names in the program against the guest list.
-- Run after every schedule import. Returns who was matched so you can check it.
create or replace function refresh_roles()
returns table (full_name text, role text, section_id text)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
-- (the output columns full_name/role share names with table columns; this tells Postgres to mean the columns)
begin
  update guests set role = null, role_section_id = null where role is not null;

  update guests g set role = 'moderator', role_section_id = s.id
  from sections s
  where norm_name(g.full_name) = norm_name(s.moderator);

  update guests g set role = 'speaker', role_section_id = t.section_id
  from talks t
  where g.role is null and norm_name(g.full_name) = norm_name(t.speaker);

  return query
    select g.full_name, g.role, g.role_section_id from guests g
    where g.role is not null order by g.role_section_id, g.role;
end $$;

-- Leads' dashboard: is the logged-in user a lead?
create or replace function is_lead() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from lead_emails where email = lower(auth.jwt() ->> 'email'))
$$;

-- ---------------------------------------------------------------------------
-- Who may call what. Supabase lets the browser (roles anon/authenticated) execute
-- every function by default, so first take that away, then grant only the guest API.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function section_stats()                 to anon, authenticated;
grant execute on function find_guest(text)                to anon, authenticated;
grant execute on function create_walkin(text, text)       to anon, authenticated;
grant execute on function guest_state(uuid)               to anon, authenticated;
grant execute on function book_section(uuid, text)        to anon, authenticated;
grant execute on function cancel_registration(uuid)       to anon, authenticated;
grant execute on function check_in(uuid, text)            to anon, authenticated;
grant execute on function is_lead()                       to authenticated;
-- refresh_roles(), seats_taken(), etc. are internal: run them from the SQL Editor.
