import { createContext, useContext, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react';
import { type QueryClient, useQueries, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { forgetConnect } from '@/lib/mailboxConnect';
import { edgeFunctions, functionRefusal } from '@/lib/edgeFunctions';
import { useAuth } from '@/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import type { UserIdentity } from '@supabase/supabase-js';
import {
  SAVED_LINE_COLUMNS,
  SAVED_MESSAGE_COLUMNS,
  SAVED_THREAD_COLUMNS,
  type MailDomains,
  type MailList,
  type SponsorInbox,
  type MailMessage,
  type MailOpened,
  type SavedLine,
  type SavedThread,
} from '@/lib/sponsorMail';

const LIVE_MAIL = ['sponsor_mail_list', 'sponsor_mail_open', 'unfiled_mail'];

export function clearMailSession(qc: QueryClient) {
  forgetConnect();
  // Only in-memory copies, including History fetched under the previous login.
  qc.removeQueries({ predicate: ({ queryKey: [key] }) =>
    typeof key === 'string' && (key.startsWith('sponsor_mail_') ||
      ['unfiled_mail', 'mailbox_setting', 'google_mailboxes'].includes(key)) });
}

export function useMailSession() {
  const qc = useQueryClient();
  const userId = useAuth().user?.id;
  const previous = useRef(userId);
  useLayoutEffect(() => {
    if (previous.current && previous.current !== userId) clearMailSession(qc);
    previous.current = userId;
  }, [qc, userId]);
}

export async function refreshMail(qc: QueryClient) {
  for (const key of LIVE_MAIL) qc.removeQueries({ queryKey: [key] });
  await Promise.all(['mailbox_setting', 'sponsor_mail_status'].map(async (key) => {
    await qc.cancelQueries({ queryKey: [key] });
    await qc.invalidateQueries({ queryKey: [key] });
  }));
}

// Both the component tree (open row, search text, confirmations) and the
// query cache change identity together when the active mailbox changes.
export const LiveMailbox = createContext<string | null>(null);
export function useLiveMailbox() {
  const scope = useContext(LiveMailbox);
  if (!scope) throw new Error('Live mail needs a mailbox');
  return scope;
}

// A tab left open must drop the live view at expiry. A 90-day timer exceeds
// the browser limit, so wake in shorter intervals and on returning to the tab.
export function useMailExpired(until?: string | null) {
  const [, tick] = useReducer((i) => i + 1, 0);
  const end = until ? Date.parse(until) : Infinity;
  const expired = !(end > Date.now());
  useEffect(() => {
    if (!until || expired) return;
    let timer: number;
    function check() {
      clearTimeout(timer);
      const left = end - Date.now();
      if (left <= 0) tick();
      else timer = window.setTimeout(check, Math.min(left, 86_400_000));
    }
    check();
    document.addEventListener('visibilitychange', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [until, end, expired]);
  return expired;
}

// Whether the signed-in rep's own mailbox can be read: their organization's
// Google Workspace has been set up for it. For everyone else this is 'no',
// and stays 'no' however the question fails: the function not there yet, a
// rep on another mail provider, Google saying no. Nothing is shown then, and
// no error either. 'sign-in': it could be read, but only by a session made
// by signing in with Google, and this one was not.
export type MyMailState = 'yes' | 'no' | 'sign-in';

// The same answer with what the page may say about it. 'connect': the charity
// has mail domains of its own (`domains`) and none of the person's Google
// mailboxes is on one, so they can connect one in Settings. `address`: which
// of their mailboxes this charity reads. 'off': the person turned mail
// reading off for themself in Settings, so nothing of theirs is read in any
// charity, and no page offers it.
export type MyMail = { until?: string; state: MyMailState | 'connect' | 'off'; address: string | null; domains: string[] };
const NO_MAIL: MyMail = { state: 'no', address: null, domains: [] };

export function useMyMail(userId: string | null | undefined, charityId: string, monitor = false): MyMail {
  const q = useQuery({
    // Asked for each charity: each has its own list of mail domains.
    queryKey: ['sponsor_mail_status', userId, charityId],
    enabled: !!userId && !!charityId,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    // Recheck access while a rep is looking at live mail.
    refetchInterval: (query) => monitor && query.state.data?.state === 'yes' ? 60_000 : false,
    retry: false,
    queryFn: async (): Promise<MyMail> => {
      try {
        const r = await edgeFunctions.sponsorMailStatus(charityId);
        if (r?.ok !== true) return NO_MAIL;
        if (r.reading_off === true) return { ...NO_MAIL, state: 'off' };
        if (r.available === true && r.address) return { state: 'yes', address: r.address, domains: [], until: r.until };
        if (r.sign_in_with_google === true) return { ...NO_MAIL, state: 'sign-in' };
        if (r.connect === true) return { state: 'connect', address: null, domains: Array.isArray(r.domains) ? r.domains.filter((d) => typeof d === 'string') : [] };
        return NO_MAIL;
      } catch {
        return NO_MAIL;
      }
    },
  });
  const expired = useMailExpired(q.data?.until);
  if (expired) return { ...NO_MAIL, state: 'connect' };
  return q.data ?? NO_MAIL;
}

export function useMailFold(userId: string | null | undefined, charityId: string, customerId?: string) {
  const [opened, setOpened] = useState<string | null>(null);
  const mail = useMyMail(userId, charityId, !!opened);
  const scope = JSON.stringify([userId, charityId, mail.address, mail.until, customerId]);
  const open = mail.state === 'yes' && opened === scope;
  useEffect(() => {
    if (!open) setOpened(null);
  }, [open]);
  return { ...mail, scope, open, toggle: () => setOpened(open ? null : scope) };
}

// The plain answer, for a screen that only shows or hides. Someone who could
// connect a mailbox is a 'no' here: nothing of theirs can be read yet. So is
// someone who turned mail reading off.
export function useMyMailState(userId: string | null | undefined, charityId: string): MyMailState {
  const { state } = useMyMail(userId, charityId);
  return state === 'connect' || state === 'off' ? 'no' : state;
}

// The person's own switch for mail reading, for Settings. Null, never an
// error, while the function or its table is not there: Settings then shows
// no switch. Nobody else can ask about this person's switch.
export function useMailReading(userId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['sponsor_mail_reading', userId],
    staleTime: 0,
    refetchOnWindowFocus: true,
    enabled: enabled && !!userId,
    retry: false,
    queryFn: async (): Promise<{ off: boolean } | null> => {
      try {
        const r = await edgeFunctions.sponsorMailReading();
        return r?.ok === true && r.ready ? { off: r.off === true } : null;
      } catch {
        return null;
      }
    },
  });
}

// Turn mail reading off for oneself, or back on. Off: every "can my mailbox
// be read" answer is asked again, and whatever was read live and is still on
// this device (a list of conversations, an open one, unfiled mail) is dropped
// at once.
export function useSetMailReading(userId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (off: boolean) => edgeFunctions.sponsorMailReading(off),
    onError: async () => {
      await Promise.all([refreshMail(qc), qc.invalidateQueries({ queryKey: ['sponsor_mail_reading', userId] })]);
    },
    onSuccess: (r) => {
      qc.setQueryData(['sponsor_mail_reading', userId], r.ready ? { off: r.off === true } : null);
      return refreshMail(qc);
    },
  });
}

