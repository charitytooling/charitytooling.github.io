// A single in-app round trip. Never read a redirect URL, mailbox address
// or sponsor name from navigation state. Back and reload are ordinary visits.
type Visit = { userId: string; charityId: string; customerId: string };
type Sponsor = { id: string; charity_id: string; archived_at: string | null };

export function mailboxLink(visit: Visit, destination: 'settings' | 'sponsor') {
  return {
    to: destination === 'settings' ? '/settings?section=inboxes' : `/contact/${visit.customerId}`,
    state: { mailboxVisit: visit },
    replace: destination === 'sponsor',
  };
}

export function mailboxVisit(
  state: unknown, action: string, userId?: string | null, charityId?: string | null,
): Visit | null {
  if ((action !== 'PUSH' && action !== 'REPLACE') || !userId || !charityId) return null;
  const visit = (state as { mailboxVisit?: Partial<Visit> } | null)?.mailboxVisit;
  if (visit?.userId !== userId || visit.charityId !== charityId) return null;
  const id = visit.customerId;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(id)) return null;
  return { userId, charityId, customerId: id };
}

export function matchesMailboxSponsor(visit: Visit | null, sponsor?: Sponsor | null) {
  return !!visit && !!sponsor && sponsor.id === visit.customerId &&
    sponsor.charity_id === visit.charityId && sponsor.archived_at === null;
}
