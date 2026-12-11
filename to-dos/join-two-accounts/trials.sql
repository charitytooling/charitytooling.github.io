-- Card #19: what the database does when an account is deleted or a row is moved to
-- another account. Made-up rows in one transaction that is rolled back at the end.
-- For the throwaway local database only (local-schema.sh trials). An ERROR line in the
-- output is the answer being looked for, not a fault.
\set ON_ERROR_STOP off
\set VERBOSITY terse
\set id_kept '''00000000-0000-0000-0000-00000000000a'''
\set id_spare '''00000000-0000-0000-0000-00000000000b'''
\set id_quiet '''00000000-0000-0000-0000-00000000000c'''
\set id_charity '''00000000-0000-0000-0000-0000000000c1'''
\set id_sponsor '''00000000-0000-0000-0000-0000000000d1'''
\set id_note '''00000000-0000-0000-0000-0000000000e1'''
begin;
insert into auth.users (id, email) values
  (:id_kept, 'kept@example.com'), (:id_spare, 'spare@example.com'), (:id_quiet, 'quiet@example.com');
insert into charities (id, name) values (:id_charity, 'Made-up Charity');
-- act as the spare account, so the stamps and the audit log name it
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', true) is not null as acting_as_spare;
insert into charity_members (charity_id, user_id, role) values (:id_charity, :id_kept, 'admin'), (:id_charity, :id_spare, 'rep');
insert into customers (id, charity_id, display_name) values (:id_sponsor, :id_charity, 'Made-up Sponsor');
insert into notes (id, customer_id, charity_id, kind, body, created_by)
  values (:id_note, :id_sponsor, :id_charity, 'call', 'made-up note', :id_spare);
update customers set fit = 'fit' where id = :id_sponsor;
insert into charity_verifications (charity_id, basis, filing_year, program_expenses, total_expenses, source_url, next_due_on, checked_by)
  values (:id_charity, 'form_990', 2025, 90, 100, 'https://example.com/990', current_date + 365, :id_spare);
select (select created_by = :id_spare from notes) as note_by_spare,
       (select fit_set_by = :id_spare from customers) as fit_by_spare,
       (select count(*) from audit_log where actor_id = :id_spare) as audit_lines_by_spare;

\echo == 1. move the author of a note
savepoint t; update notes set created_by = :id_kept where id = :id_note; rollback to t;

\echo == 2. delete the spare account while a note names it and no audit line does
savepoint t;
delete from audit_log where actor_id = :id_spare;
delete from auth.users where id = :id_spare;
rollback to t;

\echo == 3. delete the spare account with its audit lines in place
savepoint t; delete from auth.users where id = :id_spare; rollback to t;

\echo == 4. delete an account that never did anything
savepoint t;
delete from auth.users where id = :id_quiet;
select count(*) as profiles_left_of_3 from profiles;
rollback to t;

\echo == 5. move who set the fit of a sponsor
savepoint t;
update customers set fit_set_by = :id_kept where id = :id_sponsor;
select fit_set_by = :id_kept as moved, fit_set_by = :id_spare as still_spare from customers where id = :id_sponsor;
rollback to t;

\echo == 6. move who made a sponsor row, and count the audit lines it writes
savepoint t;
update customers set created_by = :id_spare where id = :id_sponsor;
select count(*) as audit_lines_before from audit_log;
update customers set created_by = :id_kept where id = :id_sponsor;
select count(*) as audit_lines_after, (select created_by = :id_kept from customers) as moved from audit_log;
rollback to t;

\echo == 7. move who made a verification check, then empty it
savepoint t; update charity_verifications set checked_by = :id_kept where charity_id = :id_charity; rollback to t;
savepoint t;
update charity_verifications set checked_by = null where charity_id = :id_charity;
select count(*) as checks, count(checked_by) as with_a_checker from charity_verifications;
rollback to t;

\echo == 8. both accounts are in one charity: move the spare membership
savepoint t; update charity_members set user_id = :id_kept where user_id = :id_spare; rollback to t;

rollback;
select count(*) as accounts_left_after_rollback from auth.users;
