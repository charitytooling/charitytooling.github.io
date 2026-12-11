import { useState, type FormEvent } from 'react';
import { askConfirm } from '@/components/ConfirmDialog';
import { refusalWords, tidyDomain } from '@/lib/sponsorMail';
import { refusalWord, useChangeMailDomains, useMailDomains } from '@/state/sponsorMail';

export type MailDomainNotAdded = { domain: string; said: string };

// A charity's mail domains, for a super admin.
//
// "My email with this sponsor" lets a rep see their own Google Mail with a
// sponsor. It is offered only to a rep whose sign-in address is on a domain
// that has been allowed. This card is where a domain is allowed for one
// charity: put it on when the charity is added, take it off at any time.
//
// Putting a domain here is half of it. The mailboxes on that domain must also
// be in a Google Workspace whose own admin has let the app read mail (the
// delegation step, done once for each Workspace), or Google refuses and the
// rep is shown nothing. And a rep only ever sees the mailbox they signed in
// to with the Google button: a domain on this list opens nobody else's mail.
//
// Hidden until the table exists.
//
// `notAdded`: a domain typed on the new-charity form that did not go on. The
// charity was made, and the form sent the person here with the reason. The
// card opens with the domain in its box and the reason under it, so Add can
// be pressed again.
export function MailDomainsCard({ charityId, notAdded }: { charityId: string; notAdded?: MailDomainNotAdded | null }) {
  const list = useMailDomains(charityId, true);
  const change = useChangeMailDomains(charityId);
  const [typed, setTyped] = useState(notAdded?.domain ?? '');
  const [said, setSaid] = useState<string | null>(notAdded ? `${notAdded.domain} was not added. ${notAdded.said}` : null);

  if (!list.data) return null;
  const domains = list.data.domains;

  const run = async (c: { add: string } | { remove: string }) => {
    setSaid(null);
    try {
      await change.mutateAsync(c);
      if ('add' in c) setTyped('');
    } catch (err) {
      setSaid(refusalWords(await refusalWord(err)));
    }
  };

  const add = (e: FormEvent) => {
    e.preventDefault();
    const domain = tidyDomain(typed);
    if (!domain) {
      setSaid(refusalWords('bad-domain'));
      return;
    }
    void run({ add: domain });
  };

  const remove = async (id: string, domain: string) => {
    const yes = await askConfirm(
      `Take ${domain} off? Reps who sign in on this domain will no longer be offered their own mail on a sponsor’s page. Conversations already saved on sponsors stay.`,
      { confirmLabel: 'Take it off' },
    );
    if (yes) void run({ remove: id });
  };

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="font-semibold">Mail domains</h2>
        <p className="text-xs text-ink-500 dark:text-ink-400">
          A rep who signs in with Google on one of these domains can see their own Google Mail with a sponsor, on the sponsor’s page. The
          domain’s Google Workspace must also have let the app read mail, or nothing is shown.
        </p>
      </div>
      {!list.data.key_set && (
        <p className="text-sm text-amber-700 dark:text-amber-400">The app has no Google key yet, so no domain works until it is set.</p>
      )}
      {domains.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">No domain is on this charity’s list.</p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {domains.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-1">
              <span className="break-all text-sm">{d.domain}</span>
              <button
                type="button"
                className="btn-ghost min-h-[44px] shrink-0"
                onClick={() => void remove(d.id, d.domain)}
                disabled={change.isPending}
                aria-label={`Take ${d.domain} off`}
              >
                Take off
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor={`mail-domain-${charityId}`}>
          A domain to add
        </label>
        <input
          id={`mail-domain-${charityId}`}
          className="field min-h-[44px] flex-1"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="example.org"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="submit" className="btn-primary min-h-[44px]" disabled={change.isPending || typed.trim() === ''}>
          Add domain
        </button>
      </form>
      {said && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {said}
        </p>
      )}
    </section>
  );
}
