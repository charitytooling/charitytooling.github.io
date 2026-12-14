// sponsor-mail: a rep's own Google Mail with one sponsor.
//
// Body: { action, ... }
//
//   status  { charity_id? }
//     Whether the signed-in person's mailbox can be read at all: the key is
//     set, the person's sign-in address is on an allowed Workspace domain
//     (the secret's, or one on that charity's own list), and Google hands out
//     a token for that mailbox and names it back. Always answers 200, { ok: true, available }. The page
//     shows nothing at all while `available` is false, but for the one case
//     below.
//   list    { charity_id, customer_id, page_token? }
//     The conversations in the caller's own mailbox to or from the sponsor's
//     known addresses (the sponsor's people in the database, never an address
//     from the request), newest first, a page at a time, by their headers
//     alone. Nothing is kept.
//   open    { charity_id, customer_id, thread_id }
//     One of those conversations, with each mail's words. Only mail the
//     sponsor is on; a reply among colleagues is left out and counted.
//     Nothing is kept.
//   save    { charity_id, customer_id, thread_id }
//     Keeps that conversation on the sponsor: one row for the conversation
//     (sponsor_mail_threads) and one per mail the sponsor is on
//     (sponsor_mail_messages), as plain words, with attachment names and no
//     files. Saving again brings in mail that has arrived since; a mail
//     already kept is not written twice. From then on every member of the
//     charity reads it on the sponsor's page.
//   untag   { saved_id }
//     Takes a saved conversation off: its row and every mail under it are
//     deleted. The rep who saved it, or an admin of the charity. Google is
//     not asked, so it works even after the mailbox can no longer be read.
//
//   domains        { charity_id }
//   domain_add     { charity_id, domain }
//   domain_remove  { charity_id, domain_id }
//     A charity's own list of mail domains (sponsor_mail_domains), for a super
//     admin alone: read it, put a domain on it, take one off. Each answers
//     with the list as it now stands. A domain on the list lets that
//     charity's reps be asked about on that domain; the mailbox must still be
//     in a Workspace that has granted this key the read, or Google refuses.
//
//   reading  { off? }
//     The caller's own switch for all of the above. `off: true` turns mail
//     reading off for them: from then on the function asks Google nothing
//     for this person, in any charity, and every action that reads their
//     mailbox answers as it does for someone whose mailbox cannot be read.
//     `off: false` turns it back on. Without `off` it only reads the switch.
//     Answers { ok: true, ready, off }; `ready` is false until the database
//     can keep the choice. The choice is one row (sponsor_mail_off) that
//     nobody signed in can read, so nobody but the person learns it. What is
//     already saved on sponsors is not touched, and `untag` still works.
//
// Unfiled mail: the rep's own mail that the app cannot yet tie to a sponsor
// (the rule is in _shared/unfiled_mail.ts). Shown on the Calls page.
//
//   unfiled       { charity_id, q? }
//     Without `q`: conversations from the last thirty days with somebody
//     whose address is on no sponsor, at a domain one of the charity's
//     sponsors has (a person's address or the website), public mail domains
//     left out. With `q`: the newest conversations with that address or
//     name, whatever the domain. By their headers alone: the subject, the
//     other party, the date. Nothing is kept.
//   unfiled_open  { charity_id, thread_id, other }
//     One of them with its words: the mail the other party's organization is
//     on. Nothing is kept.
//   file          { charity_id, customer_id, thread_id, other, contact_id? }
//     Keeps the conversation on a sponsor, the way `save` does. `other` is
//     the outside address it is filed by; it must be on the conversation.
//   aside         { charity_id, thread_id, back? }
//     "Not a sponsor": the conversation stops being offered to this rep in
//     this charity. Only Google's id for it is kept (sponsor_mail_set_aside),
//     in a row nobody else can read. `back: true` deletes the row.
//   aside_list    { charity_id }
//     What the rep set aside, read live by its headers, for putting back.
//
// mailbox_setting / mailbox_begin / mailbox_review / mailbox_verify / mailbox_cancel / mailbox_reset:
// mailbox_select / mailbox_remove accept only a saved inbox_id in the current scope.
// inbox_list / inbox_open / inbox_save use that same ID for a sponsor only.
// They do not switch the default mailbox or grant access to other mail.
// Optional SPONSOR_MAIL_CLIENT_ID enables charity-specific inboxes with
// its own Google proof. A verified choice takes precedence over the legacy
// identity lookup below. It never grants app sign-in or changes membership.
//
// Legacy selection. Whose mailbox: one the caller has proved is theirs by signing in to Google
// as that very address, and no other. The Auth server keeps each such proof
// as a Google identity on the account: the address they sign in with, and any
// further one they connected in Settings ("Connect a Google mailbox"), which
// sends them through Google's own sign-in for it. Nobody, an admin included,
// can attach a mailbox to someone else's account by typing it.
//
// Which of them: the one on a domain allowed for the charity in the request.
// A domain on that charity's own list comes before the secret's list, and the
// sign-in address before a connected one. So a person with a mailbox at each
// of two charities reads, in each charity, the mailbox that belongs to it.
// No request can name a mailbox: one that tries (`mailbox`, `as`, `email`,
// `user_id`) is refused before anything is read. An agent connected for a
// person (an OAuth client's token) is refused too: only the person, in the
// app, reads their mail.
//
// And only in a session made by signing in with Google. An admin
// can hand a member a sign-in link or a temporary password (admin-reset), and
// a test account is signed in by a link (test-sign-in): a session made any of
// those ways is in the member's account without being the member, and reads
// no mail. `status` then answers { available: false, sign_in_with_google:
// true } so the page can say how to get in. When the caller has turned
// reading off, `status` answers { available: false, reading_off: true } and
// nothing else, so Settings can offer to turn it back on. When the charity has a list of
// its own and none of the caller's proved addresses is on it, `status`
// answers { available: false, connect: true, domains } so the page can say
// which mailbox to connect. When it is available it names the address in
// use (`address`), to the caller alone: it is their own.
//
// What Google is asked for: a token for the one scope gmail.readonly. The
// function cannot send, label, move or delete mail.
//
// Secrets (set by the owner; never in the repo):
//   SPONSOR_MAIL_GOOGLE_KEY  the service account's JSON key
//   SPONSOR_MAIL_DOMAINS     Workspace domains allowed for every charity, split
//                            by commas. May be left unset once charities have
//                            lists of their own.
//
// The log holds counts and Google's status codes. Never an address, a
// subject or a word of a mail.

import { verifyMailboxProof } from './google-proof.ts';
import { handleOptions, json, refusal } from '../_shared/cors.ts';
import { isOAuthClientToken, requireUser, serviceClient, userClient } from '../_shared/supabase.ts';
import {
  GoogleRefusal,
  allowedDomains,
  cleanAddress,
  domainOf,
  gmailProfile,
  gmailThreadFull,
  gmailThreadHeaders,
  gmailThreads,
  googleToken,
  isLive,
  readMail,
  sponsorAddresses,
  sponsorMail,
  sponsorQuery,
  type Mail,
} from '../_shared/sponsor_mail.ts';
import {
  MAX_ASIDE_SHOWN,
  MAX_SCAN,
  MAX_SHOWN,
  findSearch,
  isCandidate,
  knownOf,
  lookAt,
  newestFirst,
  otherParty,
  outsiders,
  searchWords,
  sponsorSide,
  stillOffered,
  unfiledSearches,
  type Known,
  type PersonRow,
  type Seen,
  type SponsorRow,
} from '../_shared/unfiled_mail.ts';

