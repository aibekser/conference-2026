-- 004_talk_times.sql: each talk has its own 10-minute slot inside 11:30-12:30 (from the final program).
-- Null for poster-session rows (posters have no slot). Safe to re-run.
alter table talks add column if not exists starts_at timestamptz;
alter table talks add column if not exists ends_at   timestamptz;
