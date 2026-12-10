-- A charity's phone, website, tax-exempt line and reply-to address
-- (to-do card #17, step 7).
--
-- Four boxes under Settings on the charity's admin page, and what a receipt
-- does with each:
--   phone, website            printed under the charity's address on the PDF
--   receipt_tax_exempt_line   the charity's own sentence about its tax-exempt
--                             status, printed under the disclaimer. The owner
--                             chose a box per charity over a fixed sentence
--                             (2026-12-10): a receipt prints what the charity
--                             wrote, and nothing when the box is empty
--   receipt_reply_to_email    a donor's reply to a receipt email goes here.
--                             Empty: replies go to the sender, as before
--
-- No new security rule. These columns ride on the rules the table already
-- has, as the payment and facts columns did:
--   "members read their charities"  any member of the charity reads them
--   "admins update their charity"   only its admins change them
--   "super admin manages charities"
--
-- Every column is new, empty and without a default, so nothing that exists
-- changes: a receipt prints the same lines until a charity fills a box in.
-- Nothing is replaced or dropped. Read from the live database on 2026-12-10:
-- the table has none of these columns, no column-level grants, no view built
-- on it, and one trigger (charities_guard_is_sandbox), which this does not
-- touch.
--
-- The receipt functions read the whole row, so they work before and after
-- this runs. The app shows the four boxes only once the columns are here.
--
-- No logo column: a logo needs a storage bucket and its rules too, and the
-- new look of the PDF (step 8) is not chosen yet.
--
-- Safe to run twice. Run in the Supabase SQL editor, with the owner's OK. Not
-- `supabase db push`: the project is shared with other apps.

alter table public.charities
  add column if not exists phone                   text,
  add column if not exists website                 text,
  add column if not exists receipt_tax_exempt_line text,
  add column if not exists receipt_reply_to_email  text;

comment on column public.charities.phone is
  'The charity''s phone number, as it should be printed. On a receipt it goes under the address.';
comment on column public.charities.website is
  'The charity''s website, as it should be printed. On a receipt it goes under the address.';
comment on column public.charities.receipt_tax_exempt_line is
  'The charity''s own sentence about its tax-exempt status, printed on a receipt under the disclaimer. Empty: the receipt prints no such line.';
comment on column public.charities.receipt_reply_to_email is
  'Where a donor''s reply to a receipt email goes. Empty: replies go to the sender''s address.';

-- Have the API pick the new columns up at once.
notify pgrst, 'reload schema';