// The function's one word for why it refused, for refusalWords().
export async function refusalWord(err: unknown): Promise<string | null> {
  return (await functionRefusal(err))?.error ?? null;
}

// A sponsor can have mail in several verified inboxes, independently of
// which one is selected for unfiled mail. Refresh eligibility while open.
// Only the legacy single-inbox path needs the automatic status lookup.
export function useSponsorMailFold(userId: string | null, charityId: string, customerId: string) {
  const [opened, setOpened] = useState<string | null>(null);
  const settings = useMailboxSetting(userId ?? undefined, charityId, !!opened);
  const data = settings.isError ? null : settings.data;
  const scoped = !!data?.selected && Array.isArray(data.sponsor_inboxes);
  const fallback = useMyMail(data && !scoped ? userId : null, charityId, !!opened);
  const inboxes: SponsorInbox[] = [];
  if (data && !data.reading_off) {
    if (scoped && data.signed_in && data.enabled) {
      const now = Date.now();
      for (const box of data.sponsor_inboxes ?? []) {
        if (box.id && box.address && Date.parse(box.until) > now) inboxes.push(box);
      }
    } else if (!scoped && fallback.state === 'yes' && fallback.address) {
      inboxes.push({ id: null, address: fallback.address, until: fallback.until });
    }
  }
  // Wake at the nearest deadline. Expiry drops that source and its cached
  // pages, but another verified account can keep the panel available.
  const next = inboxes.map(i => i.until).filter((d): d is string => !!d)
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
  useMailExpired(next);
  const state = !data ? 'no' : data.reading_off ? 'off' : inboxes.length ? 'yes'
    : !scoped ? fallback.state : !data.signed_in ? 'sign-in' : 'connect';
  const identity = JSON.stringify([userId, charityId, customerId]);
  const scope = JSON.stringify([identity, inboxes.map(i => [i.id, i.address, i.until])]);
  const open = state === 'yes' && opened === identity;
  useEffect(() => { if (!open) setOpened(null); }, [open]);
  return { state, inboxes, scope, open, domains: data?.domains ?? fallback.domains,
    unavailable: scoped ? data.inboxes?.filter(box => !inboxes.some(i => i.id === box.id)) ?? [] : [],
    toggle: () => setOpened(open ? null : identity) };
}

