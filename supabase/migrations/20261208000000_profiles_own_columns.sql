-- A member changes only their own name, picture, queue order, signature and
-- "must change password" mark.
--
-- Until now the rule "update own profile" checked only that the row was the
-- caller's own, and the signed-in role could write every column of
-- public.profiles. So a signed-in member could write any column of their own
-- row, is_super_admin among them. Nothing in the app does that: the screens
-- write contact_queue_sort (Settings), email_signature (Settings) and
-- must_change_password (after a new password). The functions write the rest
-- with the service role, which this does not touch.
--
-- After this, the signed-in role holds UPDATE on five columns and no others,
-- and a column added later starts out closed. The rules stay as they are: a
-- member still reaches only their own row.
--
-- Run on the live database on 2026-12-07, on the owner's word, and read back.
--
-- Safe to run twice. Check afterwards, read-only:
--   select column_name from information_schema.column_privileges
--   where table_schema = 'public' and table_name = 'profiles'
--     and grantee = 'authenticated' and privilege_type = 'UPDATE';
-- The answer is the five columns below.

revoke update on public.profiles from anon, authenticated;

grant update (full_name, avatar_url, contact_queue_sort, email_signature, must_change_password)
  on public.profiles to authenticated;
