-- Card #7, step 5: the public pages a phone company's reviewers read before
-- they let a charity's line send text messages.
--
-- Safe to run twice. The site works before this has run: the three pages
-- then say they are not set up, and the Phone line card shows no box for
-- the name.
--
-- Why
--   The registration of a line to text (A2P 10DLC) asks for three public
--   web addresses that name the registered organization: how a person
--   agrees to be texted, a privacy policy, and terms. This site serves them
--   at /#/texts/<line id>, /#/texts/<line id>/privacy and
--   /#/texts/<line id>/terms.
--
-- What a signed-out visitor can read, and nothing else
--   Through text_terms(): for one line, by its id, the name a super admin
--   typed for these pages and the line's own phone number. Only for a line
--   that is active and has such a name. No charity's record is read: the
--   name shown is the one typed for publication, so a charity with no line,
--   or a line with no name typed, shows nothing to anyone signed out.
--
--   phone_lines.texts_brand_name   the organization's name as registered
--                                  with the phone company. Null to start.
--   set_line_texts_brand()         a super admin sets or clears it.
--   text_terms()                   what the three public pages read.

set lock_timeout = '5s';

alter table public.phone_lines
  add column if not exists texts_brand_name text;

alter table public.phone_lines
  drop constraint if exists phone_lines_texts_brand_name_len;
alter table public.phone_lines
  add constraint phone_lines_texts_brand_name_len
  check (texts_brand_name is null or char_length(texts_brand_name) between 1 and 120);

comment on column public.phone_lines.texts_brand_name is
  'Card #7. The organization''s name as registered to send texts from this line. Shown on the public pages at /#/texts/<line id>. Set by a super admin with set_line_texts_brand.';

grant select (texts_brand_name) on public.phone_lines to authenticated;

-- A super admin only, as the texts switch is: the name has to match the
-- registration at the phone company, which the owner sees and a charity
-- does not. An empty name clears it, and the public pages stop showing.
create or replace function public.set_line_texts_brand(p_line_id uuid, p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if auth.uid() is null or p_line_id is null or not private.is_super_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_name is not null and char_length(v_name) > 120 then
    raise exception 'too long' using errcode = '22001';
  end if;
  update public.phone_lines set texts_brand_name = v_name where id = p_line_id;
  if not found then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return v_name;
end $$;

comment on function public.set_line_texts_brand(uuid, text) is
  'Card #7. Sets or clears the name shown on a line''s public texting pages. For a super admin.';

revoke all on function public.set_line_texts_brand(uuid, text) from public, anon;
grant execute on function public.set_line_texts_brand(uuid, text) to authenticated;

-- What the public pages read. One row, or none.
create or replace function public.text_terms(p_line_id uuid)
returns table (brand_name text, phone_number text)
language sql
stable
security definer
set search_path = ''
as $$
  select l.texts_brand_name, l.phone_number
  from public.phone_lines l
  where l.id = p_line_id
    and l.active
    and l.texts_brand_name is not null
$$;

comment on function public.text_terms(uuid) is
  'Card #7. For one active line with a name set for publication: that name and the line''s number. Read by the public pages at /#/texts/<line id>, signed out.';

revoke all on function public.text_terms(uuid) from public;
grant execute on function public.text_terms(uuid) to anon, authenticated;
