-- Materials (to-do card #7, step 3): a library per charity of things a rep
-- sends to a sponsor. A material is a pasted link (a Google Doc, a web page)
-- or an uploaded file (a one page PDF). The email composer adds a link to the
-- message or attaches the file.
--
-- Members of the charity read the library. Its admins change it, the same
-- split as email templates.
--
-- Safe to run twice.

set lock_timeout = '5s';

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  charity_id uuid not null references public.charities(id) on delete cascade,
  title text not null,
  kind text not null,
  -- kind = 'link'
  url text,
  -- Whether the link opens for a reader who is not signed in, as last
  -- checked: 'open', 'sign_in', or null when it could not be told.
  link_access text,
  link_checked_at timestamptz,
  -- kind = 'file': where it sits in the 'materials' bucket, always under the
  -- charity's own folder.
  storage_path text,
  file_name text,
  mime_type text,
  size_bytes bigint,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  constraint materials_title_len check (length(btrim(title)) between 1 and 120),
  constraint materials_kind check (kind in ('link', 'file')),
  constraint materials_link_access check (link_access is null or link_access in ('open', 'sign_in')),
  constraint materials_shape check (
    (kind = 'link' and url is not null and url ~* '^https://[^[:space:]]+$' and length(url) <= 2000
       and storage_path is null)
    or
    (kind = 'file' and url is null and file_name is not null and size_bytes is not null and size_bytes > 0
       and storage_path is not null and storage_path like charity_id::text || '/%')
  )
);

create index if not exists materials_charity_idx on public.materials (charity_id, created_at desc);

alter table public.materials enable row level security;

drop policy if exists "members read materials" on public.materials;
create policy "members read materials"
  on public.materials for select
  using (private.is_member_of(charity_id));

drop policy if exists "admins write materials" on public.materials;
create policy "admins write materials"
  on public.materials for all
  using (private.is_admin_of(charity_id))
  with check (private.is_admin_of(charity_id));

revoke all on public.materials from anon, authenticated;
grant select, insert, update, delete on public.materials to authenticated;

-- The files. Private, ten megabytes a file. The path is
-- <charity_id>/<material_id>/<file name>, so the first folder says whose it is.
insert into storage.buckets (id, name, public, file_size_limit)
values ('materials', 'materials', false, 10485760)
on conflict (id) do nothing;

drop policy if exists "members read materials files" on storage.objects;
create policy "members read materials files"
  on storage.objects for select
  using (
    bucket_id = 'materials'
    and private.is_member_of((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "admins add materials files" on storage.objects;
create policy "admins add materials files"
  on storage.objects for insert
  with check (
    bucket_id = 'materials'
    and private.is_admin_of((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "admins remove materials files" on storage.objects;
create policy "admins remove materials files"
  on storage.objects for delete
  using (
    bucket_id = 'materials'
    and private.is_admin_of((storage.foldername(name))[1]::uuid)
  );

notify pgrst, 'reload schema';
