import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveMailbox } from './sponsorMail';
import { edgeFunctions } from '@/lib/edgeFunctions';
import type { MailOpened } from '@/lib/sponsorMail';
import type { AsideList, UnfiledList } from '@/lib/unfiledMail';

// The rep's own unfiled mail, read live. `q` empty: what the app suggests.
// Asked only while the section is open, and dropped when it closes: the list
// is never kept on the device. A look reads many conversations' headers, so
// it is not asked again just because the window came back into view.
export function useUnfiledMail(charityId: string, q: string, enabled: boolean) {
  return useQuery({
    queryKey: ['unfiled_mail', 'list', charityId, q, useLiveMailbox()],
    enabled,
    staleTime: 5 * 60_000,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: (): Promise<UnfiledList> => edgeFunctions.unfiledMail({ charity_id: charityId, ...(q ? { q } : {}) }),
  });
}

// One conversation's words, read live and dropped when it is closed.
export function useUnfiledOpened(charityId: string, threadId: string | null, other: string) {
  return useQuery({
    queryKey: ['unfiled_mail', 'open', charityId, threadId, other, useLiveMailbox()],
    enabled: !!threadId,
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    queryFn: (): Promise<MailOpened> => edgeFunctions.unfiledMailOpen({ charity_id: charityId, thread_id: threadId!, other }),
  });
}

// What the rep set aside as "Not a sponsor", for putting back.
export function useUnfiledAside(charityId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['unfiled_mail', 'aside', charityId, useLiveMailbox()],
    enabled,
    staleTime: 60_000,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: (): Promise<AsideList> => edgeFunctions.unfiledMailAsideList({ charity_id: charityId }),
  });
}

// Files a conversation under a sponsor. The sponsor's saved mail is read
// again; the list of unfiled mail is not (the page takes the row out itself).
export function useFileMail(charityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { customerId: string; threadId: string; other: string; contactId: string | null }) =>
      edgeFunctions.unfiledMailFile({
        charity_id: charityId,
        customer_id: a.customerId,
        thread_id: a.threadId,
        other: a.other,
        ...(a.contactId ? { contact_id: a.contactId } : {}),
      }),
    onSuccess: (_data, a) => {
      qc.invalidateQueries({ queryKey: ['sponsor_mail_list', a.customerId] });
      qc.invalidateQueries({ queryKey: ['sponsor_mail_saved'] });
      qc.invalidateQueries({ queryKey: ['sponsor_mail_saved_mail'] });
    },
  });
}

// "Not a sponsor", and with `back` the way back.
export function useSetMailAside(charityId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { threadId: string; back: boolean }) =>
      edgeFunctions.unfiledMailAside({ charity_id: charityId, thread_id: a.threadId, ...(a.back ? { back: true } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['unfiled_mail', 'aside', charityId] });
    },
  });
}