// The rep's own conversations with this sponsor, a page at a time, read live.
// Asked only while the fold is open, and dropped when it closes: the list is
// never kept on the device.
export function useMyMailList(charityId: string, customerId: string, inboxes: SponsorInbox[]) {
  const scope = useLiveMailbox();
  const [older, setOlder] = useState<{ inbox: SponsorInbox; token: string }[]>([]);
  const requests = [...inboxes.map(inbox => ({ inbox, token: '' })), ...older];
  const results = useQueries({
    queries: requests.map(({ inbox, token }) => ({
      queryKey: ['sponsor_mail_list', customerId, charityId, scope, inbox.id, token],
      staleTime: 60_000,
      gcTime: 0,
      retry: false,
      queryFn: (): Promise<MailList> => edgeFunctions.sponsorMailList({
        charity_id: charityId, customer_id: customerId,
        ...(inbox.id ? { inbox_id: inbox.id } : {}),
        ...(token ? { page_token: token } : {}),
      }),
    })),
  });
  return results.map((query, i) => {
    const { inbox, token } = requests[i];
    const next = query.data?.next_page_token;
    const more = next && !requests.some(r => r.inbox.id === inbox.id && r.token === next)
      ? () => setOlder(previous => previous.some(r => r.inbox.id === inbox.id && r.token === next)
        ? previous : [...previous, { inbox, token: next }]) : null;
    return { query, inbox, token, more };
  });
}

// One conversation's words, read live and dropped when it is closed.
export function useMyMailOpened(charityId: string, customerId: string, threadId: string | null, inboxId: string | null = null) {
  return useQuery({
    queryKey: ['sponsor_mail_open', customerId, threadId, charityId, useLiveMailbox(), inboxId],
    enabled: !!threadId,
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    queryFn: (): Promise<MailOpened> => edgeFunctions.sponsorMailOpen({ charity_id: charityId, customer_id: customerId, thread_id: threadId!, ...(inboxId ? { inbox_id: inboxId } : {}) }),
  });
}

export function useSaveMail(charityId: string, customerId: string, inboxId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (threadId: string) => edgeFunctions.sponsorMailSave({ charity_id: charityId, customer_id: customerId, thread_id: threadId, ...(inboxId ? { inbox_id: inboxId } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sponsor_mail_list', customerId] });
      qc.invalidateQueries({ queryKey: ['sponsor_mail_saved'] });
      qc.invalidateQueries({ queryKey: ['sponsor_mail_saved_mail'] });
    },
  });
}

export function useUntagMail(customerId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (savedId: string) => edgeFunctions.sponsorMailUntag({ saved_id: savedId }),
    onSuccess: () => {
      if (customerId) qc.invalidateQueries({ queryKey: ['sponsor_mail_list', customerId] });
      qc.invalidateQueries({ queryKey: ['sponsor_mail_saved'] });
    },
  });
}

