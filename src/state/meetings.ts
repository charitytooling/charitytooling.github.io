import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import type { Database } from '@/lib/database.types';
import { functionRefusal } from '@/lib/edgeFunctions';
import { supabase } from '@/lib/supabase';

export type Meeting = Database['public']['Tables']['meetings']['Row'];
export type Slot = { day: string; time: string; minutes: number };
export type Request = { charity_id: string; meeting_id: string } & (
  | ({ action: 'make'; channel: Meeting['channel']; customer_id: string; contact_id: string | null; guest_email?: string; recover_only?: boolean } & Slot)
  | ({ action: 'move'; previous: string; previous_minutes: number } & Slot)
  | { action: 'cancel'; previous?: string; previous_minutes?: number }
);
type Status = {
  available: boolean; scheduling?: boolean; address?: string; connect?: boolean; sign_in_with_google?: boolean;
  not_granted?: boolean; preview?: boolean;
};

export function useMeetingStatus(charity: string, enabled: boolean) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['meeting_status', user?.id, charity], enabled: enabled && !!user,
    retry: false, staleTime: 60000,
    queryFn: async (): Promise<Status | null> => {
      // Table and function ship separately. Before the migration, keep the old composer.
      const table = await supabase.from('meetings').select('id').eq('charity_id', charity).limit(1);
      if (table.error) return null;
      const { data, error } = await supabase.functions.invoke<Status>('google-meeting', {
        body: { action: 'status', charity_id: charity },
      });
      // A deployment of the original status-only function cannot schedule.
      return error || (data?.available && !data.scheduling) ? null : data;
    },
  });
}

// Read only this rep's app meetings for the selected day. The extra time on
// either side covers the charity's UTC offset and calls crossing midnight.
export function useMeetingTimes(charity: string, day: string) {
  const { user } = useAuth();
  const midnight = Date.parse(day + 'T00:00Z');
  return useQuery({
    queryKey: ['meeting_times', user?.id, charity, day],
    enabled: !!user && Number.isFinite(midnight), staleTime: 30000, retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.from('meetings').select('id,starts_at,minutes')
        .eq('rep_id', user!.id).eq('charity_id', charity)
        .gte('starts_at', new Date(midnight - 86400000).toISOString())
        .lt('starts_at', new Date(midnight + 172800000).toISOString());
      if (error) throw error;
      return data;
    },
  });
}

export function useMeeting(id: string, charity: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['meeting', user?.id, charity, id], staleTime: 30000,
    queryFn: async (): Promise<Meeting> => {
      const { data, error } = await supabase.from('meetings')
        .select('id,charity_id,customer_id,contact_id,rep_id,channel,starts_at,time_zone,minutes,meet_url')
        .eq('id', id).eq('charity_id', charity).single();
      if (error) throw error;
      return data;
    },
  });
}

const messages: Record<string, string> = {
  'invalid-time': 'Choose a future time that occurs once on this date.',
  'contact-changed': 'The email address changed. Close the draft and check the recipient.',
  'contact-unavailable': 'This person is no longer listed. Check the sponsor’s details.',
  'sponsor-unavailable': 'This sponsor is no longer available.',
  'not-ready': 'Scheduling isn’t set up yet. You can still use a saved link.',
  'calendar-unavailable': 'Reconnect your Google account to use this calendar.',
  'google-refused': 'Google declined the meeting. Check the calendar connection or use a saved link.',
  'conference-failed': 'Google couldn’t make a Meet link. The event was removed.',
  'forbidden': 'Only an active member can schedule a meeting.',
  'retry-cancel': 'Google removed the event. Retry to finish clearing the follow-up.',
  'meeting-not-found': 'This meeting is no longer available on your calendar.',
  'changed': 'This meeting changed. Refresh the calendar before trying again.',
  'retry-meeting': 'Google may already have the event. Retry here to recover it without a second invitation.',
  'check-calendar': 'We couldn’t confirm the change. Check your Google calendar before trying again.',
};
export class MeetingError extends Error {
  constructor(readonly code: string) {
    super(messages[code] ?? messages['check-calendar']);
  }
}

export function useSchedule() {
  const qc = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (request: Request) => {
      const { data, error } = await supabase.functions.invoke<{ ok: boolean; meeting?: Meeting }>('google-meeting', { body: request });
      if (error) throw new MeetingError((await functionRefusal(error))?.error ?? 'check-calendar');
      if (!data?.ok || (request.action !== 'cancel' && !data.meeting?.meet_url)) throw new MeetingError('check-calendar');
      return data.meeting;
    },
    onSettled: () => {
      for (const key of ['meeting', 'meeting_times', 'follow_ups', 'follow_ups_calendar', 'next_follow_up',
        'customer_ids_with_open_followups', 'follow_ups_due_by_customer', 'charity_activity']) {
        void qc.invalidateQueries({ queryKey: [key] });
      }
    },
  });
}