type AsCaller = ReturnType<typeof userClient>;
type Service = ReturnType<typeof serviceClient>;
type DbError = { code?: string; message?: string } | null;

// The database's words for "that table is not there": the migration has not
// been run yet.
const noTable = (e: DbError) => !!e && (e.code === '42P01' || e.code === 'PGRST205');

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Gmail's ids for a conversation are short hex words.
const THREAD_ID = /^[0-9a-zA-Z_-]{6,64}$/;
// How many domains one charity's list may hold.
const MAX_DOMAINS = 20;
// A request may not say whose mailbox to read.
const NAMES_A_MAILBOX = ['mailbox', 'as', 'email', 'user_id', 'user', 'sub', 'impersonate'];

// How a session was made, as the Auth server writes it into the token (`amr`).
// Only these may be on a session that reads mail: a Google sign-in, and what
// keeps such a session going. A password, a sign-in link, a recovery or an
// invite is not on the list.
const SESSION_OK = ['oauth', 'token_refresh', 'totp'];

// The platform has already checked the token's signature (verify_jwt), and
// requireUser asks the Auth server about it again, so the claim is read as it
// stands.
function sessionMethods(req: Request): string[] {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  const part = token.split('.')[1];
  if (!part) return [];
  try {
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/');
    const claims = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    if (!Array.isArray(claims?.amr)) return [];
    return claims.amr.map((m: unknown) => (typeof m === 'string' ? m : typeof (m as { method?: unknown })?.method === 'string' ? (m as { method: string }).method : '?'));
  } catch {
    return [];
  }
}

type Caller = {
  email?: string | null;
  email_confirmed_at?: string | null;
  identities?: { provider?: string; identity_data?: Record<string, unknown> | null }[] | null;
};

// This session was made by signing in with Google.
function signedInWithGoogle(req: Request): boolean {
  const methods = sessionMethods(req);
  return methods.includes('oauth') && methods.every((m) => SESSION_OK.includes(m));
}

// The addresses this account has proved are its own at Google: one for each
// Google identity the Auth server holds for it. An identity exists only
// because the person went through Google's sign-in as that address.
function provedAtGoogle(user: Caller): string[] {
  const out: string[] = [];
  for (const i of user.identities ?? []) {
    if (i.provider !== 'google' || i.identity_data?.email_verified === false) continue;
    const a = cleanAddress(i.identity_data?.email);
    if (a && !out.includes(a)) out.push(a);
  }
  return out;
}

const log = (line: Record<string, unknown>) => console.log(JSON.stringify({ fn: 'sponsor-mail', ...line }));

// The caller's own switch for mail reading (sponsor_mail_off: a row means
// off). The table is read with the service role and always by the caller's
// own id: nobody signed in can read it at all. 'no-table': the migration has
// not been run, and reading is on as it was before. 'unknown': the row could
// not be read, and then nothing is read from Google either.
type Reading = 'on' | 'off' | 'no-table' | 'unknown';
async function readingOf(service: Service, userId: string): Promise<Reading> {
  const { data, error } = await service.from('sponsor_mail_off').select('user_id').eq('user_id', userId).limit(1);
  if (noTable(error)) return 'no-table';
  if (error) return 'unknown';
  return ((data ?? []) as unknown[]).length > 0 ? 'off' : 'on';
}

class Refused extends Error {
  status: number;
  constructor(status: number, word: string) {
    super(word);
    this.status = status;
  }
}

// The charity's own list of mail domains, read as the caller: the database
// shows a charity's list only to its members, so naming a charity one is not
// in adds nothing. No charity named, no table yet, or a read that failed: none.
async function charityDomains(supabase: AsCaller, charityId: string | null): Promise<string[]> {
  if (!charityId) return [];
  const { data, error } = await supabase.from('sponsor_mail_domains').select('domain').eq('charity_id', charityId).limit(MAX_DOMAINS);
  if (error) return [];
  return allowedDomains(((data ?? []) as { domain: string }[]).map((r) => r.domain).join(','));
}

// Mailbox-only verification is separate from Supabase identity linking.
// IDs come from the authenticated request. A Google-signed address is the
// only way to change the choice. A cancelled challenge keeps the old choice.
type Inbox = { id: string; address: string; until: string };
type Choice = {
  address: string | null; verified_until: string | null; challenge: string | null; challenge_until: string | null;
  active_inbox_id: string; inbox_revision: string; other_inboxes: Inbox[];
};

function inboxesFor(choice: Choice | null | 'missing'): Inbox[] {
  if (!choice || choice === 'missing' || !choice.address || !choice.verified_until) return [];
  return [{ id: choice.active_inbox_id, address: choice.address, until: choice.verified_until }, ...choice.other_inboxes];
}

// One compare-and-set swaps the active inbox and the saved ones together.
// Invalidate older Google prompts too. No switch extends a verification.
function inboxUpdate(active: Inbox, others: Inbox[]) {
  return {
    active_inbox_id: active.id, address: active.address, verified_until: active.until,
    other_inboxes: others, inbox_revision: crypto.randomUUID(), challenge: null, challenge_until: null,
  };
}
const choiceTable = 'sponsor_mail_choices';
const googleClient = () => Deno.env.get('SPONSOR_MAIL_CLIENT_ID')?.trim() || '';
const current = (until: string | null) => !!until && Date.parse(until) > Date.now();

async function choiceFor(service: Service, userId: string, charityId: string): Promise<Choice | null | 'missing'> {
  const { data, error } = await service.from(choiceTable).select('address,verified_until,challenge,challenge_until,active_inbox_id,inbox_revision,other_inboxes')
    .eq('user_id', userId).eq('charity_id', charityId).maybeSingle();
  if (noTable(error) && !googleClient()) return 'missing';
  if (error) throw new Refused(503, 'not-ready');
  return data as Choice | null;
}

function eligibleInboxes(inboxes: Inbox[], domains: string[], enabled: boolean, signedIn: boolean, reading: Reading) {
  if (!enabled || !signedIn || reading !== 'on') return [];
  return inboxes.filter(i => current(i.until) && domains.includes(domainOf(i.address)));
}

// Resolve an opaque ID against this caller's verified inboxes, including
// non-default ones. A missing or stale ID must never use the login mailbox.
async function sponsorInbox(
  req: Request, supabase: AsCaller, user: Caller & { id: string }, charityId: string, inboxId: string,
) {
  if (!UUID.test(charityId) || !UUID.test(inboxId)) throw new Refused(400, 'missing-fields');
  await requireMember(supabase, user.id, charityId);
  const service = serviceClient();
  const [choice, domains, reading] = await Promise.all([
    choiceFor(service, user.id, charityId), charityDomains(supabase, charityId), readingOf(service, user.id),
  ]);
  const key = Deno.env.get('SPONSOR_MAIL_GOOGLE_KEY');
  const signedIn = signedInWithGoogle(req) && !!user.email_confirmed_at;
  const eligible = eligibleInboxes(inboxesFor(choice), domains, !!key && !!googleClient(), signedIn, reading);
  const inbox = eligible.find(i => i.id === inboxId);
  if (!key || !inbox) throw new Refused(403, 'not-available');
  return { mailbox: inbox.address, key, until: inbox.until };
}

