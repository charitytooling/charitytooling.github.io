import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import type { TimelineEmail } from '@/lib/timeline';

// The emails the app sent to a sponsor, newest first, without their bodies:
// a body is read only when its fold is opened. A read that is refused answers
// an empty list, so the rest of History still shows; the notes the senders
// wrote then stand in for the emails, as they did before the timeline.
//
// `stamp` is the newest note on the sponsor. Every send writes a note, and
// every screen that sends already reads the notes again, so a new note is the
// sign to read the emails again too, with nothing for a sender to remember.
export function useCustomerEmails(customerId: string | null | undefined, stamp: string) {
  return useQuery({
    queryKey: ['email_log', 'customer', customerId, stamp],
    enabled: !!customerId,
    retry: false,
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<TimelineEmail[]> => {
      const { data, error } = await supabase
        .from('email_log')
        .select('id, customer_id, subject, to_email, status, sent_by, sent_at')
        .eq('customer_id', customerId!)
        .order('sent_at', { ascending: false })
        .limit(500);
      if (error) return [];
      return (data ?? []) as TimelineEmail[];
    },
  });
}

// The copy the app kept of one email, read when its fold is opened. null
// when it kept none: a receipt's words are not stored, only that it went.
export function useEmailBody(emailId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['email_log', 'body', emailId],
    enabled,
    staleTime: Infinity,
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await supabase.from('email_log').select('body_html').eq('id', emailId).maybeSingle();
      if (error) throw error;
      return data?.body_html ?? null;
    },
  });
}
