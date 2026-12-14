-- Only run on the empty local migration rehearsal.
\set ON_ERROR_STOP on
begin;
do $$ begin if current_database() <> 'rehearsal' then raise exception 'Local rehearsal only'; end if; end $$;
grant usage on schema public to service_role;
do $$ begin
  assert (select relrowsecurity from pg_class where oid = 'public.sponsor_mail_choices'::regclass);
  assert not exists (select 1 from pg_policies where schemaname='public' and tablename='sponsor_mail_choices');
  assert not has_table_privilege('authenticated','public.sponsor_mail_choices','SELECT, INSERT, UPDATE, DELETE');
  assert not has_table_privilege('anon','public.sponsor_mail_choices','SELECT, INSERT, UPDATE, DELETE');
end $$;
insert into auth.users(id,email) values ('10000000-0000-4000-8000-000000000001','rep@example.test');
insert into public.charities(id,name) values
 ('20000000-0000-4000-8000-000000000001','First charity'),
 ('20000000-0000-4000-8000-000000000002','Second charity');
set local role service_role;
insert into public.sponsor_mail_choices(user_id,charity_id,address,verified_until) values
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','a@work.example',now()+interval '1 day'),
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','b@work.example',now()+interval '1 day');
insert into public.sponsor_mail_choices(user_id,charity_id,challenge,challenge_until) values
 ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',gen_random_uuid(),now()+interval '5 minutes')
on conflict (user_id,charity_id) do update set challenge=excluded.challenge,challenge_until=excluded.challenge_until;
do $$ begin
  assert (select count(*) from public.sponsor_mail_choices) = 2;
  assert (select count(distinct active_inbox_id) from public.sponsor_mail_choices) = 2;
  assert (select count(distinct inbox_revision) from public.sponsor_mail_choices) = 2;
  assert (select bool_and(other_inboxes = '[]'::jsonb) from public.sponsor_mail_choices);
  update public.sponsor_mail_choices
    set other_inboxes = jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(), 'address', 'second@work.example', 'until', now() + interval '2 days'))
    where challenge is not null;
  assert (select other_inboxes->0->>'address' from public.sponsor_mail_choices where challenge is not null) = 'second@work.example';
  assert (select other_inboxes from public.sponsor_mail_choices where challenge is null) = '[]'::jsonb;
  begin
    update public.sponsor_mail_choices set address=null, verified_until=null where challenge is not null;
    raise exception 'Accepted saved inboxes without an active selection';
  exception when check_violation then null;
  end;
  assert (select address from public.sponsor_mail_choices where challenge is not null) = 'a@work.example';
  assert (select address from public.sponsor_mail_choices where challenge is null) = 'b@work.example';
  begin
    update public.sponsor_mail_choices set verified_until=null where challenge is not null;
    raise exception 'Missing expiry was accepted';
  exception when check_violation then null;
  end;
end $$;
reset role;
delete from public.charities where id='20000000-0000-4000-8000-000000000001';
do $$ begin assert (select count(*) from public.sponsor_mail_choices)=1; end $$;
delete from auth.users where id='10000000-0000-4000-8000-000000000001';
do $$ begin assert not exists(select from public.sponsor_mail_choices); end $$;
rollback;