async function mailboxSetting(
  req: Request, supabase: AsCaller, user: Caller & { id: string }, charityId: string, action: string, credential: string, nonce: string, inboxId: string,
) {
  if (!UUID.test(charityId)) throw new Refused(400, 'missing-fields');
  await requireMember(supabase, user.id, charityId);
  const service = serviceClient();
  const who = { charity_id: charityId, user_id: user.id };
  if (action === 'mailbox_cancel') {
    // An old window must never cancel a newer attempt or erase a saved choice.
    if (!UUID.test(nonce)) throw new Refused(400, 'missing-fields');
    const { error } = await service.from(choiceTable).update({ challenge: null, challenge_until: null })
      .eq('user_id', user.id).eq('charity_id', charityId).eq('challenge', nonce);
    if (error) throw new Refused(503, 'not-ready');
    return { ok: true };
  }
  const clientId = googleClient();
  const key = Deno.env.get('SPONSOR_MAIL_GOOGLE_KEY');
  const domains = await charityDomains(supabase, charityId);
  const choice = await choiceFor(service, user.id, charityId);
  const inboxes = inboxesFor(choice);
  const signedIn = signedInWithGoogle(req) && !!user.email_confirmed_at;
  const enabled = !!clientId && !!key && domains.length > 0 && choice !== 'missing';
  if (action === 'mailbox_setting') {
    const saved = choice !== 'missing' && choice?.address ? choice : null;
    const reading = await readingOf(service, user.id);
    return {
      ok: true, enabled, domains, signed_in: signedIn, inboxes, reading_off: reading === 'off',
      sponsor_inboxes: eligibleInboxes(inboxes, domains, enabled, signedIn, reading),
      selected: saved?.address ?? null, until: saved?.verified_until ?? null,
    };
  }
  if (action === 'mailbox_remove' || action === 'mailbox_reset' || action === 'mailbox_select') {
    const reset = action === 'mailbox_reset';
    if (!reset && !UUID.test(inboxId)) throw new Refused(400, 'missing-fields');
    if (!choice || choice === 'missing') {
      if (reset) return { ok: true };
      throw new Refused(409, 'inbox-changed');
    }
    const chosen = reset ? inboxes[0] : inboxes.find(i => i.id === inboxId);
    if (!chosen && !reset) throw new Refused(409, 'inbox-changed');
    const others = inboxes.filter(i => i !== chosen);
    let active: Inbox | undefined;
    let remaining: Inbox[] = [];
    if (action === 'mailbox_select' && chosen) {
      if (!enabled || !key) throw new Refused(503, 'not-ready');
      if (!signedIn) throw new Refused(403, 'google-sign-in');
      if (await readingOf(service, user.id) !== 'on') throw new Refused(403, 'reading-off');
      if (!current(chosen.until)) throw new Refused(400, 'verify-again');
      if (!domains.includes(domainOf(chosen.address))) throw new Refused(400, 'wrong-domain');
      active = chosen;
      remaining = others;
    } else {
      // Removal remains possible after expiry or loss of a Workspace domain.
      // A cached one-inbox client must never erase a whole list.
      if (chosen === inboxes[0] && others.length) throw new Refused(409, 'switch-first');
      [active, ...remaining] = others;
    }
    const table = service.from(choiceTable);
    const mutation = active ? table.update(inboxUpdate(active, remaining)) : table.delete();
    const { data, error } = await mutation.eq('user_id', user.id).eq('charity_id', charityId)
      .eq('inbox_revision', choice.inbox_revision).select('user_id').maybeSingle();
    if (error) throw new Refused(503, 'not-ready');
    if (!data) throw new Refused(409, 'inbox-changed');
    return { ok: true };
  }
  if (!enabled || !key || choice === 'missing') throw new Refused(503, 'not-ready');
  if (!signedIn) throw new Refused(403, 'google-sign-in');
  if (await readingOf(service, user.id) !== 'on') throw new Refused(403, 'reading-off');
  if (action === 'mailbox_begin') {
    const challenge = crypto.randomUUID();
    const { error } = await service.from(choiceTable).upsert({
      ...who, challenge, challenge_until: new Date(Date.now() + 300_000).toISOString(),
    }, { onConflict: 'user_id,charity_id' });
    if (error) throw new Refused(503, 'not-ready');
    return { ok: true, nonce: challenge, client_id: clientId };
  }
  if (!choice?.challenge || !current(choice.challenge_until) || !credential || credential.length > 8192) {
    throw new Refused(400, 'verify-again');
  }
  const address = cleanAddress(await verifyMailboxProof(credential, clientId, choice.challenge));
  if (!address) throw new Refused(400, 'verify-again');
  if (!domains.includes(domainOf(address))) throw new Refused(400, 'wrong-domain');
  // Review the signed address without opening Gmail or changing the selection.
  // Confirmation repeats the proof and all eligibility checks.
  if (action === 'mailbox_review') return { ok: true, address };
  // Check Workspace availability before replacing a working connection.
  const profile = await gmailProfile(await googleToken(key, address));
  if (cleanAddress(profile.emailAddress) !== address) throw new Refused(403, 'mailbox-mismatch');
  // The provider may have taken long enough for access to change.
  await requireMember(supabase, user.id, charityId);
  if (await readingOf(service, user.id) !== 'on') throw new Refused(403, 'reading-off');
  if (!(await charityDomains(supabase, charityId)).includes(domainOf(address))) throw new Refused(400, 'wrong-domain');
  const until = new Date(Date.now() + 90 * 86_400_000).toISOString();
  // Renew this address in place, or add a newly verified inbox. Existing
  // addresses keep both their opaque ID and their original deadline.
  const id = inboxes.find(i => i.address === address)?.id ?? crypto.randomUUID();
  const { data, error } = await service.from(choiceTable)
    .update(inboxUpdate({ id, address, until }, inboxes.filter(i => i.address !== address)))
    .eq('inbox_revision', choice.inbox_revision)
    .eq('user_id', user.id).eq('charity_id', charityId).eq('challenge', choice.challenge)
    .gt('challenge_until', new Date(Date.now()).toISOString()).select('address').maybeSingle();
  if (error) throw new Refused(503, 'not-ready');
  if (!data) throw new Refused(400, 'verify-again');
  return { ok: true, address, until };
}

// The caller's own mailbox, or why it cannot be read. Never throws: `status`
// turns every "why" into "not available" and says nothing more.
async function ownMailbox(
  req: Request,
  user: Caller & { id: string },
  supabase: AsCaller,
  charityId: string | null,
  reading: Reading,
): Promise<
  { mailbox: string; key: string; until?: string } | { off: 'switched-off' | 'cannot-tell' | 'not-set-up' | 'no-address' | 'domain' | 'sign-in' } | { off: 'connect'; domains: string[] }
