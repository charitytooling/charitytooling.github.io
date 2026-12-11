-- A charity's logo on its donation receipts (to-do card #17).
-- The owner chose "Build the logo" on 2026-12-11.
--
-- What this adds, and it is all it does:
--
--   charities.receipt_logo_path   where the charity's logo sits in the bucket
--                                 below, as "<charity_id>/<file name>". Empty
--                                 for every charity until one uploads a logo,
--                                 and a receipt with no logo is the receipt
--                                 of today.
--   a check on that column        the path is under the charity's own id, so
--                                 one charity's row cannot point at another
--                                 charity's file.
--   bucket receipt-logos          private, JPEG only, 512 KB a file. The app
--                                 turns the PNG or JPEG an admin picks into
--                                 one small JPEG before it is uploaded.
--   three rules on its files      written out below.
--
-- It drops nothing, replaces nothing and changes no row: the column is new,
-- empty and without a default, and every statement that makes something
-- first looks whether it is already there. So it is safe to run twice, and
-- the SQL editor has no drop to ask about.
--
-- Who may do what with a logo:
--
--   read    a member of the charity (the receipt functions read it with the
--           caller's own sign-in, and Settings shows it)
--   add     an admin of the charity, into the charity's own folder only
--   remove  an admin of the charity, from the charity's own folder only
--   change  nobody: there is no update rule. A new logo is a new file, and
--           the old one is removed.
--
-- The first folder of a file's path says whose it is, as in the materials
-- and call-recordings buckets. Someone who is not signed in gets nothing:
-- the rules are for the `authenticated` role, and the bucket is private.
-- The column itself is written through the rule charities already has,
-- "admins update their charity"; this adds no rule to that table.
--
-- Any order is safe. The receipt functions read the whole charity row and
-- print a logo only when the column holds a path whose file can be read, so
-- they run the same before and after this. The app shows the upload box
-- under Settings only once the column is here.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db
-- push`: the project is shared with other apps. The query to read it back
-- with is at the foot of this file.

alter table public.charities
  add column if not exists receipt_logo_path text;

comment on column public.charities.receipt_logo_path is
  'Where this charity''s logo for its receipts sits in the receipt-logos bucket, as <charity_id>/<file name>. Empty: receipts print no logo.';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'charities_receipt_logo_path_own_folder'
      and conrelid = 'public.charities'::regclass
  ) then
    alter table public.charities
      add constraint charities_receipt_logo_path_own_folder
      check (
        receipt_logo_path is null
        or left(receipt_logo_path, 37) = id::text || '/'
      );
  end if;
end $$;

-- The files. Private; JPEG only; 512 KB a file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipt-logos', 'receipt-logos', false, 524288, array['image/jpeg'])
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'members read receipt logo files'
  ) then
    create policy "members read receipt logo files"
      on storage.objects for select
      to authenticated
      using (
        bucket_id = 'receipt-logos'
        and private.is_member_of((storage.foldername(name))[1]::uuid)
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'admins add receipt logo files'
  ) then
    create policy "admins add receipt logo files"
      on storage.objects for insert
      to authenticated
      with check (
        bucket_id = 'receipt-logos'
        and private.is_admin_of((storage.foldername(name))[1]::uuid)
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname = 'admins remove receipt logo files'
  ) then
    create policy "admins remove receipt logo files"
      on storage.objects for delete
      to authenticated
      using (
        bucket_id = 'receipt-logos'
        and private.is_admin_of((storage.foldername(name))[1]::uuid)
      );
  end if;
end $$;

notify pgrst, 'reload schema';

-- To read it back, run this by itself afterwards. It changes nothing.
-- Expect seven rows: one column, one check, one bucket, three rules, and a
-- count of 0 charities with a logo.
--
--   select 'column' as what, column_name || ' ' || data_type || ', nullable ' || is_nullable
--            || ', default ' || coalesce(column_default, 'none') as reads
--     from information_schema.columns
--    where table_schema = 'public' and table_name = 'charities' and column_name = 'receipt_logo_path'
--   union all
--   select 'check', pg_get_constraintdef(oid)
--     from pg_constraint
--    where conname = 'charities_receipt_logo_path_own_folder'
--   union all
--   select 'bucket', id || ', public ' || public || ', limit ' || file_size_limit
--            || ', kinds ' || array_to_string(allowed_mime_types, ',')
--     from storage.buckets
--    where id = 'receipt-logos'
--   union all
--   select 'rule', policyname || ', ' || cmd || ', to ' || array_to_string(roles, ',')
--     from pg_policies
--    where schemaname = 'storage' and tablename = 'objects' and policyname like '%receipt logo files'
--   union all
--   select 'charities with a logo', count(*)::text
--     from public.charities
--    where receipt_logo_path is not null;