// The conversations saved on a sponsor, by any rep of the charity. An empty
// list, never an error, while the tables do not exist or cannot be read.
export function useSavedMailThreads(customerId: string | null) {
  return useQuery({
    queryKey: ['sponsor_mail_saved', 'sponsor', customerId],
    enabled: !!customerId,
    retry: false,
    queryFn: async (): Promise<SavedThread[]> => {
      const { data, error } = await supabase
        .from('sponsor_mail_threads')
        .select(SAVED_THREAD_COLUMNS)
        .eq('customer_id', customerId!)
        .order('last_mail_at', { ascending: false })
        .limit(200);
      if (error) return [];
      return (data ?? []) as unknown as SavedThread[];
    },
  });
}

// Every saved mail on a sponsor, newest first, without its words. An empty
// list, never an error, while the tables do not exist or cannot be read.
export function useSavedMailLines(customerId: string | null) {
  return useQuery({
    queryKey: ['sponsor_mail_saved', 'lines', customerId],
    enabled: !!customerId,
    retry: false,
    queryFn: async (): Promise<SavedLine[]> => {
      const { data, error } = await supabase
        .from('sponsor_mail_messages')
        .select(SAVED_LINE_COLUMNS)
        .eq('customer_id', customerId!)
        .order('sent_at', { ascending: false })
        .limit(500);
      if (error) return [];
      return (data ?? []) as unknown as SavedLine[];
    },
  });
}

// One saved mail whole, with its words. Asked when its fold is opened.
export function useSavedMailOne(messageId: string | null) {
  return useQuery({
    queryKey: ['sponsor_mail_saved_mail', 'one', messageId],
    enabled: !!messageId,
    retry: false,
    queryFn: async (): Promise<MailMessage | null> => {
      const { data, error } = await supabase.from('sponsor_mail_messages').select(SAVED_MESSAGE_COLUMNS).eq('id', messageId!).maybeSingle();
      if (error) throw error;
      return (data as unknown as MailMessage | null) ?? null;
    },
  });
}

// A charity's own list of mail domains, for a super admin on the charity's
// admin page. Null, never an error, while the function or the table is not
// there: the card then shows nothing.
export function useMailDomains(charityId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['sponsor_mail_domains', charityId],
    enabled,
    retry: false,
    queryFn: async (): Promise<MailDomains | null> => {
      try {
        const r = await edgeFunctions.sponsorMailDomains(charityId);
        return r?.ok === true && r.ready ? r : null;
      } catch {
        return null;
      }
    },
  });
}

// Whether the database can keep a charity's mail domains (the
// sponsor_mail_domains migration). Asking for the table is refused while it
// does not exist, which is the answer. For the new-charity form, which has no
// charity to ask the function about yet.
export function useMailDomainTable(): boolean {
  const q = useQuery({
    queryKey: ['sponsor_mail_domains', 'table'],
    staleTime: (query) => (query.state.data ? Infinity : 5 * 60_000),
    retry: false,
    queryFn: async (): Promise<boolean> => {
      const { error } = await supabase.from('sponsor_mail_domains').select('id').limit(1);
      return !error;
    },
  });
  return q.data === true;
}

// Put a domain on the list, or take one off. The function answers with the
// list as it now stands, which replaces what the card shows. A rep's own
// "can my mailbox be read" answer may have just changed, so it is asked again.
export function useChangeMailDomains(charityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: { add: string } | { remove: string }) =>
      'add' in change
        ? edgeFunctions.sponsorMailDomainAdd({ charity_id: charityId, domain: change.add })
        : edgeFunctions.sponsorMailDomainRemove({ charity_id: charityId, domain_id: change.remove }),
    onSuccess: (r) => {
      qc.setQueryData(['sponsor_mail_domains', charityId], r.ready ? r : null);
      void refreshMail(qc);
      qc.invalidateQueries({ queryKey: ['charity_routing'] });
    },
  });
}

// The Google addresses this account has proved are its own: one for each
// Google identity the sign-in server holds for it. The first is the one the
// person signs in with; any other was connected in Settings.
export type GoogleMailbox = { identity: UserIdentity; address: string };

export function useGoogleMailboxes(userId: string | null | undefined) {
  return useQuery({
    queryKey: ['google_mailboxes', userId],
    enabled: !!userId,
    retry: false,
    queryFn: async (): Promise<{ mailboxes: GoogleMailbox[]; identities: number }> => {
      const { data, error } = await supabase.auth.getUserIdentities();
      if (error) throw error;
      const all = data?.identities ?? [];
      const mailboxes: GoogleMailbox[] = [];
      for (const identity of all) {
        const address = identity.provider === 'google' && typeof identity.identity_data?.email === 'string' ? identity.identity_data.email.trim().toLowerCase() : '';
        if (address && !mailboxes.some((m) => m.address === address)) mailboxes.push({ identity, address });
      }
      return { mailboxes, identities: all.length };
    },
  });
}