> {
  // The person's own switch comes before everything: with it off, no mailbox
  // of theirs is looked for. If the switch cannot be read, nothing is read.
  if (reading === 'off') return { off: 'switched-off' };
  if (reading === 'unknown') return { off: 'cannot-tell' };
  const key = Deno.env.get('SPONSOR_MAIL_GOOGLE_KEY') ?? '';
  if (!key) return { off: 'not-set-up' };
  const forAll = allowedDomains(Deno.env.get('SPONSOR_MAIL_DOMAINS'));
  const forCharity = await charityDomains(supabase, charityId);
  if (forAll.length === 0 && forCharity.length === 0) return { off: 'not-set-up' };
  // The account's own address must be one somebody has proved.
  const signIn = user.email_confirmed_at ? cleanAddress(user.email) : null;
  if (!signIn) return { off: 'no-address' };
  // A deliberate choice is scoped to this charity. Never fall through to
  // a different mailbox after expiry, a domain change or a setup failure.
  const choice = charityId ? await choiceFor(serviceClient(), user.id, charityId) : null;
  if (choice && choice !== 'missing' && choice.address && charityId) {
    await requireMember(supabase, user.id, charityId);
    if (!signedInWithGoogle(req)) return { off: 'sign-in' };
    if (reading !== 'on' || !googleClient() || !current(choice.verified_until) || !forCharity.includes(domainOf(choice.address))) {
      return { off: 'connect', domains: forCharity };
    }
    return { mailbox: choice.address, key, until: choice.verified_until! };
  }
  // Every address proved at Google, the sign-in address first, the rest in a
  // fixed order; then the charity's own domains before the secret's.
  const proved = provedAtGoogle(user);
  const inOrder = [...proved.filter((a) => a === signIn), ...proved.filter((a) => a !== signIn).sort()];
  const mine = [...inOrder.filter((a) => forCharity.includes(domainOf(a))), ...inOrder.filter((a) => forAll.includes(domainOf(a)))];
  if (mine.length === 0) {
    // Their sign-in address would do, but Google has never vouched for it.
    if (forCharity.includes(domainOf(signIn)) || forAll.includes(domainOf(signIn))) return { off: 'sign-in' };
    // The charity has a list and they have no mailbox on it: one can be connected.
    return forCharity.length > 0 ? { off: 'connect', domains: forCharity } : { off: 'domain' };
  }
  if (!signedInWithGoogle(req)) return { off: 'sign-in' };
  return { mailbox: mine[0], key };
}

// The sponsor's addresses, read as the caller: the database's own rules decide
// whether this person may see this sponsor at all.
async function addressesOf(
  supabase: AsCaller,
  charityId: string,
  customerId: string,
  mailbox: string,
): Promise<{ addresses: string[]; personOf: Map<string, string> }> {
  const { data: sponsor, error } = await supabase
    .from('customers')
    .select('id, charity_id')
    .eq('id', customerId)
    .eq('charity_id', charityId)
    .maybeSingle();
  if (error) throw new Refused(500, 'failed');
  if (!sponsor) throw new Refused(404, 'not-found');
  const { data: people, error: peopleError } = await supabase
    .from('customer_contacts')
    .select('id, email')
    .eq('customer_id', customerId)
    .eq('charity_id', charityId)
    .not('email', 'is', null)
    .limit(200);
  if (peopleError) throw new Refused(500, 'failed');
  const rows = (people ?? []) as { id: string; email: string | null }[];
  const addresses = sponsorAddresses(rows.map((p) => p.email), mailbox);
  // Which of the sponsor's people an address belongs to: the first on file.
  const personOf = new Map<string, string>();
  for (const p of rows) {
    const a = cleanAddress(p.email);
    if (a && addresses.includes(a) && !personOf.has(a)) personOf.set(a, p.id);
  }
  return { addresses, personOf };
}

// A member of the charity, and not switched off in it. The read of the sponsor
// above is fenced by the database as well; this is the function's own fence.
async function requireMember(supabase: AsCaller, userId: string, charityId: string): Promise<{ admin: boolean }> {
  const { data: profile } = await supabase.from('profiles').select('is_super_admin').eq('id', userId).maybeSingle();
  if ((profile as { is_super_admin?: boolean } | null)?.is_super_admin) return { admin: true };
  const { data: m } = await supabase
    .from('charity_members')
    .select('role, deactivated_at')
    .eq('charity_id', charityId)
    .eq('user_id', userId)
    .maybeSingle();
  const member = m as { role?: string; deactivated_at?: string | null } | null;
  if (!member || member.deactivated_at) throw new Refused(403, 'forbidden');
  return { admin: member.role === 'admin' };
}

const shown = (m: Mail) => ({
  id: m.gmail_message_id,
  sent_at: m.sent_at,
  direction: m.direction,
  from_name: m.from_name,
  from_email: m.from_email,
  to_emails: m.to_emails,
  cc_emails: m.cc_emails,
  subject: m.subject,
  body_text: m.body_text,
  attachments: m.attachments,
});

// Keeps a conversation on a sponsor. The conversation's row first, then each
// mail not kept yet, then the row's counts: a save that stops half-way leaves
// what it wrote, and saving again finishes it.
async function save(
  service: Service,
  a: {
    charityId: string;
    customerId: string;
    userId: string;
    threadId: string;
    mail: Mail[];
    personOf: Map<string, string>;
    // Filing unfiled mail: the addresses that stand for the sponsor on this
    // conversation, not all of them on file, and the person the rep picked.
    side?: string[];
    contactId?: string | null;
  },
): Promise<{ saved_id: string; mail: number; added: number }> {
  const find = () =>
    service
      .from('sponsor_mail_threads')
      .select('id')
      .eq('user_id', a.userId)
      .eq('customer_id', a.customerId)
      .eq('gmail_thread_id', a.threadId)
      .maybeSingle();
  // Every address the search used belongs to one of the sponsor's people.
  const fromSponsor = (m: Mail) => !!m.from_email && (a.side ? a.side.includes(m.from_email) : a.personOf.has(m.from_email));
  let { data: row, error } = await find();
  if (noTable(error)) throw new Refused(503, 'not-ready');
  if (error) throw new Refused(500, 'failed');
  if (!row) {
    const made = await service
      .from('sponsor_mail_threads')
      .insert({ charity_id: a.charityId, customer_id: a.customerId, user_id: a.userId, gmail_thread_id: a.threadId, subject: a.mail[0].subject })
      .select('id')
      .maybeSingle();
    // Saved a moment ago from another tab: use that row.
    if (made.error?.code === '23505') ({ data: row, error } = await find());
    else ({ data: row, error } = made);
    if (error || !row) throw new Refused(500, 'failed');
  }
  const savedId = (row as { id: string }).id;

  const { data: have, error: haveError } = await service.from('sponsor_mail_messages').select('gmail_message_id').eq('thread_id', savedId);
  if (noTable(haveError)) throw new Refused(503, 'not-ready');
  if (haveError) throw new Refused(500, 'failed');
  const held = new Set(((have ?? []) as { gmail_message_id: string }[]).map((m) => m.gmail_message_id));
  const fresh = a.mail.filter((m) => !held.has(m.gmail_message_id));
  if (fresh.length > 0) {
    const { error: mailError } = await service.from('sponsor_mail_messages').insert(
      fresh.map((m) => ({
        thread_id: savedId,
        charity_id: a.charityId,
        customer_id: a.customerId,
        gmail_message_id: m.gmail_message_id,
        rfc_message_id: m.rfc_message_id,
        sent_at: m.sent_at,
        direction: m.direction,
        from_sponsor: fromSponsor(m),
        from_name: m.from_name,
        from_email: m.from_email,
        to_emails: m.to_emails,
        cc_emails: m.cc_emails,
        subject: m.subject,
        snippet: m.snippet,
        body_text: m.body_text,
        attachments: m.attachments,
      })),
    );
    if (mailError) throw new Refused(500, 'failed');
  }

  // The sponsor's person the conversation is with: the first of their
  // addresses found on it, oldest mail first.
  let contactId: string | null = a.contactId ?? null;
  for (const m of contactId ? [] : a.mail) {
    const hit = m.everyone.find((x) => a.personOf.has(x));
    if (hit) {
      contactId = a.personOf.get(hit) ?? null;
      break;
    }
  }
  const last = a.mail[a.mail.length - 1];
  const total = held.size + fresh.length;
  const { error: sumError } = await service
    .from('sponsor_mail_threads')
    .update({
      subject: a.mail[0].subject,
      contact_id: contactId,
      mail_count: total,
      in_count: a.mail.filter(fromSponsor).length,
      first_mail_at: a.mail[0].sent_at,
      last_mail_at: last.sent_at,
      last_direction: last.direction,
      updated_at: new Date().toISOString(),
    })
    .eq('id', savedId);
  if (sumError) throw new Refused(500, 'failed');
  return { saved_id: savedId, mail: total, added: fresh.length };
}

