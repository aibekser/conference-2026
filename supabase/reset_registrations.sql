-- reset_registrations.sql: run ONCE after the leads finish testing, right before the link goes to guests.
-- Deletes every registration and check-in plus the walk-ins created during testing.
-- Keeps the guest list, the program and the door QR codes (posters stay valid).
-- Turns test mode off: from now on door check-in opens 30 min before a section starts.

begin;
delete from registrations;
delete from guests where is_walkin;
update app_settings set test_mode = false;
commit;

select
  (select count(*) from registrations) as registrations_left,   -- expect 0
  (select count(*) from guests)        as guests,               -- expect the list size
  (select test_mode from app_settings) as test_mode;            -- expect false
