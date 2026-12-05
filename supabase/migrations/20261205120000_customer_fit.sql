-- Fit on the sponsor record: whether a sponsor is worth a rep's time, held on
-- the customer row itself instead of only on a research suggestion.
--
-- Applied to the shared project on 2026-12-05, on its own, through the SQL
-- editor in the Supabase dashboard, so it has no row in the project's
-- migration history table. Do NOT run `supabase db push`: the repo's
-- migration history does not match the shared project.
--
-- What it adds
--   customers.fit             fit | not_fit | unsure; null means not judged yet
--   customers.fit_scope       where the sponsor's funds can grant
--   customers.fit_note        the reason, one line, in a rep's words
--   customers.fit_source      rep | suggestion: who made the judgment
--   customers.fit_finding_id  the research suggestion a rep agreed with
--   customers.fit_set_by      the signed-in person who last set it
--   customers.fit_set_at      when it was last set
--   private.stamp_customer_fit and its trigger, which keep those consistent
--
-- What it does not do
--   It never touches archived_at: a sponsor marked not a fit stays active
--   until a rep archives it. It does not change private.compute_completeness:
--   fit says whether a sponsor is worth pursuing, not how filled-in its record
--   is, so none of these columns count toward completeness_score.
--
-- Who can do what
--   Unchanged. The existing "members rw customers" policy lets any member of
--   the charity set fit, like every other field on the record, and the
--   existing audit_customers trigger logs each change.

alter table public.customers
  add column fit            text
             check (fit in ('fit', 'not_fit', 'unsure')),
  add column fit_scope      text
             check (fit_scope in ('local', 'regional', 'statewide', 'national', 'international')),
  add column fit_note       text,
  add column fit_source     text
             check (fit_source in ('rep', 'suggestion')),
  add column fit_finding_id uuid references public.research_findings(id) on delete set null,
  add column fit_set_by     uuid references auth.users(id) on delete set null,
  add column fit_set_at     timestamptz;

comment on column public.customers.fit is
  'Whether the sponsor is worth pursuing: fit, not_fit or unsure. Null means nobody has judged it. Never archives the record and never counts toward completeness_score.';
comment on column public.customers.fit_scope is
  'Where the sponsor''s funds can grant, in the words the research uses. Null when not known.';
comment on column public.customers.fit_note is
  'One line on why, as a rep would write it.';
comment on column public.customers.fit_source is
  'rep: a person judged it by hand. suggestion: a rep agreed with a research suggestion. Set by private.stamp_customer_fit.';
comment on column public.customers.fit_finding_id is
  'The research_findings row a rep agreed with, for its source and evidence. Null for a judgment made by hand, or if that row was deleted.';
comment on column public.customers.fit_set_by is
  'Who last set fit, its scope or its note. Stamped by private.stamp_customer_fit.';
comment on column public.customers.fit_set_at is
  'When fit, its scope or its note was last set. Stamped by private.stamp_customer_fit.';

-- Keep the seven columns consistent on the server, so the app cannot claim a
-- judgment for someone else or leave a scope behind for a judgment that is
-- gone.
--
--   fit cleared              -> the other six are cleared with it
--   a new suggestion linked  -> source is 'suggestion'; the suggestion must be
--                               a fit suggestion for this same record
--   verdict changed by hand  -> source is 'rep' and the link is dropped
--   fit, scope or note moved -> fit_set_by and fit_set_at are stamped
--   nothing about fit moved  -> source and both stamps stay as they were
--                               (the name may still be cleared, see below)
--
-- fit_set_by is auth.uid(), so a change made with no signed-in person (the
-- SQL editor, the service role) is recorded with no name rather than with the
-- previous person's.
create or replace function private.stamp_customer_fit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_insert      boolean := (tg_op = 'INSERT');
  linked         boolean := false;
  verdict_moved  boolean := true;
  detail_moved   boolean := true;
begin
  if new.fit is null then
    new.fit_scope      := null;
    new.fit_note       := null;
    new.fit_source     := null;
    new.fit_finding_id := null;
    new.fit_set_by     := null;
    new.fit_set_at     := null;
    return new;
  end if;

  if is_insert then
    linked := new.fit_finding_id is not null;
  else
    linked := new.fit_finding_id is not null
              and new.fit_finding_id is distinct from old.fit_finding_id;
    verdict_moved := new.fit is distinct from old.fit;
    detail_moved  := new.fit_scope is distinct from old.fit_scope
                     or new.fit_note is distinct from old.fit_note;
  end if;

  if linked then
    if not exists (
      select 1
      from public.research_findings f
      where f.id = new.fit_finding_id
        and f.customer_id = new.id
        and f.field = 'fit'
    ) then
      raise exception 'fit_finding_id must be a fit suggestion for this record';
    end if;
    new.fit_source := 'suggestion';
  elsif verdict_moved then
    new.fit_source     := 'rep';
    new.fit_finding_id := null;
  else
    new.fit_source := old.fit_source;
  end if;

  if linked or verdict_moved or detail_moved then
    new.fit_set_by := auth.uid();
    new.fit_set_at := now();
  else
    -- The stamps cannot be rewritten on their own. The one exception is
    -- clearing the name: deleting an account does that through the foreign
    -- key, and putting the old id back here would make that delete fail.
    if new.fit_set_by is not null then
      new.fit_set_by := old.fit_set_by;
    end if;
    new.fit_set_at := old.fit_set_at;
  end if;

  return new;
end $$;

create trigger customers_stamp_fit
  before insert or update on public.customers
  for each row execute function private.stamp_customer_fit();