// Take a connected mailbox off the account. The sign-in server refuses when
// it is the account's only way in.
export function useDisconnectMailbox(userId: string | null | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (identity: UserIdentity) => {
      const { error } = await supabase.auth.unlinkIdentity(identity);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['google_mailboxes', userId] });
      void refreshMail(qc);
    },
  });
}

export function useMailboxSetting(userId?: string, charityId?: string | null, monitor = false) {
  return useQuery({
    queryKey: ['mailbox_setting', userId, charityId],
    refetchInterval: monitor ? 60_000 : false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
    enabled: !!userId && !!charityId,
    retry: false,
    queryFn: async () => {
      const result = await edgeFunctions.mailboxSetting(charityId!);
      return result?.ok && Array.isArray(result.domains) ? result : null;
    },
  });
}

// For the charity menu: a line for each charity that has mail domains of its
// own. Only quote a mailbox the server actually selected. Other charities
// may have independent choices, even when they share a Workspace domain.
export function useCharityMail(charityIds: string[], activeCharityId: string | null): Map<string, string> {
  const { user } = useAuth();
  const ids = [...charityIds].sort();
  const lists = useQuery({
    queryKey: ['sponsor_mail_domains', 'mine', user?.id, ids.join(',')],
    enabled: !!user && ids.length > 1,
    staleTime: 10 * 60_000,
    retry: false,
    queryFn: async (): Promise<{ charity_id: string; domain: string }[]> => {
      const { data, error } = await supabase.from('sponsor_mail_domains').select('charity_id, domain').in('charity_id', ids).order('domain');
      return error ? [] : (data ?? []);
    },
  });
  const rows = lists.data ?? [];
  const mine = useMyMail(rows.length > 0 ? user?.id : null, activeCharityId ?? '');
  const out = new Map<string, string>();
  if (rows.length === 0 || mine.state === 'off' || mine.state === 'no') return out;
  for (const id of ids) {
    const domains = rows.filter((r) => r.charity_id === id).map((r) => r.domain);
    if (!domains.length) continue;
    if (id === activeCharityId && mine.address) out.set(id, 'Mail: ' + mine.address);
    else if (id === activeCharityId && mine.state === 'connect') out.set(id, 'Choose a mailbox in Settings');
    else out.set(id, 'Mail domains: ' + domains.join(', '));
  }
  return out;
}

// Every mail saved on any of the charity's sponsors since a moment, newest
// first and without its words, with the conversations they were saved in:
// for the charity-wide Activity page (card #23). Empty, never an error, while
// the tables do not exist or cannot be read.
export const CHARITY_MAIL_LIMIT = 1000;
export function useCharitySavedMail(charityId: string | null | undefined, since: string | null) {
  return useQuery({
    queryKey: ['sponsor_mail_saved', 'charity', charityId, since],
    enabled: !!charityId && !!since,
    retry: false,
    staleTime: 60_000,
    queryFn: async (): Promise<{ lines: SavedLine[]; threads: SavedThread[] }> => {
      const [linesR, threadsR] = await Promise.all([
        supabase
          .from('sponsor_mail_messages')
          .select(SAVED_LINE_COLUMNS)
          .eq('charity_id', charityId!)
          .gte('sent_at', since!)
          .order('sent_at', { ascending: false })
          .limit(CHARITY_MAIL_LIMIT),
        // A mail in the range belongs to a conversation whose last mail is in
        // the range too.
        supabase
          .from('sponsor_mail_threads')
          .select(SAVED_THREAD_COLUMNS)
          .eq('charity_id', charityId!)
          .gte('last_mail_at', since!)
          .limit(CHARITY_MAIL_LIMIT),
      ]);
      if (linesR.error) return { lines: [], threads: [] };
      return {
        lines: (linesR.data ?? []) as unknown as SavedLine[],
        threads: (threadsR.error ? [] : threadsR.data ?? []) as unknown as SavedThread[],
      };
    },
  });
}