// --- Unfiled mail -------------------------------------------------------------------

const UNFILED_ACTIONS = ['unfiled', 'unfiled_open', 'file', 'aside', 'aside_list'];

// Every row a question finds, a thousand at a time.
async function everyRow<T>(read: (from: number, to: number) => PromiseLike<{ data: unknown; error: DbError }>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 0; page < 20; page++) {
    const { data, error } = await read(page * 1000, page * 1000 + 999);
    if (error) throw new Refused(500, 'failed');
    const rows = (data ?? []) as T[];
    out.push(...rows);
    if (rows.length < 1000) break;
  }
  return out;
}

// What the charity has on file, read as the caller: the database's own rules
// decide which sponsors this person may see.
async function knownTo(supabase: AsCaller, charityId: string, ownDomains: string[]): Promise<Known> {
  const [sponsors, people] = await Promise.all([
    everyRow<SponsorRow>((a, b) => supabase.from('customers').select('id, website, archived_at').eq('charity_id', charityId).order('id').range(a, b)),
    everyRow<PersonRow>((a, b) =>
      supabase.from('customer_contacts').select('customer_id, email').eq('charity_id', charityId).not('email', 'is', null).order('id').range(a, b),
    ),
  ]);
  return knownOf(sponsors, people, ownDomains);
}

// Gmail thread IDs are local to a mailbox. Scope verified inboxes without
// exposing their addresses in the shared History key. The key is stable
// across switching, renewal and re-adding the same account. Legacy automatic
// mail continues to use its existing unprefixed IDs. Never send a stored
// prefix to Google or accept one from the client.
async function threadPrefix(user: string, charity: string, own: { mailbox: string; until?: string }) {
  if (!own.until) return '';
  const bytes = new TextEncoder().encode(JSON.stringify([user, charity, own.mailbox]));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(hash, b => b.toString(16).padStart(2, '0')).join('') + ':';
}

function localThread(stored: string, prefix: string) {
  const id = stored.slice(prefix.length);
  return stored.startsWith(prefix) && THREAD_ID.test(id) ? id : null;
}

// The conversations this rep set aside in this charity, newest first. The
// table is read with the service role and always by the caller's own id:
// nobody signed in can read it at all. `ready` is false until it exists.
async function setAsideBy(service: Service, userId: string, charityId: string, prefix: string): Promise<{ ids: string[]; ready: boolean }> {
  const { data, error } = await service
    .from('sponsor_mail_set_aside')
    .select('gmail_thread_id, set_aside_at')
    .eq('user_id', userId)
    .eq('charity_id', charityId)
    .order('set_aside_at', { ascending: false })
    .limit(2000);
  if (error) return { ids: [], ready: false };
  const ids = ((data ?? []) as { gmail_thread_id: string }[]).flatMap(r => {
    const id = localThread(r.gmail_thread_id, prefix);
    return id ? [id] : [];
  });
  return { ids, ready: true };
}

// The conversations this rep has saved on a sponsor of this charity, and on
// which. `ready` is false until a conversation can be saved at all.
async function filedBy(supabase: AsCaller, userId: string, charityId: string, prefix: string): Promise<{ on: Map<string, string>; ready: boolean }> {
  const { data, error } = await supabase
    .from('sponsor_mail_threads')
    .select('gmail_thread_id, customer_id')
    .eq('user_id', userId)
    .eq('charity_id', charityId)
    .limit(5000);
  if (error) return { on: new Map(), ready: false };
  const on = new Map<string, string>();
  for (const row of (data ?? []) as { gmail_thread_id: string; customer_id: string }[]) {
    const id = localThread(row.gmail_thread_id, prefix);
    if (id) on.set(id, row.customer_id);
  }
  return { on, ready: true };
}

// Conversations by their headers, five at a time, in the order asked. One
// that has left the mailbox since is skipped.
async function headersOf(token: string, ids: string[], mailbox: string): Promise<{ id: string; mail: Mail[] }[]> {
  const out: { id: string; mail: Mail[] }[] = [];
  for (let i = 0; i < ids.length; i += 5) {
    const batch = await Promise.all(
      ids.slice(i, i + 5).map((id) =>
        gmailThreadHeaders(token, id).catch((err) => {
          if (err instanceof GoogleRefusal && err.kind === 'not-found') return null;
          throw err;
        }),
      ),
    );
    for (const t of batch) if (t) out.push({ id: t.id, mail: (t.messages ?? []).filter(isLive).map((m) => readMail(m, mailbox)) });
  }
  return out;
}

const newest = (a: { last_at: string | null }, b: { last_at: string | null }) => (b.last_at ?? '').localeCompare(a.last_at ?? '');

