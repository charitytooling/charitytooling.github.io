import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal } from '@/components/Modal';
import { NTEE_MAJOR_LABELS, US_STATES, nteeMajorLabel } from '@/lib/bmfLookups';
import { normEin } from '@/lib/approaches';
import { orgToCustomerInsert } from '@/lib/customerHelpers';
import { irsTeosUrl, propublicaUrl } from '@/lib/researchLinks';
import { supabase } from '@/lib/supabase';
import type { Scope } from '@/lib/todayResume';
import { useApproachSignalsFor, useCustomerApproaches } from '@/state/approaches';
import { sortedContacts, useCreateCustomer, useCustomer } from '@/state/customers';
import { ResearchSupply } from './ResearchSupply';
import { ContactSummary, personalDraft, PreparedContact } from './PreparedContact';
import { acceptMatch, usePreparedContacts, type Match, pass, usePreferences, usePrepared, usePreparedSponsor, type Opportunity, type Preferences } from '@/state/prepared';
import { EmailComposer } from './contact/EmailComposer';
import { NextStep } from './contact/NextStep';
import type { Outreach } from './contact/outreach';

const muted = 'text-sm text-ink-600 dark:text-ink-300';
const action = 'inline-flex min-h-11 items-center text-sm font-medium text-accent dark:text-blue-300';
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const place = (row: Opportunity) => [row.city, row.state].filter(Boolean).join(', ');
function reason(row: Opportunity) {
  return [row.team_fit && 'Marked as a fit', row.category_match && nteeMajorLabel(row.category),
    row.region_match && place(row), row.is_daf && 'Donor-advised funds'].filter(Boolean).join(' · ') || 'Private foundation';
}

export function Prepared(scope: Scope) {
  const queue = usePrepared(scope);
  const discovery = usePreparedContacts(scope);
  const matchFor = (row: Opportunity) => discovery.isError ? undefined :
    discovery.data?.find(c => c.slot === row.slot && c.ein === row.ein);
  const [selected, select] = useState<number | null>(null);
  const [settings, configure] = useState(false);
  const [sent, setSent] = useState<Outreach | null>(null);
  const decision = useMutation({ mutationFn: pass, onSuccess: async () => {
    await Promise.all([queue.refetch(), discovery.refetch()]);
    select(null);
  } });
  if (queue.isError) return <p role="alert" className="card text-sm">Couldn’t load Prepared for You.{' '}
    <button className={action} onClick={() => void queue.refetch()}>Try again</button></p>;
  if (!queue.data) return null;
  const items = queue.data;
  const choice = items.find(row => row.slot === selected);
  const remaining = items.filter(item => !item.passed);
  const before = Number(new Intl.DateTimeFormat('en-US', { timeZone: scope.zone, hourCycle: 'h23', hour: '2-digit' }).format(new Date())) < 6;
  return <section aria-labelledby="prepared-heading" className="card !p-0">
    <header className="flex items-center justify-between gap-2 px-4 pt-2">
      <div>
        <h2 className="font-semibold" id="prepared-heading">Prepared for You</h2>
        <p className={muted}>{items.length ? items.length + ' of 5 opportunities · Email drafts' : 'Every morning at 6 · Charity time'}</p>
      </div>
      <button className={action} onClick={() => configure(true)}>Preferences</button>
    </header>
    {items.length > 0 && discovery.isError && <p role="alert" className={muted + ' px-4'}>
      Couldn’t check suggested contacts. <button className={action} onClick={() => void discovery.refetch()}>Try again</button>
    </p>}
    {!items.length ? <p className={muted + ' p-4'}>{before ? 'Your next batch will appear here this morning.' :
      'No suggestions yet. Check your preferences or try again after the next refresh.'}</p> :
      <ol className="mt-3 divide-y divide-ink-100 border-t border-ink-100 dark:divide-ink-800 dark:border-ink-800">
        {remaining.map(row => <li key={row.slot}>
          <button className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-ink-50 dark:hover:bg-ink-800"
            onClick={() => { decision.reset(); select(row.slot); }}>
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700 dark:bg-blue-950 dark:text-blue-200">{row.slot}</span>
            <span className="min-w-0 flex-1"><span className="block font-medium">{row.name}</span>
              <span className={muted}>{reason(row)}</span>
              <ContactSummary match={matchFor(row)} /></span>
            <span aria-hidden="true" className="text-xl text-ink-500">›</span>
          </button>
        </li>)}
      </ol>}
    {items.length > 0 && items.length < 5 && <p className={muted + ' px-4 pb-3'}>Only {items.length} eligible matches today after checking fit, contact history and team overlap.</p>}
    {remaining.length < items.length && <details className="px-4 py-2 text-sm">
      <summary className="cursor-pointer py-2">Passed today ({items.length - remaining.length})</summary>
      {items.filter(row => row.passed).map(row => <div key={row.slot} className="flex items-center justify-between gap-3">
        {row.name}<button className={action} disabled={decision.isPending} onClick={() => decision.mutate(row)}>Undo</button>
      </div>)}
      {decision.isError && <p role="alert">Couldn’t update your decision. Try again.</p>}
    </details>}
    <ResearchSupply {...scope} />
    {settings && <PreferencesDialog scope={scope} close={() => configure(false)} />}
    {choice && <Review key={choice.ein} match={matchFor(choice)} checking={discovery.isPending} row={choice} close={() => select(null)} sent={setSent}
      pass={() => decision.mutate(choice)} saving={decision.isPending} failed={decision.isError} />}
    {sent && <NextStep to={sent} onClose={() => setSent(null)} />}
  </section>;
}

