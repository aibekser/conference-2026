-- reset_registrations.sql: run ONCE after the leads finish testing, right before the link goes to guests.
-- Deletes every registration plus the walk-ins created during testing.
-- Keeps the guest list and the program.

begin;
delete from registrations;
delete from guests where is_walkin;
commit;

select
  (select count(*) from registrations) as registrations_left,   -- expect 0
  (select count(*) from guests)        as guests;               -- expect the list size
