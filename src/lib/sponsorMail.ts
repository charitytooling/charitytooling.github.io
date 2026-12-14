// A rep's own Google Mail with a sponsor (the sponsor-mail function), and the
// conversations saved from it (sponsor_mail_threads, sponsor_mail_messages).
//
// The rep's mailbox is read live through the function and kept nowhere: not
// in the database, and not on this device beyond the page being open. Only a
// conversation the rep presses Save on is kept, and from then on every member
// of the charity reads it on the sponsor's page.

export type VerifiedInbox = { id: string; address: string; until: string };
export type SponsorInbox = VerifiedInbox | { id: null; address: string; until?: string };

// One conversation in the rep's own mailbox, by its headers.
export type MailThread = {
  thread_id: string;
  // The saved copy's id when this rep has saved it on this sponsor.
  saved_id: string | null;
  subject: string | null;
  count: number;
  last_at: string | null;
  last_direction: 'in' | 'out';
  last_from_name: string | null;
  last_from_email: string | null;
  snippet: string | null;
};

// A saved thread can also be removed from History while this panel is open.
// Never announce a previous save after its shared copy has disappeared.
export function sharingNotice(savedId: string | null, saved?: { saved_id: string; added: number }, removed?: number) {
  if (!savedId) return removed === undefined ? '' : 'No longer shared in History. Your mailbox is unchanged.';
  if (!saved || saved.saved_id !== savedId) return '';
  if (!saved.added) return 'No new messages to share.';
  return saved.added === 1 ? 'Shared 1 message in History.' : `Shared ${saved.added} messages in History.`;
}

// A charity's own list of mail domains, as the admin page reads it.
export type MailDomain = { id: string; domain: string };
export type MailDomains = {
  ok: true;
  // False until the database can keep the list.
  ready: boolean;
  // Whether the owner has given the function its Google key.
  key_set: boolean;
  domains: MailDomain[];
};

// What a person typed for a domain, tidied: an address gives up its domain,
// and a leading "@" or stray capitals are dropped. Null when it is not one
// plain domain.
export function tidyDomain(typed: string): string | null {
  const d = typed.trim().toLowerCase().replace(/^.*@/, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) ? d : null;
}

export type MailList = {
  ok: true;
  // How many of the sponsor's addresses the search used. 0: nobody on this
  // sponsor has an email address, so there was nothing to look for.
  addresses: number;
  threads: MailThread[];
  next_page_token: string | null;
  // False until the database can keep a saved conversation.
  can_save: boolean;
};

// A Gmail thread ID is unique only within its source inbox. Overlapping
// result pages can repeat a thread. Keep its first (most recent) appearance.
export function sponsorConversations(pages: { inbox: SponsorInbox; page: MailList }[]) {
  const seen = new Set<string>();
  return pages.flatMap(({ inbox, page }) => page.threads.flatMap(thread => {
    const key = JSON.stringify([inbox.id, thread.thread_id]);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ key, inbox, thread, canSave: page.can_save, at: Date.parse(thread.last_at ?? '') || 0 }];
  })).sort((a, b) => b.at - a.at || a.key.localeCompare(b.key));
}

export type MailAttachment = { name: string; size: number | null };

// One mail, as the function shows it and as a saved row holds it.
export type MailMessage = {
  id: string;
  sent_at: string | null;
  // 'out': the rep sent it. 'in': anyone else did.
  direction: 'in' | 'out';
  from_name: string | null;
  from_email: string | null;
  to_emails: string[];
  cc_emails: string[];
  subject: string | null;
  body_text: string | null;
  attachments: MailAttachment[];
};

export type MailOpened = {
  ok: true;
  thread_id: string;
  subject: string | null;
  mail: MailMessage[];
  // Mail in the same conversation that the sponsor is not on. Never shown.
  left_out: number;
};

// A saved conversation's row.
export type SavedThread = {
  id: string;
  charity_id: string;
  customer_id: string;
  contact_id: string | null;
  user_id: string | null;
  subject: string | null;
  mail_count: number;
  in_count: number;
  first_mail_at: string | null;
  last_mail_at: string | null;
  last_direction: 'in' | 'out' | null;
  saved_at: string;
};

// One saved mail as History lists it: who, when and the subject, without its
// words. The words are read when the mail is opened.
export type SavedLine = {
  rfc_message_id: string | null;
  id: string;
  thread_id: string;
  customer_id: string;
  sent_at: string | null;
  direction: 'in' | 'out';
  // One of the sponsor's own addresses sent it.
  from_sponsor: boolean;
  from_name: string | null;
  from_email: string | null;
  subject: string | null;
  snippet: string | null;
  created_at: string;
};

export const SAVED_LINE_COLUMNS =
  'id, rfc_message_id, thread_id, customer_id, sent_at, direction, from_sponsor, from_name, from_email, subject, snippet, created_at';
export const SAVED_THREAD_COLUMNS =
  'id, charity_id, customer_id, contact_id, user_id, subject, mail_count, in_count, first_mail_at, last_mail_at, last_direction, saved_at';
export const SAVED_MESSAGE_COLUMNS =
  'id, sent_at, direction, from_name, from_email, to_emails, cc_emails, subject, body_text, attachments';

// "Dana Harlow" when the mail names its sender, else the address.
export function senderLabel(m: { from_name: string | null; from_email: string | null }): string {
  return m.from_name?.trim() || m.from_email || 'Unknown sender';
}

// "3 KB", "1.2 MB".
export function sizeWords(bytes: number | null): string {
  if (bytes == null) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// What to tell a rep when the function refused, by its one word.
export function refusalWords(word: string | null | undefined): string {
  switch (word) {
    case 'google-refused':
      return 'Google did not let the app read your mailbox. Whoever set this up for your organization can check it.';
    case 'google-busy':
      return 'Google is not answering just now. Try again in a minute.';
    case 'not-found':
      return 'That conversation is no longer in your mailbox, or the sponsor is not on it.';
    case 'not-ready':
      return 'Saving is not switched on yet.';
    case 'unknown-action':
      return 'This is not switched on yet.';
    case 'not-available':
      return 'Your mailbox cannot be read from here.';
    case 'forbidden':
      return 'You may not do that.';
    case 'bad-domain':
      return 'That is not a domain. Type what comes after the @ in an address, like example.org.';
    case 'too-many':
      return 'This list is full. Take a domain off before adding another.';
    default:
      return 'That did not work. Try again.';
  }
}
