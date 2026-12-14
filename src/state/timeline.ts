import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { CALL_COLUMNS, type Call } from '@/lib/phone';
import type { TimelineEmail } from '@/lib/timeline';
import type { NoteRow } from '@/state/notes';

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
    // Keep a previous read only for a refresh of the same sponsor.
    placeholderData: (rows, previous) => previous?.queryKey[2] === customerId ? rows : undefined,
    queryFn: async (): Promise<TimelineEmail[]> => {
      const { data, error } = await supabase
        .from('email_log')
        .select('id, customer_id, subject, to_email, status, sent_by, sent_at, resend_id')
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

// --- The charity-wide Activity page ----------------------------------------------

// The most rows read from each table for one range. A range that reaches it
// is cut short, and the page says so.
export const ACTIVITY_LIMIT = 1000;

type Named = { customer: { id: string; display_name: string | null; archived_at: string | null } | null };
export type ActivityNote = NoteRow & Named;
export type ActivityEmail = TimelineEmail & Named;

export type CharityActivity = {
  notes: ActivityNote[];
  emails: ActivityEmail[];
  calls: Call[];
  // The name of every sponsor a row belongs to.
  sponsors: Map<string, string>;
  // Which of them are archived: those are offered no next move.
  archived: Set<string>;
  // True when a table had more rows in the range than were read.
  cut: boolean;
};

// Everything on record for a charity since a moment: the notes, the emails
// the app sent, and the calls through the app, each read from its own table
// with the signed-in rep's own rights. `withCalls` is false where the
// database has no phone tables.
export function useCharityActivity(charityId: string | null | undefined, since: string, withCalls: boolean) {
  return useQuery({
    queryKey: ['charity_activity', charityId, since, withCalls],
    enabled: !!charityId,
    staleTime: 60_000,
    queryFn: async (): Promise<CharityActivity> => {
      const notesQ = supabase
        .from('notes')
        .select('*, author:profiles!notes_created_by_profile_fkey(id, email), customer:customers(id, display_name, archived_at)')
        .eq('charity_id', charityId!)
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(ACTIVITY_LIMIT);
      const emailsQ = supabase
        .from('email_log')
        .select(
          'id, customer_id, subject, to_email, status, sent_by, sent_at, resend_id, customer:customers(id, display_name, archived_at, customer_contacts(id, email))',
        )
        .eq('charity_id', charityId!)
        .gte('sent_at', since)
        .order('sent_at', { ascending: false })
        .limit(ACTIVITY_LIMIT);
      const callsQ = withCalls
        ? supabase
            .from('calls')
            .select(CALL_COLUMNS)
            .eq('charity_id', charityId!)
            .gte('started_at', since)
            .order('started_at', { ascending: false })
            .limit(ACTIVITY_LIMIT)
        : null;
      const [notesR, emailsR, callsR] = await Promise.all([notesQ, emailsQ, callsQ]);
      // The notes are the page's backbone: without them it says so. The other
      // two are left out when they cannot be read, as on a sponsor's page.
      if (notesR.error) throw notesR.error;
      const notes = (notesR.data ?? []) as unknown as ActivityNote[];
      const emails = (emailsR.error ? [] : emailsR.data ?? []) as unknown as ActivityEmail[];
      const calls = (callsR && !callsR.error ? callsR.data ?? [] : []) as unknown as Call[];

      const sponsors = new Map<string, string>();
      const archived = new Set<string>();
      const read = (c: { id: string; display_name: string | null; archived_at: string | null }) => {
        sponsors.set(c.id, c.display_name ?? 'Unnamed sponsor');
        if (c.archived_at != null) archived.add(c.id);
      };
      for (const row of [...notes, ...emails]) {
        if (row.customer) read(row.customer);
      }
      // A call's row names its sponsor by id alone.
      const missing = [...new Set(calls.map((c) => c.customer_id).filter((id): id is string => !!id && !sponsors.has(id)))];
      for (let i = 0; i < missing.length; i += 200) {
        const { data } = await supabase.from('customers').select('id, display_name, archived_at').in('id', missing.slice(i, i + 200));
        for (const c of data ?? []) read(c);
      }
      return {
        notes,
        emails,
        calls,
        sponsors,
        archived,
        cut: notes.length >= ACTIVITY_LIMIT || emails.length >= ACTIVITY_LIMIT || calls.length >= ACTIVITY_LIMIT,
      };
    },
  });
}

// Sponsors by id, for a line whose own read does not carry its sponsor (a
// text, a saved mail): each one's name, and which are archived. Asked only
// for the ids given.
export type SponsorsById = { names: Map<string, string>; archived: Set<string> };
export function useSponsorsById(ids: string[]) {
  const key = [...ids].sort().join(',');
  return useQuery({
    queryKey: ['sponsor_names', key],
    enabled: ids.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<SponsorsById> => {
      const names = new Map<string, string>();
      const archived = new Set<string>();
      const all = key.split(',');
      for (let i = 0; i < all.length; i += 200) {
        const { data } = await supabase.from('customers').select('id, display_name, archived_at').in('id', all.slice(i, i + 200));
        for (const c of data ?? []) {
          names.set(c.id, c.display_name ?? 'Unnamed sponsor');
          if (c.archived_at != null) archived.add(c.id);
        }
      }
      return { names, archived };
    },
  });
}
