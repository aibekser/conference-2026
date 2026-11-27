-- 001_schema.sql: tables
-- Run once on an empty Supabase project (SQL Editor or `npm run sql -- supabase/001_schema.sql`).

create extension if not exists pgcrypto;

-- One row per person. Imported from Guests.xlsx, plus walk-ins created on the day.
create table guests (
  id              uuid primary key default gen_random_uuid(),  -- stored in the guest's browser
  list_no         int unique,          -- "ID" column from Guests.xlsx; null for walk-ins
  full_name       text not null,
  workplace       text,
  position        text,
  phone           text,                -- as written in the list
  phone_key       text,                -- last 10 digits: "+7(700)123-45-67" -> "7001234567"
  is_staff        boolean not null default false,   -- yellow rows in Guests.xlsx
  is_walkin       boolean not null default false,
  role            text check (role in ('moderator', 'speaker')),
  role_section_id text,                -- moderators/speakers can't book; they see their own room
  created_at      timestamptz not null default now()
);
create index guests_phone_key_idx on guests (phone_key);

-- The rooms of the 11:30-12:30 section slot (24 in the final program). Id is the number from the program: '1.1', '5.9', 'online'.
create table sections (
  id           text primary key,
  theme_no     int  not null,          -- 1..5, 0 = online
  theme_title  text not null,
  moderator    text,
  room         text not null,
  capacity     int  not null default 20 check (capacity > 0),
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  door_token   text not null unique default encode(gen_random_bytes(6), 'hex'),  -- printed in the door QR
  is_cancelled boolean not null default false,
  sort         int  not null default 0
);

-- Talks inside a section. One row per speaker; rows with the same topic are shown together.
create table talks (
  id         bigint generated always as identity primary key,
  section_id text not null references sections (id) on delete cascade,
  starts_at  timestamptz,  -- the talk's own slot, e.g. 11:30-11:40 (null for posters)
  ends_at    timestamptz,
  topic      text,
  speaker    text,
  sort       int not null default 0
);

-- Everything in the day's timeline that doesn't need registration.
create table open_events (
  id                bigint generated always as identity primary key,
  starts_at         timestamptz not null,
  ends_at           timestamptz not null,
  title             text not null,
  place             text,
  details           text,
  is_sections_slot  boolean not null default false,  -- the row where the section list is shown
  sort              int not null default 0
);

create table registrations (
  id            bigint generated always as identity primary key,
  guest_id      uuid not null references guests (id) on delete cascade,
  section_id    text not null references sections (id),
  status        text not null default 'active' check (status in ('active', 'cancelled')),
  source        text not null default 'online' check (source in ('online', 'door')),
  created_at    timestamptz not null default now(),
  checked_in_at timestamptz,
  cancelled_at  timestamptz
);
-- There is only one registration slot, so a guest has at most one active registration.
create unique index registrations_one_active_per_guest on registrations (guest_id) where status = 'active';
create index registrations_active_by_section on registrations (section_id) where status = 'active';

-- Emails allowed into the leads' dashboard.
create table lead_emails (
  email text primary key
);

-- Single-row switches.
create table app_settings (
  id        boolean primary key default true check (id),  -- guarantees one row
  test_mode boolean not null default true  -- true: door check-in works at any time (for testing)
);
insert into app_settings default values;