async function unfiled(
  action: string,
  body: Record<string, unknown>,
  a: { supabase: AsCaller; userId: string; charityId: string; mailbox: string; key: string; prefix: string; colleagues: string[] },
): Promise<Record<string, unknown>> {
  const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');
  const rules = { mailbox: a.mailbox, own: a.colleagues };
  const line = (id: string, seen: Seen, filed: Map<string, string>, aside: Set<string>) => ({
    thread_id: id,
    ...seen,
    filed: filed.get(id) ?? null,
    aside: aside.has(id),
  });

  if (action === 'unfiled' || action === 'aside_list') {
    const [known, aside, filed] = await Promise.all([
      knownTo(a.supabase, a.charityId, rules.own),
      setAsideBy(serviceClient(), a.userId, a.charityId, a.prefix),
      filedBy(a.supabase, a.userId, a.charityId, a.prefix),
    ]);
    const asideIds = new Set(aside.ids);
    const base = { ok: true, can_file: filed.ready, can_set_aside: aside.ready, set_aside: aside.ids.length };

    if (action === 'aside_list') {
      const ids = aside.ids.slice(0, MAX_ASIDE_SHOWN);
      const read = ids.length > 0 ? await headersOf(await googleToken(a.key, a.mailbox), ids, a.mailbox) : [];
      const threads = read.flatMap((t) => {
        const seen = lookAt(t.mail, { ...rules, known });
        return seen ? [line(t.id, seen, filed.on, asideIds)] : [];
      });
      log({ action, set_aside: aside.ids.length, threads: threads.length });
      return { ...base, threads };
    }

    const typed = str('q').trim();
    const words = searchWords(typed);
    if (typed && !words) throw new Refused(400, 'missing-fields');
    if (words) {
      // The rep asked for one conversation: the newest with that address or
      // name, whatever its domain.
      const token = await googleToken(a.key, a.mailbox);
      const page = await gmailThreads(token, findSearch(words));
      const read = await headersOf(token, newestFirst((page.threads ?? []).map((t) => t.id)), a.mailbox);
      const threads = read
        .flatMap((t) => {
          const seen = lookAt(t.mail, { ...rules, known }, words);
          return seen ? [line(t.id, seen, filed.on, asideIds)] : [];
        })
        .sort(newest);
      log({ action, searched: true, threads: threads.length, more: !!page.nextPageToken });
      return { ...base, searched: true, threads, more: !!page.nextPageToken, domains: known.domains.size, covered: known.domains.size };
    }

    const domains = [...known.domains.keys()];
    const { searches, covered } = unfiledSearches(domains);
    // No sponsor has a domain to go by: there is nothing to look for, and
    // Google is not asked.
    if (searches.length === 0) {
      log({ action, domains: 0, threads: 0 });
      return { ...base, searched: false, threads: [], more: false, domains: 0, covered: 0 };
    }
    const token = await googleToken(a.key, a.mailbox);
    const found: string[] = [];
    let more = false;
    for (let i = 0; i < searches.length; i += 5) {
      const pages = await Promise.all(searches.slice(i, i + 5).map((q) => gmailThreads(token, q, undefined, 100)));
      for (const p of pages) {
        found.push(...(p.threads ?? []).map((t) => t.id));
        if (p.nextPageToken) more = true;
      }
    }
    let ids = stillOffered(newestFirst(found), asideIds, new Set(filed.on.keys()));
    if (ids.length > MAX_SCAN) {
      more = true;
      ids = ids.slice(0, MAX_SCAN);
    }
    const now = Date.now();
    const read = await headersOf(token, ids, a.mailbox);
    const offered = read
      .flatMap((t) => {
        const seen = lookAt(t.mail, { ...rules, known });
        return isCandidate(seen, now) ? [line(t.id, seen, filed.on, asideIds)] : [];
      })
      .sort(newest);
    if (offered.length > MAX_SHOWN) more = true;
    log({ action, domains: domains.length, covered, searches: searches.length, read: read.length, threads: offered.length, more });
    return { ...base, searched: false, threads: offered.slice(0, MAX_SHOWN), more, domains: domains.length, covered };
  }

  const threadId = str('thread_id');
  if (!THREAD_ID.test(threadId)) throw new Refused(400, 'missing-fields');

  if (action === 'aside') {
    if ('back' in body && typeof body.back !== 'boolean') throw new Refused(400, 'missing-fields');
    const service = serviceClient();
    if (body.back === true) {
      // Google is not asked: a row is the caller's own, or it is not found.
      const { error } = await service
        .from('sponsor_mail_set_aside')
        .delete()
        .eq('user_id', a.userId)
        .eq('charity_id', a.charityId)
        .eq('gmail_thread_id', a.prefix + threadId);
      if (noTable(error)) throw new Refused(503, 'not-ready');
      if (error) throw new Refused(500, 'failed');
      log({ action, back: true });
      return { ok: true, aside: false };
    }
    // Only a conversation that is in the caller's own mailbox can be set aside.
    await gmailThreadHeaders(await googleToken(a.key, a.mailbox), threadId);
    const { error } = await service.from('sponsor_mail_set_aside').insert({ user_id: a.userId, charity_id: a.charityId, gmail_thread_id: a.prefix + threadId });
    if (noTable(error)) throw new Refused(503, 'not-ready');
    // Set aside a moment ago from another tab: it is set aside.
    if (error && error.code !== '23505') throw new Refused(500, 'failed');
    log({ action, back: false });
    return { ok: true, aside: true };
  }

  // unfiled_open and file
  const other = otherParty(body.other, rules);
  if (!other) throw new Refused(400, 'missing-fields');
  let onFile: string[] = [];
  let personOf = new Map<string, string>();
  let contactId: string | null = null;
  const customerId = str('customer_id');
  if (action === 'file') {
    if (!UUID.test(customerId)) throw new Refused(400, 'missing-fields');
    // The sponsor is one of this charity's, as the database lets the caller see it.
    ({ addresses: onFile, personOf } = await addressesOf(a.supabase, a.charityId, customerId, a.mailbox));
    if ('contact_id' in body && body.contact_id !== null) {
      contactId = str('contact_id');
      if (!UUID.test(contactId)) throw new Refused(400, 'missing-fields');
      const { data: person, error } = await a.supabase
        .from('customer_contacts')
        .select('id')
        .eq('id', contactId)
        .eq('customer_id', customerId)
        .eq('charity_id', a.charityId)
        .maybeSingle();
      if (error) throw new Refused(500, 'failed');
      if (!person) throw new Refused(404, 'not-found');
    }
  }
  const token = await googleToken(a.key, a.mailbox);
  const thread = await gmailThreadFull(token, threadId);
  const live = (thread.messages ?? []).filter(isLive).map((m) => readMail(m, a.mailbox));
  // The other party has to be on the conversation, whatever the request says.
  if (!outsiders(live, rules).some((p) => p.address === other)) throw new Refused(404, 'not-found');
  const side = sponsorSide(other, live, rules, onFile);
  const { mail, leftOut } = sponsorMail(thread, a.mailbox, side);
  if (mail.length === 0) throw new Refused(404, 'not-found');
  if (action === 'unfiled_open') {
    log({ action, mail: mail.length, left_out: leftOut });
    return { ok: true, thread_id: threadId, subject: mail[0].subject, mail: mail.map(shown), left_out: leftOut };
  }
  const kept = await save(serviceClient(), { charityId: a.charityId, customerId, userId: a.userId, threadId: a.prefix + threadId, mail, personOf, side, contactId });
  log({ action, mail: kept.mail, added: kept.added, left_out: leftOut, person: !!contactId });
  return { ok: true, ...kept, left_out: leftOut };
}

