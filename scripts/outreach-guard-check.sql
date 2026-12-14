-- Only run in the disposable local migration rehearsal.
\set ON_ERROR_STOP on
begin;
do $$ begin if current_database() <> 'rehearsal' then raise exception 'Local rehearsal only'; end if; end $$;
grant usage on schema public to service_role;

do $$
declare
  client text;
begin
  assert (select relrowsecurity from pg_class where oid = 'public.outreach_claims'::regclass);
  foreach client in array array['anon','authenticated'] loop
    assert not has_table_privilege(client, 'public.outreach_claims', 'SELECT, INSERT, UPDATE, DELETE');
    assert not has_function_privilege(client, 'public.claim_outreach(uuid,text,uuid)', 'EXECUTE');
  end loop;
  assert not (select prosecdef from pg_proc where oid = 'public.claim_outreach(uuid,text,uuid)'::regprocedure);
end $$;

insert into public.charities(id, name) values
  ('40000000-0000-4000-8000-000000000001', 'Lake Fund'),
  ('40000000-0000-4000-8000-000000000002', 'Pine Fund');
set local role service_role;
do $$
declare
  lake uuid := '40000000-0000-4000-8000-000000000001';
  pine uuid := '40000000-0000-4000-8000-000000000002';
  message text := repeat('a', 64);
  other text := repeat('b', 64);
  first_try uuid := gen_random_uuid();
  second_try uuid := gen_random_uuid();
begin
  assert public.claim_outreach(lake, message, first_try);
  assert not public.claim_outreach(lake, message, second_try);
  assert public.claim_outreach(pine, message, second_try);
  assert public.claim_outreach(lake, other, second_try);

  -- One statement clock throughout this block. Losing never moves the cutoff.
  update public.outreach_claims set claimed_at = statement_timestamp() - interval '59 seconds'
    where charity_id = lake and fingerprint = message;
  assert not public.claim_outreach(lake, message, second_try);
  assert (select claimed_at = statement_timestamp() - interval '59 seconds' and attempt_id = first_try
    from public.outreach_claims where charity_id = lake and fingerprint = message);

  update public.outreach_claims set claimed_at = statement_timestamp() - interval '60 seconds'
    where charity_id = lake;
  assert public.claim_outreach(lake, message, second_try);
  assert not public.claim_outreach(lake, message, first_try);
  assert not exists (select from public.outreach_claims where charity_id = lake and fingerprint = other);
  assert not public.claim_outreach(pine, message, first_try);
end $$;
reset role;
delete from public.charities where id = '40000000-0000-4000-8000-000000000001';
do $$ begin
  assert not exists (select from public.outreach_claims where charity_id = '40000000-0000-4000-8000-000000000001');
end $$;
rollback;
