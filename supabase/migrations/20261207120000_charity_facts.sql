-- Charity facts (to-do card #8, step 2).
--
-- A charity's facts, saved once by its admin and filled into FAQ answers,
-- call script steps and emails wherever the wording names one, for example
-- {{charity.who_we_serve}}. Each is free text, typed the way it should be
-- said to a sponsor ("about 140 people", not 140).
--
-- The name, EIN, check payee, mailing address and ACH details already have
-- columns on this table and are not stored again.
--
-- No new security rule. These columns ride on the rules the table already
-- has, as the payment columns did in 20260526000000_charity_payment_methods:
--   "members read their charities"  any member of the charity reads them
--   "admins update their charity"   only its admins change them
--   "super admin manages charities"
--
-- Every column is new and empty, so nothing that exists changes. The app
-- hides the facts form until these columns are here.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`:
-- the project is shared with CostTooling.

alter table public.charities
  add column if not exists fact_legal_name          text,
  add column if not exists fact_what_we_do          text,
  add column if not exists fact_who_we_serve        text,
  add column if not exists fact_where_we_serve      text,
  add column if not exists fact_story_1             text,
  add column if not exists fact_story_2             text,
  add column if not exists fact_form_990_year       text,
  add column if not exists fact_revenue             text,
  add column if not exists fact_people_helped       text,
  add column if not exists fact_program_percent     text,
  add column if not exists fact_form_990_url        text,
  add column if not exists fact_next_contact_name   text,
  add column if not exists fact_next_contact_title  text,
  add column if not exists fact_tax_receipt_answer  text,
  add column if not exists fact_reporting_promise   text,
  add column if not exists facts_updated_at         timestamptz;

-- Have the API pick the new columns up at once.
notify pgrst, 'reload schema';
