-- A gift is marked as edited only when the gift itself changes (card #17).
--
-- Found on 2026-12-10 by the first gift ever recorded on the live site: it read
-- "edited" the moment it was saved. `donations_stamp_edit` stamped `edited_at`
-- on every update, and saving a gift ends with an update of its own: the
-- function writes where the receipt's PDF is and when it was sent.
--
-- From here the stamp is set only when the amount, currency, method, date,
-- reference, notes or receipt number change. An edit made in the app always
-- gives the gift a new receipt number, so every real edit is still stamped.
--
-- Safe to run twice. It changes one function and touches no row: a gift
-- stamped before this keeps its stamp.
--
-- The function keeps the search_path that 20260523000000_advisor_fixes.sql
-- pinned on it. `create or replace` drops such a setting unless it is said
-- again, so it is said again here.

create or replace function private.stamp_donation_edit()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if (new.amount_cents, new.currency, new.method, new.received_date, new.reference, new.notes, new.receipt_number)
     is distinct from
     (old.amount_cents, old.currency, old.method, old.received_date, old.reference, old.notes, old.receipt_number)
  then
    new.edited_at := now();
    new.edited_by := auth.uid();
  end if;
  return new;
end $$;