function PreferencesDialog({ scope, close }: { scope: Scope; close: () => void }) {
  const settings = usePreferences(scope);
  const [edit, change] = useState<Preferences>();
  const prefs = edit ?? settings.data;
  const save = useMutation({
    mutationFn: async (value: Preferences) => {
      const { error } = await supabase.from('prepared_preferences').upsert(value, { onConflict: 'charity_id,rep_id' });
      if (error) throw error;
    },
    onSuccess: close,
  });
  return <Modal title="Morning preferences" onClose={close}>
    {settings.isError ? <p role="alert">Couldn’t load preferences. Close and try again.</p> :
      !prefs ? <p role="status">Loading…</p> : <div className="space-y-4">
        <p className={muted}>Just for you at this charity. These priorities influence your next five suggestions at 6 a.m. ({scope.zone}).</p>
        <label className="block"><span className="label">Prioritize a state</span>
          <select className="field" value={prefs.region ?? ''} onChange={e => change({ ...prefs, region: e.target.value || null })}>
            <option value="">Use charity location</option>
            {US_STATES.map(state => <option key={state}>{state}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">Prioritize a cause</span>
          <select className="field" value={prefs.category ?? ''} onChange={e => change({ ...prefs, category: e.target.value || null })}>
            <option value="">Use charity classification</option>
            {Object.entries(NTEE_MAJOR_LABELS).filter(([key]) => key !== 'Z').map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="block"><span className="label">End my email by asking for</span>
          <select className="field" value={prefs.ask} onChange={e => change({ ...prefs, ask: e.target.value as Preferences['ask'] })}>
            <option value="intro">An introduction</option><option value="call">A 15-minute call</option>
            <option value="summary">Permission to send an overview</option>
          </select>
        </label>
        <p className={muted}>Drafts use your profile name and “What we do” from charity details. Nothing is sent automatically.</p>
        {save.isError && <p role="alert">Couldn’t save these preferences. Try again.</p>}
        <button className="btn-primary w-full" disabled={save.isPending} onClick={() => save.mutate(prefs)}>Save preferences</button>
      </div>}
  </Modal>;
}

function Research({ row }: { row: Opportunity }) {
  const subject = { ...row, display_name: row.name, address_line1: null, postal_code: null };
  const category = nteeMajorLabel(row.category);
  return <div className="space-y-2 text-sm">
    <h3 className="text-base font-semibold">Why this opportunity</h3>
    <ul className="list-disc space-y-1 pl-4">
      {row.team_fit && <li>Your team marked this sponsor as a fit.</li>}
      {row.region_match && <li>{place(row)} matches your target state.</li>}
      {row.category_match && <li>The IRS classification matches your focus on {category || row.category}.</li>}
      {row.grants != null && row.grant_year && <li>NPT donor-advised fund history shows {money.format(row.grants)} in grants in {row.grant_year} across all recipients.</li>}
    </ul>
    <div className="rounded-xl bg-ink-50 px-3 pt-3 dark:bg-ink-800">
      <p className="font-medium">{row.is_daf ? 'Donor-advised fund sponsor' : 'Private foundation'} · {place(row)}</p>
      <p className={muted}>IRS Business Master File · EIN {row.ein}</p>
      {row.assets != null && <p className={muted}>{money.format(row.assets)} reported assets{row.tax_period && ' · ' + row.tax_period.slice(0,4) + ' filing'}</p>}
      <div className="flex gap-5">
        <a className={action} href={irsTeosUrl(subject) ?? undefined} target="_blank" rel="noreferrer">IRS record ↗</a>
        <a className={action} href={propublicaUrl(subject) ?? undefined} target="_blank" rel="noreferrer">Filings ↗</a>
      </div>
    </div>
    <p className={muted}>Confirm current priorities and whether introductions are welcome. Funding availability is unknown.</p>
  </div>;
}

type ReviewProps = { match?: Match; checking: boolean; row: Opportunity; close: () => void; pass: () => void; saving: boolean; failed: boolean; sent: (to: Outreach) => void };
function Review({ match, checking, row, close, pass, saving, failed, sent }: ReviewProps) {
  const lookup = usePreparedSponsor(row);
  const create = useCreateCustomer();
  const record = useCustomer(lookup.data ?? undefined);
  const sponsor = record.data;
  const approaches = useCustomerApproaches(sponsor?.id, true);
  const signals = useApproachSignalsFor(row.charity_id, [row.ein], true);
  const [person, choose] = useState<string>();
  const [copy, copyStatus] = useState('');
  const [draft, write] = useState<{ person: string; address: string; subject: string; body: string }>();
  const save = useMutation({
    mutationFn: async () => {
      // Insert only, never overwrite a teammate's concurrent save.
      const { data, error } = await supabase.from('bmf_orgs').select('*').eq('ein', row.ein).eq('status', '01').single();
      if (error) throw error;
      await create.mutateAsync({ ...orgToCustomerInsert(data, row.charity_id), created_by: row.rep_id });
    },
    onSettled: async () => { await lookup.refetch(); },
  });
  const contacts = sortedContacts(sponsor?.charity_id === row.charity_id ? sponsor : null).filter(c => c.email?.trim() && c.charity_id === row.charity_id);
  const client = useQueryClient();
  const suggested = match && match.customer_id === sponsor?.id ? match : undefined;
  const active = person || suggested?.contact_id;
  const to = active ? contacts.find(c => c.id === active) : suggested ? undefined : contacts[0];
  const current = !person || person === suggested?.contact_id ? suggested : undefined;
  const body = personalDraft(row, current, to?.first_name);
  const accept = useMutation({
    mutationFn: async (candidate: Match) => {
      const id = await acceptMatch(candidate);
      const result = await record.refetch();
      const saved = result.data?.customer_contacts.find(c => c.id === id && c.charity_id === row.charity_id);
      if (result.isError || !saved || saved.email !== candidate.email || !saved.email ||
        result.data?.id !== candidate.customer_id) throw new Error('Review the saved recipient');
      return { person: id, address: saved.email, subject: row.subject, body: personalDraft(row, candidate) };
    },
    onSuccess: value => write(value),
    onSettled: () => {
      for (const key of ['customers', 'research-findings', 'prepared-contacts']) {
        void client.invalidateQueries({ queryKey: [key] });
      }
    },
  });
  const lockedFor = signals.data?.get(row.ein)?.mine_charity_name;
  const loading = checking || lookup.isFetching || lookup.isPending || (!!lookup.data && (record.isPending || record.isFetching || approaches.isPending)) || signals.isPending;
  const error = lookup.isError || record.isError || approaches.isError || signals.isError;
  const unavailable = sponsor && (sponsor.charity_id !== row.charity_id || normEin(sponsor.ein) !== row.ein ||
    sponsor.archived_at || sponsor.fit === 'not_fit' || (sponsor.preferred_contact_method && sponsor.preferred_contact_method !== 'email') ||
    approaches.data?.some(a => !a.closed_at || a.outcome === 'declined') ||
    (sponsor.last_contacted_at && Date.parse(sponsor.last_contacted_at) >= Date.now() - 60 * 86400000));
  if (draft && sponsor) return <EmailComposer customer={sponsor} prepared={draft} initialContactId={draft.person}
    lockedFor={lockedFor} onClose={close} onSent={sent} />;

  return <Modal title={row.name} onClose={close}>
    <div className="space-y-4 [overflow-wrap:anywhere]">
      {!loading && !error && !unavailable && !lockedFor && current && <PreparedContact match={current} />}
      <Research row={row} />
      <div className="space-y-2 border-t border-ink-200 pt-3 dark:border-ink-700">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">Email draft</h3>
          <button className={action} disabled={loading || error || !!unavailable || !!lockedFor} onClick={async () => {
            try { await navigator.clipboard.writeText(body); copyStatus('Draft copied'); }
            catch { copyStatus('Select the text to copy it manually.'); }
          }}>Copy draft</button>
        </div>
        {copy && <p role="status" className={muted}>{copy}</p>}
        {!loading && !error && !unavailable && !!contacts.length && <label className="block">
          <span className="label">Confirm recipient</span>
          <select className="field" disabled={accept.isPending} value={to?.id ?? ''} onChange={e => { copyStatus(''); choose(e.target.value); }}>
            {suggested?.finding_id ? <option value="">{suggested.full_name} · Suggested</option>
              : !to && <option value="">Choose a person</option>}
            {contacts.map(c => <option key={c.id} value={c.id}>{c.email}</option>)}
          </select>
        </label>}
        <p className="text-sm font-semibold">{row.subject}</p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{body}</p>
      </div>
      {error ? <p role="alert">Couldn’t check the sponsor. Reopen this opportunity to retry.</p>
        : loading ? <p role="status">Checking current contacts…</p>
        : unavailable || lockedFor ? <p role="status">The sponsor’s status or contact history changed. Check Saved before starting outreach.</p>
        : !sponsor ? <>
          <p className={muted}>No confirmed recipient yet. Save this organization and add a contact before emailing.</p>
          {save.isError && <p role="alert">Couldn’t save this organization. Check the current IRS record and try again.</p>}
          <button className="btn-primary w-full" disabled={save.isPending || saving} onClick={() => save.mutate()}>Add to Saved</button>
        </> : current?.finding_id && current.email ? <>
          <button className="btn-primary w-full" disabled={saving || accept.isPending}
            onClick={() => accept.mutate(current)}>{accept.isPending ? 'Saving…' : 'Save contact and review email'}</button>
          <p className={muted}>Nothing is sent until you review and send the email.</p>
        </> : to?.email ? <button className="btn-primary w-full" disabled={saving} onClick={() =>
          write({ person: to.id, address: to.email!.trim(), subject: row.subject, body })}>Review and edit email</button>
        : <Link className="btn-primary w-full" to={'/update?id=' + sponsor.id}>{current ? 'Add or confirm email' : 'Add a contact'}</Link>}
      {accept.isError && <p role="alert">Couldn’t confirm this suggestion. Check Saved before continuing.</p>}
      <div className="flex items-center justify-between gap-2">
        {sponsor && <Link className={action} to={'/contact/' + sponsor.id}>View history</Link>}
        <button className={action + ' ml-auto'} disabled={saving || save.isPending || accept.isPending} onClick={pass}>Pass</button>
      </div>
      {failed && <p role="alert">Couldn’t save your decision. Try again.</p>}
    </div>
  </Modal>;
}
