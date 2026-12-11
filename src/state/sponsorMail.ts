import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  type MailMessage,
  type MailOpened,
  type SavedLine,
  type SavedThread,
} from '@/lib/sponsorMail';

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
export type MyMail = { state: MyMailState | 'connect' | 'off'; address: string | null; domains: string[] };
const NO_MAIL: MyMail = { state: 'no', address: null, domains: [] };

export function useMyMail(userId: string | null | undefined, charityId: string): MyMail {
  const q = useQuery({
    // Asked for each charity: each has its own list of mail domains.
    queryKey: ['sponsor_mail_status', userId, charityId],
    enabled: !!userId && !!charityId,
    // It changes only when someone sets the Workspace up, so ask rarely.
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
    queryFn: async (): Promise<MyMail> => {
      try {
        const r = await edgeFunctions.sponsorMailStatus(charityId);
        if (r?.ok !== true) return NO_MAIL;
        if (r.reading_off === true) return { ...NO_MAIL, state: 'off' };
        if (r.available === true) return { state: 'yes', address: typeof r.address === 'string' ? r.address : null, domains: [] };
        if (r.sign_in_with_google === true) return { ...NO_MAIL, state: 'sign-in' };
        if (r.connect === true) return { state: 'connect', address: null, domains: Array.isArray(r.domains) ? r.domains.filter((d) => typeof d === 'string') : [] };
        return NO_MAIL;
      } catch {
        return NO_MAIL;
      }
    },
  });
  return q.data ?? NO_MAIL;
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
    onSuccess: (r) => {
      qc.setQueryData(['sponsor_mail_reading', userId], r.ready ? { off: r.off === true } : null);
      if (r.off) {
        qc.removeQueries({ queryKey: ['sponsor_mail_list'] });
        qc.removeQueries({ queryKey: ['sponsor_mail_open'] });
        qc.removeQueries({ queryKey: ['unfiled_mail'] });
      }
      return qc.invalidateQueries({ queryKey: ['sponsor_mail_status'] });
    },
  });
}

// The function's one word for why it refused, for refusalWords().
export async function refusalWord(err: unknown): Promise<string | null> {
  return (await functionRefusal(err))?.error ?? null;
}

// The rep's own conversations with this sponsor, a page at a time, read live.
// Asked only while the fold is open, and dropped when it closes: the list is
// never kept on the device.
export function useMyMailList(charityId: string, customerId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['sponsor_mail_list', customerId],
    enabled,
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }): Promise<MailList> =>
      edgeFunctions.sponsorMailList({ charity_id: charityId, customer_id: customerId, ...(pageParam ? { page_token: pageParam } : {}) }),
    getNextPageParam: (last) => last.next_page_token,
  });
}

// One conversation's words, read live and dropped when it is closed.
export function useMyMailOpened(charityId: string, customerId: string, threadId: string | null) {
  return useQuery({
    queryKey: ['sponsor_mail_open', customerId, threadId],
    enabled: !!threadId,
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    queryFn: (): Promise<MailOpened> => edgeFunctions.sponsorMailOpen({ charity_id: charityId, customer_id: customerId, thread_id: threadId! }),
  });
}

export function useSaveMail(charityId: string, customerId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (threadId: string) => edgeFunctions.sponsorMailSave({ charity_id: charityId, customer_id: customerId, thread_id: threadId }),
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
      qc.invalidateQueries({ queryKey: ['sponsor_mail_status'] });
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
      qc.invalidateQueries({ queryKey: ['sponsor_mail_status'] });
    },
  });
}

// For the charity menu: a line for each charity that has mail domains of its
// own. "Mail: name@domain" when one of the person's Google mailboxes is on
// one of them (the same choice the function makes: the account's own address
// first, then the others in order), or which domain to connect a mailbox on.
// A charity with no list has no line, so for most people the map is empty.
// So it is for someone who turned mail reading off: none of their mailboxes
// is read, and the menu says nothing about mail. (`activeCharityId`: the
// charity in view, whose "can my mailbox be read" answer carries the switch.)
// Never an error: no table yet, or a read that failed, is an empty map.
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
  const boxes = useGoogleMailboxes(rows.length > 0 ? user?.id : null);
  // Asked only when there is a line to show at all.
  const mine = useMyMail(rows.length > 0 ? user?.id : null, activeCharityId ?? '');
  const out = new Map<string, string>();
  if (rows.length === 0 || boxes.isLoading || mine.state === 'off') return out;
  const signIn = (user?.email ?? '').trim().toLowerCase();
  const proved = (boxes.data?.mailboxes ?? []).map((m) => m.address);
  const inOrder = [...proved.filter((a) => a === signIn), ...proved.filter((a) => a !== signIn).sort()];
  for (const id of ids) {
    const domains = rows.filter((r) => r.charity_id === id).map((r) => r.domain);
    if (domains.length === 0) continue;
    const address = inOrder.find((a) => domains.includes(a.slice(a.lastIndexOf('@') + 1)));
    out.set(id, address ? `Mail: ${address}` : `Connect a mailbox on ${domains.join(' or ')}`);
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
