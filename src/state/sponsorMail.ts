import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { edgeFunctions, functionRefusal } from '@/lib/edgeFunctions';
import { supabase } from '@/lib/supabase';
import {
  SAVED_LINE_COLUMNS,
  SAVED_MESSAGE_COLUMNS,
  SAVED_THREAD_COLUMNS,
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

export function useMyMailState(userId: string | null | undefined): MyMailState {
  const q = useQuery({
    queryKey: ['sponsor_mail_status', userId],
    enabled: !!userId,
    // It changes only when someone sets the Workspace up, so ask rarely.
    staleTime: 30 * 60_000,
    gcTime: 60 * 60_000,
    retry: false,
    queryFn: async (): Promise<MyMailState> => {
      try {
        const r = await edgeFunctions.sponsorMailStatus();
        if (r?.ok !== true) return 'no';
        return r.available === true ? 'yes' : r.sign_in_with_google === true ? 'sign-in' : 'no';
      } catch {
        return 'no';
      }
    },
  });
  return q.data ?? 'no';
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
