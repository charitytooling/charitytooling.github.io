import type { Match, Opportunity } from '@/state/prepared';

const prompts = {
  grants: 'What should we share so your grants team can assess whether our work fits your current priorities?',
  donor_services: 'What information helps you introduce a nonprofit like ours to donors who share its goals?',
  executive: 'Where could our work fit with the partnerships your organization is prioritizing this year?',
};

export function personalDraft(row: Opportunity, match?: Match, savedName?: string | null) {
  const first = (savedName?.trim() || match?.full_name || '').replace(/^(mr|ms|mrs|dr|prof)[.]?\s+/i, '').split(/\s+/)[0];
  const greeting = first && !/^[A-Za-z]\.?$/.test(first) ? 'Hi ' + first + ',' :
    match ? 'Hello ' + match.full_name + ',' : 'Hello ' + row.name + ' team,';
  // Replace only the generated sponsor question. Preserve the charity facts,
  // grant year and rep's own closing preference, even if the template changes.
  const blocks = row.body.split('\n\n');
  if (match && match.focus !== 'saved' && blocks.length >= 3) {
    const index = blocks.length - 2;
    const prompt = prompts[match.focus];
    blocks[index] = blocks[index]
      .replace(/ (How do you introduce local nonprofits|Which projects are you|Could you tell me which community projects|What are your current priorities).*?\?$/, ' ' + prompt)
      .replace(/ to learn how a nonprofit can share its work with your donor-advised fund team\.$/, '. ' + prompt);
  }
  return greeting + '\n\n' + blocks.join('\n\n');
}

export function ContactSummary({ match }: { match?: Match }) {
  if (!match) return null;
  return <span className="mt-1 block text-sm text-accent dark:text-blue-300 [overflow-wrap:anywhere]">
    {match.full_name} · {match.email ? 'Email' : match.phone ? 'Phone' : 'Main line'}
  </span>;
}

function Source({ href, label }: { href: string | null; label: string }) {
  if (!href?.startsWith('https://')) return null;
  return <a className="inline-flex min-h-11 items-center text-accent underline dark:text-blue-300" href={href}
    target="_blank" rel="noreferrer">{label} ↗</a>;
}

export function PreparedContact({ match }: { match: Match }) {
  const date = new Date(match.observed_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  return <section className="rounded-xl bg-blue-50 p-3 text-sm dark:bg-blue-950">
    <h3 className="font-semibold">{match.source_kind === 'saved' ? 'Saved contact' : 'Suggested contact'}</h3>
    <p className="mt-1 font-medium">{match.full_name}</p>
    {match.title && <p>{match.title}</p>}
    {match.email && <p className="mt-1 font-medium">{match.email}</p>}
    {match.phone && <p>Listed phone · {match.phone}</p>}
    {!match.email && !match.phone && match.office && <p>Main line · {match.office} · Ask for {match.full_name}</p>}
    {match.source_kind !== 'saved' && <>
      <div className="flex flex-wrap items-center gap-x-2">
        <Source href={match.source_url} label={match.source_kind === 'website' ? 'Organization website' : 'Public filing'} />
        <span>Checked {date}</span>
        {!match.email && !match.phone && <Source href={match.office_source} label="Main line source" />}
      </div>
      <p>{match.email ? 'Check the role and address before saving this person to the team’s contacts.' :
        'Confirm the role and get a direct email before sending.'}</p>
    </>}
  </section>;
}
