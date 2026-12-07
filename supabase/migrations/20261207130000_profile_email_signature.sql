-- A rep's email signature (to-do card #8, step 3).
--
-- A few lines of free text, saved once per person in Settings and placed in
-- an email wherever a template says {{rep.signature}}, and at the foot of an
-- email written from nothing. It may itself name {{charity.name}}, so one
-- signature reads right under each charity a rep works for.
--
-- No new security rule. "update own profile" already lets a person change
-- their own row and nobody else's, and a profile is read by its owner.
--
-- `profiles` is shared with CostTooling. One new empty column changes
-- nothing there. The app hides the signature box until the column is here.
--
-- Run in the Supabase SQL editor, with the owner's OK. Not `supabase db push`.

alter table public.profiles
  add column if not exists email_signature text;

-- Have the API pick the new column up at once.
notify pgrst, 'reload schema';
