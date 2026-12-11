-- Card 17, step 10: one receipt can be edited before it is sent.
--
-- The edits are kept on the gift, so a later edit or resend of the same gift
-- prints the same words: the donor's name and address as printed, who the
-- email goes to, its subject, and a note above its message. They belong to
-- this gift's receipts only and never change the sponsor's own record.
--
-- `send-receipt` writes the column only for a save that carries edits, and
-- reads it with the rest of the row, so the function and this file can go
-- live in either order. The app shows its edit boxes only once the column is
-- there.
--
-- Safe to run twice: the column, and the check that comes with it, are added
-- only when the column is missing. Nothing existing is changed.

alter table public.donations
  add column if not exists receipt_overrides jsonb
    check (receipt_overrides is null or jsonb_typeof(receipt_overrides) = 'object');

comment on column public.donations.receipt_overrides is
  'Edits for this gift''s receipts only, as send-receipt keeps them: donor_name, donor_address, to_email, email_subject, email_note. Null when the receipt is as the records print it.';

-- So the API sees the new column at once.
notify pgrst, 'reload schema';