Deno.serve(async (req) => {
  const pre = handleOptions(req);
  if (pre) return pre;
  const origin = req.headers.get('origin');
  if (req.method !== 'POST') return json({ error: 'method-not-allowed' }, { status: 405 }, origin);

  let action = '';
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    action = typeof body.action === 'string' ? body.action : '';
    const str = (k: string) => (typeof body[k] === 'string' ? (body[k] as string) : '');

    const scoped = ['inbox_list', 'inbox_open', 'inbox_save'].includes(action);
    if (NAMES_A_MAILBOX.some((k) => k in body) || ((scoped || action.startsWith('mailbox_')) && 'address' in body) ||
        ('inbox_id' in body && !scoped && !['mailbox_select', 'mailbox_remove'].includes(action))) {
      return json({ error: 'own-mailbox-only' }, { status: 400 }, origin);
    }
    if (isOAuthClientToken(req)) return json({ error: 'forbidden' }, { status: 403 }, origin);

    const supabase = userClient(req);
    const user = await requireUser(supabase);
    const named = str('charity_id');

    if (['mailbox_setting', 'mailbox_begin', 'mailbox_review', 'mailbox_verify', 'mailbox_cancel', 'mailbox_reset', 'mailbox_select', 'mailbox_remove'].includes(action)) {
      return json(await mailboxSetting(req, supabase, user, named, action, str('credential'), str('nonce'), str('inbox_id')), {}, origin);
    }

    if (action === 'reading') {
      // The caller's own switch, and nobody else's: the row is always theirs.
      if ('off' in body && typeof body.off !== 'boolean') return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const service = serviceClient();
      if (body.off === true) {
        const { error } = await service.from('sponsor_mail_off').insert({ user_id: user.id });
        if (noTable(error)) return json({ error: 'not-ready' }, { status: 503 }, origin);
        // 23505: already off, which is what was asked.
        if (error && error.code !== '23505') throw new Refused(500, 'failed');
        // Turning reading back on must not revive an old chooser.
        const cancelled = await service.from(choiceTable).update({ challenge: null, challenge_until: null })
          .eq('user_id', user.id).not('challenge', 'is', null);
        if (cancelled.error && !noTable(cancelled.error)) throw new Refused(503, 'not-ready');
      } else if (body.off === false) {
        const { error } = await service.from('sponsor_mail_off').delete().eq('user_id', user.id);
        if (noTable(error)) return json({ error: 'not-ready' }, { status: 503 }, origin);
        if (error) throw new Refused(500, 'failed');
      }
      const now = await readingOf(service, user.id);
      if (now === 'unknown') throw new Refused(500, 'failed');
      log({ action, set: typeof body.off === 'boolean', off: now === 'off', ready: now !== 'no-table' });
      return json({ ok: true, ready: now !== 'no-table', off: now === 'off' }, {}, origin);
    }

    const resolveInbox = () => sponsorInbox(req, supabase, user, named, str('inbox_id'));
    const own = scoped ? await resolveInbox()
      : await ownMailbox(req, user, supabase, UUID.test(named) ? named : null, await readingOf(serviceClient(), user.id));

    if (action === 'status') {
      if ('off' in own) {
        log({ action, available: false, why: own.off });
        // The one thing said to a rep whose mailbox could be read: how to get in.
        return json(
          {
            ok: true,
            available: false,
            ...(own.off === 'sign-in' ? { sign_in_with_google: true } : {}),
            // Their own switch, said to them alone, so Settings can offer to
            // turn reading back on.
            ...(own.off === 'switched-off' ? { reading_off: true } : {}),
            // The charity's own domains: its members may read that list anyway.
            ...(own.off === 'connect' ? { connect: true, domains: own.domains } : {}),
          },
          {},
          origin,
        );
      }
      // Automatic selection can come from a global domain. Check membership
      // here as well as on the actual live reads.
      if (named) await requireMember(supabase, user.id, named);
      try {
        const token = await googleToken(own.key, own.mailbox);
        const profile = await gmailProfile(token);
        // Google names the mailbox the token opens. Anything but the caller's
        // own address means the setup is wrong, and nothing is offered.
        const same = cleanAddress(profile.emailAddress) === own.mailbox;
        log({ action, available: same, why: same ? null : 'other-mailbox' });
        // Their own address, said to them alone, so the page can show which
        // of their mailboxes this charity reads.
        return json({ ok: true, available: same, ...(same ? { address: own.mailbox, until: own.until } : {}) }, {}, origin);
      } catch (err) {
        if (!(err instanceof GoogleRefusal)) throw err;
        log({ action, available: false, why: err.kind, google: err.status, said: err.message });
        return json({ ok: true, available: false }, {}, origin);
      }
    }

    if (action === 'untag') {
      const savedId = str('saved_id');
      if (!UUID.test(savedId)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const service = serviceClient();
      const { data: row, error } = await service.from('sponsor_mail_threads').select('id, charity_id, user_id').eq('id', savedId).maybeSingle();
      if (noTable(error)) return json({ error: 'not-ready' }, { status: 503 }, origin);
      if (error) throw new Refused(500, 'failed');
      const saved = row as { id: string; charity_id: string; user_id: string | null } | null;
      if (!saved) return json({ error: 'not-found' }, { status: 404 }, origin);
      // Still a member of the charity, and either the rep who saved it or an admin.
      const { admin } = await requireMember(supabase, user.id, saved.charity_id);
      if (saved.user_id !== user.id && !admin) return json({ error: 'forbidden' }, { status: 403 }, origin);
      const { data: gone, error: mailError } = await service.from('sponsor_mail_messages').delete().eq('thread_id', saved.id).select('id');
      if (mailError) throw new Refused(500, 'failed');
      const { error: rowError } = await service.from('sponsor_mail_threads').delete().eq('id', saved.id);
      if (rowError) throw new Refused(500, 'failed');
      log({ action, removed: (gone ?? []).length, by: saved.user_id === user.id ? 'saver' : 'admin' });
      return json({ ok: true, removed: (gone ?? []).length }, {}, origin);
    }

    if (action === 'domains' || action === 'domain_add' || action === 'domain_remove') {
      if (!UUID.test(named)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      // The app's owner alone: a charity's admin does not decide which
      // Workspaces this key is tried on.
      const { data: profile } = await supabase.from('profiles').select('is_super_admin').eq('id', user.id).maybeSingle();
      if ((profile as { is_super_admin?: boolean } | null)?.is_super_admin !== true) return json({ error: 'forbidden' }, { status: 403 }, origin);
      const service = serviceClient();
      const listed = () => service.from('sponsor_mail_domains').select('id, domain').eq('charity_id', named).order('domain').limit(MAX_DOMAINS);

      if (action === 'domain_add') {
        const given = allowedDomains(str('domain'));
        if (given.length !== 1) return json({ error: 'bad-domain' }, { status: 400 }, origin);
        const { data: have, error: haveError } = await listed();
        if (noTable(haveError)) return json({ error: 'not-ready' }, { status: 503 }, origin);
        if (haveError) throw new Refused(500, 'failed');
        const rows = (have ?? []) as { id: string; domain: string }[];
        if (!rows.some((r) => r.domain === given[0])) {
          if (rows.length >= MAX_DOMAINS) return json({ error: 'too-many' }, { status: 400 }, origin);
          const { error } = await service.from('sponsor_mail_domains').insert({ charity_id: named, domain: given[0], added_by: user.id });
          // No such charity.
          if (error?.code === '23503') return json({ error: 'not-found' }, { status: 404 }, origin);
          // 23505: someone put it on in the same moment, which is what was asked.
          if (error && error.code !== '23505') throw new Refused(500, 'failed');
        }
      }

      if (action === 'domain_remove') {
        const domainId = str('domain_id');
        if (!UUID.test(domainId)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
        const { error } = await service.from('sponsor_mail_domains').delete().eq('id', domainId).eq('charity_id', named);
        if (noTable(error)) return json({ error: 'not-ready' }, { status: 503 }, origin);
        if (error) throw new Refused(500, 'failed');
      }

      const { data: now, error: nowError } = await listed();
      // No table yet: the page shows nothing to edit.
      if (noTable(nowError)) return json({ ok: true, ready: false, key_set: false, domains: [] }, {}, origin);
      if (nowError) throw new Refused(500, 'failed');
      const domains = (now ?? []) as { id: string; domain: string }[];
      log({ action, domains: domains.length });
      return json({ ok: true, ready: true, key_set: !!Deno.env.get('SPONSOR_MAIL_GOOGLE_KEY'), domains }, {}, origin);
    }

    if (UNFILED_ACTIONS.includes(action)) {
      if (!UUID.test(named)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      if ('off' in own) return json({ error: 'not-available' }, { status: 403 }, origin);
      await requireMember(supabase, user.id, named);
      // The rep's own organization: their own domain, and every domain a rep
      // of this charity may be on. Mail among those is mail among colleagues.
      const colleagues = [...new Set([domainOf(own.mailbox), ...allowedDomains(Deno.env.get('SPONSOR_MAIL_DOMAINS')), ...(await charityDomains(supabase, named))])];
      return json(await unfiled(action, body, { supabase, userId: user.id, charityId: named, mailbox: own.mailbox, key: own.key, prefix: await threadPrefix(user.id, named, own), colleagues }), {}, origin);
    }

    const operation = scoped ? action.slice('inbox_'.length) : action;
    if (!['list', 'open', 'save'].includes(operation)) return json({ error: 'unknown-action' }, { status: 400 }, origin);

    const charityId = named;
    const customerId = str('customer_id');
    if (!UUID.test(charityId) || !UUID.test(customerId)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
    if ('off' in own) return json({ error: 'not-available' }, { status: 403 }, origin);
    if (!scoped) await requireMember(supabase, user.id, charityId);
    const { addresses, personOf } = await addressesOf(supabase, charityId, customerId, own.mailbox);
    const prefix = await threadPrefix(user.id, charityId, own);
    // Recheck after Google responds, before exposing messages or saving
    // anything to shared History. A switch alone does not revoke an inbox.
    const recheck = async () => {
      if (scoped && (await resolveInbox()).mailbox !== own.mailbox) throw new Refused(403, 'not-available');
    };

    if (operation === 'list') {
      // No address on file: there is nothing to look for, and Google is not asked.
      if (addresses.length === 0) {
        log({ action, addresses: 0, threads: 0 });
        return json({ ok: true, addresses: 0, threads: [], next_page_token: null, can_save: false }, {}, origin);
      }
      const pageToken = str('page_token');
      if (pageToken && !/^[0-9a-zA-Z_-]{1,256}$/.test(pageToken)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
      const token = await googleToken(own.key, own.mailbox);
      const page = await gmailThreads(token, sponsorQuery(addresses), pageToken || undefined);
      const ids = (page.threads ?? []).map((t) => t.id);
      const threads = [];
      // Five at a time, in Gmail's own order.
      for (let i = 0; i < ids.length; i += 5) {
        const batch = await Promise.all(ids.slice(i, i + 5).map((id) => gmailThreadHeaders(token, id)));
        for (const t of batch) {
          const mail = (t.messages ?? []).filter(isLive).map((m) => readMail(m, own.mailbox)).filter((m) => m.everyone.some((a) => addresses.includes(a)));
          if (mail.length === 0) continue;
          mail.sort((a, b) => (a.sent_at ?? '').localeCompare(b.sent_at ?? ''));
          const last = mail[mail.length - 1];
          threads.push({
            thread_id: t.id,
            saved_id: null as string | null,
            subject: mail[0].subject,
            count: mail.length,
            last_at: last.sent_at,
            last_direction: last.direction,
            last_from_name: last.from_name,
            last_from_email: last.from_email,
            snippet: last.snippet,
          });
        }
      }
      // Which of them this rep has already saved on this sponsor. While the
      // tables are not there, nothing is, and the page offers no Save.
      let canSave = true;
      if (threads.length > 0) {
        const { data: kept, error: keptError } = await supabase
          .from('sponsor_mail_threads')
          .select('id, gmail_thread_id')
          .eq('user_id', user.id)
          .eq('customer_id', customerId)
          .in('gmail_thread_id', threads.map((t) => prefix + t.thread_id));
        if (keptError) canSave = false;
        for (const k of (kept ?? []) as { id: string; gmail_thread_id: string }[]) {
          const t = threads.find((x) => prefix + x.thread_id === k.gmail_thread_id);
          if (t) t.saved_id = k.id;
        }
      } else {
        const { error: probeError } = await supabase.from('sponsor_mail_threads').select('id').limit(1);
        if (probeError) canSave = false;
      }
      await recheck();
      log({ action, addresses: addresses.length, threads: threads.length, more: !!page.nextPageToken, can_save: canSave });
      return json({ ok: true, addresses: addresses.length, threads, next_page_token: page.nextPageToken ?? null, can_save: canSave }, {}, origin);
    }

    // open and save
    const threadId = str('thread_id');
    if (!THREAD_ID.test(threadId)) return json({ error: 'missing-fields' }, { status: 400 }, origin);
    if (addresses.length === 0) return json({ error: 'not-found' }, { status: 404 }, origin);
    const token = await googleToken(own.key, own.mailbox);
    const { mail, leftOut } = sponsorMail(await gmailThreadFull(token, threadId), own.mailbox, addresses);
    // A conversation the sponsor is not on is not this sponsor's, whatever its id.
    if (mail.length === 0) return json({ error: 'not-found' }, { status: 404 }, origin);
    await recheck();
    if (operation === 'open') {
      log({ action, mail: mail.length, left_out: leftOut });
      return json({ ok: true, thread_id: threadId, subject: mail[0].subject, mail: mail.map(shown), left_out: leftOut }, {}, origin);
    }
    const kept = await save(serviceClient(), { charityId, customerId, userId: user.id, threadId: prefix + threadId, mail, personOf });
    log({ action, mail: kept.mail, added: kept.added, left_out: leftOut });
    return json({ ok: true, ...kept, left_out: leftOut }, {}, origin);
  } catch (err) {
    if (err instanceof Response) return refusal(err, origin);
    if (err instanceof Refused) return json({ error: err.message }, { status: err.status }, origin);
    if (err instanceof GoogleRefusal) {
      log({ action, error: err.kind, google: err.status, said: err.message });
      return json({ error: err.kind }, { status: err.kind === 'not-found' ? 404 : 502 }, origin);
    }
    log({ action, error: 'failed' });
    return json({ error: 'failed' }, { status: 500 }, origin);
  }
});
