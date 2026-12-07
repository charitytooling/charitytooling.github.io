// The History note an email leaves behind, written by the functions that
// send one. It names the person the email went to (card #4), so that person's
// "Last spoke" line counts an email sent from the app.
//
// A note is never lost to that: if the database refuses the note with a
// person (one from before notes.contact_id, say), it is written again
// without one, which is what these functions wrote before.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.45.4';

export async function insertEmailNote(
  client: SupabaseClient,
  note: {
    charity_id: string;
    customer_id: string;
    // The person the email was sent to; null when there is none to name.
    contact_id: string | null;
    body: string;
    created_by: string;
  },
): Promise<void> {
  const { contact_id, ...rest } = note;
  const row = { ...rest, kind: 'email' };
  if (contact_id) {
    const { error } = await client.from('notes').insert({ ...row, contact_id });
    if (!error) return;
    console.error('email note: could not name the person, writing it without one', error.message);
  }
  await client.from('notes').insert(row);
}
