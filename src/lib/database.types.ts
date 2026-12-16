// Hand-maintained mirror of the Supabase schema. Regenerate with
// `supabase gen types typescript --linked > src/lib/database.types.ts`
// once the project is linked.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      prepared_opportunities: {
        Row: {
          charity_id: string; rep_id: string; for_day: string; slot: number; passed: boolean;
          ein: string; name: string; city: string | null; state: string | null; category: string | null;
          tax_period: string | null; assets: number | null; is_daf: boolean; grants: number | null;
          grant_year: number | null; region_match: boolean; category_match: boolean;
          team_fit: boolean; subject: string; body: string;
        };
        Insert: never;
        Update: { passed: boolean };
        Relationships: [];
      };
      prepared_preferences: {
        Row: {
          charity_id: string; rep_id: string; region: string | null; category: string | null;
          ask: 'intro' | 'call' | 'summary';
        };
        Insert: Database['public']['Tables']['prepared_preferences']['Row'];
        Update: Partial<Database['public']['Tables']['prepared_preferences']['Row']>;
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          email: string | null;
          full_name: string | null;
          avatar_url: string | null;
          is_super_admin: boolean;
          must_change_password: boolean;
          suspended_at: string | null;
          contact_queue_sort:
            | 'stalest_first'
            | 'followup_due_soonest'
            | 'name_az'
            | 'newest_added'
            | 'random';
          // How this person signs an email (to-do card #8). Arrives with the
          // profile_email_signature migration; read by its own query, never
          // by the profile's, so the app runs before the column exists.
          email_signature: string | null;
          // A test account (to-do card #12): one a super admin may sign a
          // device in as from the Admin page. Set in the SQL editor only, and
          // read by the test-sign-in function, never by the app.
          is_test?: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & { id: string };
        Update: Partial<Database['public']['Tables']['profiles']['Row']>;
        Relationships: [];
      };
      charities: {
        Row: {
          id: string;
          name: string;
          slug: string | null;
          ein: string | null;
          address_line1: string | null;
          address_line2: string | null;
          city: string | null;
          state: string | null;
          postal_code: string | null;
          country: string | null;
          default_tz: string;
          resend_from_email: string | null;
          resend_from_name: string | null;
          receipt_signatory_name: string | null;
          receipt_disclaimer: string | null;
          stripe_account_id: string | null;
          stripe_charges_enabled: boolean;
          check_payable_to: string | null;
          check_mail_to_line1: string | null;
          check_mail_to_line2: string | null;
          check_mail_to_city: string | null;
          check_mail_to_state: string | null;
          check_mail_to_postal_code: string | null;
          check_memo_default: string | null;
          check_instructions_md: string | null;
          ach_bank_name: string | null;
          ach_account_name: string | null;
          ach_account_type: 'checking' | 'savings' | null;
          ach_routing_number: string | null;
          ach_account_number: string | null;
          wire_swift_bic: string | null;
          wire_intermediary_md: string | null;
          ach_instructions_md: string | null;
          card_default_amount_cents: number | null;
          card_recurring_enabled: boolean;
          check_subject_template: string | null;
          check_body_template_md: string | null;
          check_data_block: Json | null;
          cash_subject_template: string | null;
          cash_body_template_md: string | null;
          cash_data_block: Json | null;
          card_subject_template: string | null;
          card_body_template_md: string | null;
          card_data_block: Json | null;
          ach_subject_template: string | null;
          ach_body_template_md: string | null;
          ach_data_block: Json | null;
          // The charity's facts (to-do card #8). They arrive with the
          // charity_facts migration; see src/lib/fields.ts.
          fact_legal_name: string | null;
          fact_what_we_do: string | null;
          fact_who_we_serve: string | null;
          fact_where_we_serve: string | null;
          fact_story_1: string | null;
          fact_story_2: string | null;
          fact_form_990_year: string | null;
          fact_revenue: string | null;
          fact_people_helped: string | null;
          fact_program_percent: string | null;
          fact_form_990_url: string | null;
          fact_next_contact_name: string | null;
          fact_next_contact_title: string | null;
          fact_tax_receipt_answer: string | null;
          fact_reporting_promise: string | null;
          facts_updated_at: string | null;
          // Under Settings (to-do card #17). They arrive with the
          // charity_contact_and_receipt_lines migration, so a row read
          // before it runs has none of them.
          phone?: string | null;
          website?: string | null;
          receipt_tax_exempt_line?: string | null;
          receipt_reply_to_email?: string | null;
          // The charity's logo for its receipts: its path in the
          // receipt-logos bucket (to-do card #17). Arrives with the
          // receipt_logo migration.
          receipt_logo_path?: string | null;
          // A charity for testing (to-do card #12), set in the SQL editor
          // only. Arrived with the test_sign_ins migration. Card #16 reads
          // it: a sandbox charity's verification is never due.
          is_sandbox?: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['charities']['Row']> & { name: string };
        Update: Partial<Database['public']['Tables']['charities']['Row']>;
        Relationships: [];
      };
      charity_members: {
        Row: {
          charity_id: string;
          user_id: string;
          role: 'admin' | 'rep';
          invited_by: string | null;
          invited_at: string | null;
          accepted_at: string | null;
          deactivated_at: string | null;
        };
        Insert: Partial<Database['public']['Tables']['charity_members']['Row']> & {
          charity_id: string;
          user_id: string;
          role: 'admin' | 'rep';
        };
        Update: Partial<Database['public']['Tables']['charity_members']['Row']>;
        Relationships: [];
      };
      // One row per check of a charity against the 95% standard (card #16).
      // Added by 20261210160000_charity_verifications.sql; until that
      // migration is applied the table does not exist. A super admin adds a
      // row, the charity's members read it, and nobody edits one. The ratio
      // and whether it meets the standard are worked out by the database.
      charity_verifications: {
        Row: {
          id: string;
          charity_id: string;
          basis: 'form_990' | 'books';
          filing_year: number;
          program_expenses: number;
          total_expenses: number;
          program_ratio: number;
          meets_standard: boolean;
          source_url: string | null;
          attested_on: string | null;
          note: string | null;
          checked_by: string | null;
          checked_on: string;
          next_due_on: string;
          created_at: string;
        };
        Insert: {
          charity_id: string;
          basis: 'form_990' | 'books';
          filing_year: number;
          program_expenses: number;
          total_expenses: number;
          source_url?: string | null;
          attested_on?: string | null;
          note?: string | null;
          checked_on: string;
          next_due_on: string;
        };
        Update: never;
        Relationships: [];
      };
      join_codes: {
        Row: {
          id: string;
          charity_id: string;
          code: string;
          role: 'admin' | 'rep';
          max_uses: number;
          uses: number;
          expires_at: string;
          created_by: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['join_codes']['Row']> & { charity_id: string; code: string; role: 'admin' | 'rep'; expires_at: string };
        Update: Partial<Database['public']['Tables']['join_codes']['Row']>;
        Relationships: [];
      };
      invitations: {
        Row: {
          id: string;
          email: string | null;
          charity_id: string;
          role: 'admin' | 'rep';
          token: string;
          invited_by: string;
          expires_at: string;
          accepted_at: string | null;
          created_at: string;
          code: string | null;
          max_uses: number;
          uses: number;
        };
        Insert: Partial<Database['public']['Tables']['invitations']['Row']> & {
          email?: string | null;
          charity_id: string;
          role: 'admin' | 'rep';
          token: string;
          invited_by: string;
        };
        Update: Partial<Database['public']['Tables']['invitations']['Row']>;
        Relationships: [];
      };
      customers: {
        Row: {
          id: string;
          charity_id: string;
          display_name: string | null;
          website: string | null;
          address_line1: string | null;
          address_line2: string | null;
          city: string | null;
          state: string | null;
          postal_code: string | null;
          country: string | null;
          preferred_contact_method: 'email' | 'phone' | 'mail' | null;
          last_contacted_at: string | null;
          giving_total_cents: number;
          tags: string[];
          notes_summary: string | null;
          completeness_score: number;
          ein: string | null;
          filing_revenue: number | null;
          filing_income: number | null;
          filing_assets: number | null;
          filing_tax_period: string | null;
          filing_phone: string | null;
          website_phone: string | null;
          // Fit: whether the sponsor is worth pursuing. Null means not judged.
          // Added by 20261205120000_customer_fit.sql; until that migration is
          // applied these keys are absent from the rows the API returns.
          fit: 'fit' | 'not_fit' | 'unsure' | null;
          fit_scope: 'local' | 'regional' | 'statewide' | 'national' | 'international' | null;
          fit_note: string | null;
          fit_source: 'rep' | 'suggestion' | null;
          fit_finding_id: string | null;
          fit_set_by: string | null;
          fit_set_at: string | null;
          archived_at: string | null;
          archived_by: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['customers']['Row']> & { charity_id: string };
        Update: Partial<Database['public']['Tables']['customers']['Row']>;
        Relationships: [];
      };
      customer_contacts: {
        Row: {
          id: string;
          customer_id: string;
          charity_id: string;
          first_name: string | null;
          last_name: string | null;
          email: string | null;
          phone: string | null;
          note: string | null;
          // The person's job at the sponsor. Arrives with the
          // follow_up_person_and_owner migration; see src/lib/relationships.ts.
          title: string | null;
          is_primary: boolean;
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['customer_contacts']['Row']> & {
          customer_id: string;
        };
        Update: Partial<Database['public']['Tables']['customer_contacts']['Row']>;
        Relationships: [];
      };
      customer_field_defs: {
        Row: {
          id: string;
          charity_id: string;
          label: string;
          kind: 'text' | 'url' | 'email' | 'tel' | 'number' | 'money';
          sort_order: number;
          archived_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['customer_field_defs']['Row']> & {
          charity_id: string;
          label: string;
          kind: 'text' | 'url' | 'email' | 'tel' | 'number' | 'money';
        };
        Update: Partial<Database['public']['Tables']['customer_field_defs']['Row']>;
        Relationships: [];
      };
      customer_field_values: {
        Row: {
          id: string;
          customer_id: string;
          charity_id: string;
          field_def_id: string;
          value: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['customer_field_values']['Row']> & {
          customer_id: string;
          field_def_id: string;
        };
        Update: Partial<Database['public']['Tables']['customer_field_values']['Row']>;
        Relationships: [];
      };
      notes: {
        Row: {
          id: string;
          customer_id: string;
          charity_id: string;
          kind: 'call' | 'email' | 'meeting' | 'research' | 'other';
          body: string;
          // The person the call, email or meeting was with (same migration).
          contact_id: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['notes']['Row']> & {
          customer_id: string;
          charity_id: string;
          kind: 'call' | 'email' | 'meeting' | 'research' | 'other';
          body: string;
        };
        Update: Partial<Database['public']['Tables']['notes']['Row']>;
        Relationships: [];
      };
      meetings: {
        Row: {
          id: string;
          charity_id: string;
          customer_id: string;
          contact_id: string | null;
          rep_id: string;
          channel: 'email' | 'text';
          meet_url: string;
          starts_at: string;
          time_zone: string;
          minutes: number;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      follow_ups: {
        Row: {
          id: string;
          customer_id: string;
          charity_id: string;
          due_date: string;
          status: 'open' | 'done' | 'snoozed';
          reason: string | null;
          // The person to follow up with, and the rep whose follow-up it is
          // (same migration). Null: no person yet / belongs to nobody.
          contact_id: string | null;
          assigned_to: string | null;
          // The time of day, 'HH:MM:SS', on the clock where the charity is.
          // Null: the day as a whole. Added by
          // 20261207230000_follow_up_due_time.sql; until that migration is
          // applied a row has no such field and it must never be written.
          due_time: string | null;
          google_meeting_id?: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['follow_ups']['Row']> & {
          customer_id: string;
          charity_id: string;
          due_date: string;
        };
        Update: Partial<Database['public']['Tables']['follow_ups']['Row']>;
        Relationships: [];
      };
      // Locked in (card #6): one rep approaching one sponsor for one charity.
      // Added by 20261206180000_approaches.sql; until that migration is
      // applied the table does not exist. Rows are written by the database
      // only: the note trigger, close_approach and hand_over_approach.
      approaches: {
        Row: {
          id: string;
          charity_id: string;
          customer_id: string;
          // The sponsor's EIN as digits. Null for a sponsor with none.
          ein: string | null;
          rep_id: string | null;
          opened_at: string;
          opened_by: string | null;
          closed_at: string | null;
          closed_by: string | null;
          outcome: 'declined' | 'withdrawn' | 'handed_over' | null;
          outcome_note: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [
          {
            foreignKeyName: 'approaches_customer_id_fkey';
            columns: ['customer_id'];
            isOneToOne: false;
            referencedRelation: 'customers';
            referencedColumns: ['id'];
          },
        ];
      };
      materials: {
        Row: {
          id: string;
          charity_id: string;
          title: string;
          kind: 'link' | 'file';
          url: string | null;
          link_access: 'open' | 'sign_in' | null;
          link_checked_at: string | null;
          storage_path: string | null;
          file_name: string | null;
          mime_type: string | null;
          size_bytes: number | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['materials']['Row']> & {
          charity_id: string;
          title: string;
          kind: 'link' | 'file';
        };
        Update: Partial<Database['public']['Tables']['materials']['Row']>;
        Relationships: [];
      };
      // Google Mail conversations a rep saved on a sponsor from their own
      // mailbox. Written only by the sponsor-mail function; members read.
      sponsor_mail_threads: {
        Row: {
          id: string;
          charity_id: string;
          customer_id: string;
          contact_id: string | null;
          user_id: string | null;
          gmail_thread_id: string;
          subject: string | null;
          mail_count: number;
          in_count: number;
          first_mail_at: string | null;
          last_mail_at: string | null;
          last_direction: 'in' | 'out' | null;
          saved_at: string;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // A charity's own list of mail domains. Members read it; only the
      // sponsor-mail function writes it, for a super admin.
      sponsor_mail_domains: {
        Row: {
          id: string;
          charity_id: string;
          domain: string;
          added_by: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      sponsor_mail_messages: {
        Row: {
          id: string;
          thread_id: string;
          charity_id: string;
          customer_id: string;
          gmail_message_id: string;
          rfc_message_id: string | null;
          sent_at: string | null;
          direction: 'in' | 'out';
          from_sponsor: boolean;
          from_name: string | null;
          from_email: string | null;
          to_emails: string[];
          cc_emails: string[];
          subject: string | null;
          snippet: string | null;
          body_text: string | null;
          attachments: unknown;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // Calls from the app (card #7). Written only by the phone functions.
      // Twilio's own ids, and the code a rep is proving a phone with, are not
      // granted to anyone signed in, so they are not listed here and every
      // read names its columns.
      phone_lines: {
        Row: {
          id: string;
          charity_id: string;
          phone_number: string;
          recording_notice: string | null;
          active: boolean;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      rep_phones: {
        Row: {
          user_id: string;
          phone_number: string;
          verified_at: string | null;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      calls: {
        Row: {
          id: string;
          charity_id: string;
          line_id: string | null;
          customer_id: string | null;
          contact_id: string | null;
          rep_id: string | null;
          direction: 'outbound' | 'inbound';
          status:
            | 'starting'
            | 'ringing_rep'
            | 'rep_answered'
            | 'dialing'
            | 'answered'
            | 'completed'
            | 'no_answer'
            | 'busy'
            | 'failed'
            | 'rep_missed'
            | 'canceled'
            | 'missed'
            | 'voicemail';
          other_number: string | null;
          started_at: string;
          answered_at: string | null;
          ended_at: string | null;
          duration_seconds: number | null;
          notice_played_at: string | null;
          recording_status: 'pending' | 'stored' | 'failed' | 'none' | 'expired' | null;
          recording_path: string | null;
          recording_seconds: number | null;
          transcript_status: 'pending' | 'ready' | 'failed' | 'none' | null;
          transcript: unknown;
          summary: string | null;
          note_id: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // Text messages on a charity's line (card #7, step 5). Added by
      // 20261211100000_text_messages.sql; until that migration is applied
      // neither table exists. Written only by the text functions. Twilio's
      // own ids are not granted to anyone signed in, so every read names its
      // columns.
      text_messages: {
        Row: {
          id: string;
          charity_id: string;
          line_id: string | null;
          customer_id: string | null;
          contact_id: string | null;
          rep_id: string | null;
          direction: 'outbound' | 'inbound';
          status:
            | 'starting'
            | 'queued'
            | 'sending'
            | 'sent'
            | 'delivered'
            | 'undelivered'
            | 'failed'
            | 'refused'
            | 'received';
          other_number: string | null;
          body: string;
          segments: number | null;
          media_count: number;
          keyword: 'stop' | 'start' | 'help' | null;
          error_code: number | null;
          refused_for: string | null;
          sent_at: string | null;
          delivered_at: string | null;
          status_at: string;
          filed_at: string | null;
          filed_by: string | null;
          set_aside_at: string | null;
          set_aside_by: string | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      text_numbers: {
        Row: {
          charity_id: string;
          phone_number: string;
          agreed_at: string | null;
          agreed_by: string | null;
          opted_out_at: string | null;
          opted_in_at: string | null;
          updated_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // The phrases of a call as Twilio heard them during it (card #7, live
      // words). Added by 20261212030000_phone_live_words.sql; until that
      // migration is applied the table does not exist. A member of the call's
      // charity reads them; only the phone-webhook function writes or deletes.
      call_live_words: {
        Row: {
          id: number;
          call_id: string;
          charity_id: string;
          seq: number;
          side: string;
          words: string;
          said_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      // A rep's own video call link (card #7, step 4). Added by
      // 20261207180000_meeting_links.sql; until that migration is applied the
      // table does not exist. A person reads and writes their own row only.
      meeting_links: {
        Row: {
          user_id: string;
          url: string;
          updated_at: string;
        };
        Insert: { user_id: string; url: string };
        Update: { url?: string };
        Relationships: [];
      };
      // The secret part of a rep's phone-calendar address, one per person per
      // charity (card #4, question 7). Added by
      // 20261207210000_calendar_feeds.sql; until that migration is applied the
      // table does not exist. A person reads and removes their own rows only;
      // new_calendar_feed makes one.
      calendar_feeds: {
        Row: {
          user_id: string;
          charity_id: string;
          token: string;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      email_templates: {
        Row: {
          id: string;
          charity_id: string;
          kind: 'thank_you' | 'donation_receipt' | 'follow_up' | 'intro' | 'custom';
          name: string;
          subject: string;
          body_md: string;
          is_default: boolean;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['email_templates']['Row']> & {
          charity_id: string;
          kind: 'thank_you' | 'donation_receipt' | 'follow_up' | 'intro' | 'custom';
          name: string;
          subject: string;
          body_md: string;
        };
        Update: Partial<Database['public']['Tables']['email_templates']['Row']>;
        Relationships: [];
      };
      email_log: {
        Row: {
          id: string;
          customer_id: string | null;
          charity_id: string;
          template_id: string | null;
          subject: string;
          body_html: string | null;
          to_email: string;
          resend_id: string | null;
          status: string | null;
          sent_by: string | null;
          sent_at: string;
        };
        Insert: Partial<Database['public']['Tables']['email_log']['Row']> & {
          charity_id: string;
          subject: string;
          to_email: string;
        };
        Update: Partial<Database['public']['Tables']['email_log']['Row']>;
        Relationships: [];
      };
      donations: {
        Row: {
          id: string;
          charity_id: string;
          customer_id: string;
          amount_cents: number;
          currency: string;
          method: 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
          received_date: string;
          reference: string | null;
          notes: string | null;
          receipt_number: string | null;
          receipt_storage_path: string | null;
          receipt_sent_at: string | null;
          stripe_payment_intent_id: string | null;
          edited_at: string | null;
          edited_by: string | null;
          created_by: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['donations']['Row']> & {
          charity_id: string;
          customer_id: string;
          amount_cents: number;
          method: 'check' | 'cash' | 'card' | 'ach' | 'stock' | 'other';
          received_date: string;
        };
        Update: Partial<Database['public']['Tables']['donations']['Row']>;
        Relationships: [];
      };
      customer_visits: {
        Row: {
          id: string;
          customer_id: string;
          charity_id: string;
          user_id: string;
          started_at: string;
          ended_at: string;
          duration_seconds: number;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['customer_visits']['Row']> & {
          customer_id: string;
          charity_id: string;
          user_id: string;
          started_at: string;
          ended_at: string;
          duration_seconds: number;
        };
        Update: Partial<Database['public']['Tables']['customer_visits']['Row']>;
        Relationships: [];
      };
      research_runs: {
        Row: {
          id: string;
          charity_id: string;
          label: string;
          note: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['research_runs']['Row']> & {
          charity_id: string;
          label: string;
        };
        Update: Partial<Database['public']['Tables']['research_runs']['Row']>;
        Relationships: [];
      };
      research_findings: {
        Row: {
          id: string;
          run_id: string | null;
          customer_id: string;
          charity_id: string;
          field: 'website' | 'filing_phone' | 'website_phone' | 'contact' | 'fit';
          proposed_value: Json;
          value_key: string;
          source_kind: 'filing' | 'website' | 'web_search';
          source_url: string | null;
          evidence: string | null;
          confidence: 'high' | 'medium' | 'low' | null;
          fetched_at: string | null;
          model: string | null;
          status: 'pending' | 'accepted' | 'edited' | 'rejected' | 'superseded';
          reviewed_by: string | null;
          reviewed_at: string | null;
          applied_value: Json | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['research_findings']['Row']> & {
          customer_id: string;
          field: Database['public']['Tables']['research_findings']['Row']['field'];
          proposed_value: Json;
          source_kind: Database['public']['Tables']['research_findings']['Row']['source_kind'];
        };
        Update: Partial<Database['public']['Tables']['research_findings']['Row']>;
        Relationships: [];
      };
      call_script_items: {
        Row: {
          id: string;
          charity_id: string;
          body: string;
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['call_script_items']['Row']> & {
          charity_id: string;
          body: string;
        };
        Update: Partial<Database['public']['Tables']['call_script_items']['Row']>;
        Relationships: [];
      };
      call_script_ticks: {
        Row: {
          customer_id: string;
          item_id: string;
          charity_id: string;
          ticked_by: string | null;
          ticked_at: string;
        };
        Insert: Partial<Database['public']['Tables']['call_script_ticks']['Row']> & {
          customer_id: string;
          item_id: string;
        };
        Update: Partial<Database['public']['Tables']['call_script_ticks']['Row']>;
        Relationships: [];
      };
      faq_entries: {
        Row: {
          id: string;
          charity_id: string;
          question: string;
          answer: string;
          // Where the entry comes in the charity's list, lowest first (to-do
          // card #14, step 3). Added by 20261210143000_faq_sort_order.sql;
          // until that migration is applied the key is absent from the rows
          // the API returns, and asking for it by name is refused.
          sort_order?: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['faq_entries']['Row']> & {
          charity_id: string;
          question: string;
          answer: string;
        };
        Update: Partial<Database['public']['Tables']['faq_entries']['Row']>;
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['push_subscriptions']['Row']> & {
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
        };
        Update: Partial<Database['public']['Tables']['push_subscriptions']['Row']>;
        Relationships: [];
      };
      notification_preferences: {
        Row: {
          user_id: string;
          followups_due: boolean;
          update_queue_weekly: boolean;
          new_donation: boolean;
          invited_to_charity: boolean;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['notification_preferences']['Row']> & {
          user_id: string;
        };
        Update: Partial<Database['public']['Tables']['notification_preferences']['Row']>;
        Relationships: [];
      };
      stripe_events: {
        Row: {
          id: string;
          type: string | null;
          received_at: string;
          payload: Json | null;
        };
        Insert: Partial<Database['public']['Tables']['stripe_events']['Row']> & { id: string };
        Update: Partial<Database['public']['Tables']['stripe_events']['Row']>;
        Relationships: [];
      };
      charity_access_requests: {
        Row: {
          id: string;
          user_id: string;
          email: string;
          full_name: string | null;
          avatar_url: string | null;
          provider: string | null;
          note: string | null;
          status: 'pending' | 'approved' | 'rejected';
          requested_at: string;
          decided_at: string | null;
          decided_by: string | null;
          decided_via: 'admin' | 'membership' | null;
          charity_id: string | null;
          role: 'admin' | 'rep' | null;
          decision_note: string | null;
          notified_at: string | null;
          approval_emailed_at: string | null;
        };
        // Written only by the database functions and the access-requests Edge Function.
        Insert: never;
        Update: never;
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: number;
          actor_id: string | null;
          charity_id: string | null;
          entity_type: string;
          entity_id: string;
          action: 'insert' | 'update' | 'delete';
          diff: Json | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['audit_log']['Row']> & {
          entity_type: string;
          entity_id: string;
          action: 'insert' | 'update' | 'delete';
        };
        Update: Partial<Database['public']['Tables']['audit_log']['Row']>;
        Relationships: [];
      };
      app_sessions: {
        Row: {
          id: string;
          user_id: string;
          started_at: string;
          last_seen_at: string;
          ended_at: string | null;
          duration_seconds: number;
          user_agent: string | null;
          created_at: string;
        };
        Insert: Partial<Database['public']['Tables']['app_sessions']['Row']> & {
          user_id: string;
        };
        Update: Partial<Database['public']['Tables']['app_sessions']['Row']>;
        Relationships: [];
      };
      activity_digest_recipients: {
        Row: {
          id: string;
          user_id: string;
          send_daily: boolean;
          send_weekly: boolean;
          scope: 'all' | 'specific';
          charity_ids: string[];
          enabled: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['activity_digest_recipients']['Row']> & {
          user_id: string;
        };
        Update: Partial<Database['public']['Tables']['activity_digest_recipients']['Row']>;
        Relationships: [];
      };
      activity_digest_log: {
        Row: {
          id: string;
          recipient_user_id: string | null;
          to_email: string;
          frequency: 'daily' | 'weekly';
          period_key: string;
          resend_id: string | null;
          status: string | null;
          detail: Json | null;
          sent_at: string;
        };
        Insert: Partial<Database['public']['Tables']['activity_digest_log']['Row']> & {
          to_email: string;
          frequency: 'daily' | 'weekly';
          period_key: string;
        };
        Update: Partial<Database['public']['Tables']['activity_digest_log']['Row']>;
        Relationships: [];
      };
      bmf_orgs: {
        Row: {
          ein: string;
          name: string;
          city: string | null;
          state: string | null;
          zip: string | null;
          subsection: string | null;
          foundation_code: string | null;
          status: string | null;
          ntee: string | null;
          ntee_major: string | null;
          ruling: string | null;
          revenue: number | null;
          assets: number | null;
          income: number | null;
          street: string | null;
          in_care_of: string | null;
          deductibility: string | null;
          tax_period: string | null;
          is_daf_sponsor: boolean;
          // STORED generated columns
          org_type: 'public_charity' | 'private_foundation' | null;
          search_text: string;
        };
        Insert: Partial<Database['public']['Tables']['bmf_orgs']['Row']> & {
          ein: string;
          name: string;
        };
        Update: Partial<Database['public']['Tables']['bmf_orgs']['Row']>;
        Relationships: [];
      };
      daf_orgs: {
        Row: {
          ein: string;
          type: string | null;
          subtype: string | null;
          name: string | null;
          state: string | null;
          ntee_major: string | null;
        };
        Insert: Partial<Database['public']['Tables']['daf_orgs']['Row']> & { ein: string };
        Update: Partial<Database['public']['Tables']['daf_orgs']['Row']>;
        Relationships: [];
      };
      daf_history: {
        Row: {
          ein: string;
          year: number;
          fiscal_year_end: number | null;
          end_of_tax_period: string | null;
          operating_status: string | null;
          vetted_status: string | null;
          accounts: number | null;
          contributions: number | null;
          grants: number | null;
          assets: number | null;
        };
        Insert: Partial<Database['public']['Tables']['daf_history']['Row']> & {
          ein: string;
          year: number;
        };
        Update: Partial<Database['public']['Tables']['daf_history']['Row']>;
        Relationships: [];
      };
    };
    Views: {
      prepared_contacts: {
        Row: {
          charity_id: string; rep_id: string; for_day: string; slot: number; ein: string;
          customer_id: string; contact_id: string | null; finding_id: string | null;
          full_name: string; title: string | null; email: string | null; phone: string | null;
          office: string | null; office_source: string | null;
          focus: 'donor_services' | 'grants' | 'executive' | 'saved';
          source_kind: 'website' | 'filing' | 'saved'; source_url: string | null;
          observed_at: string; confidence: 'high' | 'medium' | 'saved';
          relevance: number; priority: number;
        };
        Relationships: [];
      };
      daf_metrics: {
        Row: {
          ein: string;
          year: number;
          type: string | null;
          subtype: string | null;
          name: string | null;
          state: string | null;
          ntee_major: string | null;
          fiscal_year_end: number | null;
          end_of_tax_period: string | null;
          operating_status: string | null;
          vetted_status: string | null;
          accounts: number | null;
          contributions: number | null;
          grants: number | null;
          eoy_assets: number | null;
          prior_assets: number | null;
          is_latest: boolean;
          payout_pct: number | null;
          payout_approx: boolean | null;
          avg_grant: number | null;
          net_flow: number | null;
          velocity: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      review_agent_contact: {
        Args: { finding: string; team: string; sponsor: string; decision: string; patch: Json };
        Returns: string;
      };
      research_status: {
        Args: { team: string };
        Returns: {
          ready: number; target: number; daily: number; measured_at: string; queued: number;
          working: number; checked: number; review: number; retry: number;
          suggestions: { id: string; name: string; person: string; title: string }[];
        } | null;
      };
      accept_prepared_contact: {
        Args: { p_charity: string; p_day: string; p_customer: string; p_finding: string;
          p_email: string; p_name: string; p_title: string };
        Returns: string;
      };
      save_outreach_follow_up: {
        Args: {
          p_rep: string; p_charity: string; p_sponsor: string; p_person: string | null;
          p_finish: string | null; p_day: string | null; p_time: string | null; p_reason: string | null;
        };
        Returns: 'existing' | 'changed' | 'created' | 'completed';
      };
      // Whether the caller may leave a charity: null for yes, or
      // 'not-a-member' or 'only-admin'. Missing until the migration
      // 20261208200000_leave_charity.sql has run.
      can_leave_charity: {
        Args: { c_id: string };
        Returns: string | null;
      };
      // Turns the caller's own membership off.
      leave_charity: {
        Args: { c_id: string };
        Returns: undefined;
      };
      // Makes the caller's phone-calendar address for a charity, or replaces
      // its secret. Returns the secret.
      new_calendar_feed: {
        Args: { c_id: string };
        Returns: string;
      };
      // Turns a phone line's recording notice on or off (card #7). For an
      // admin of the line's charity. Returns the new setting.
      set_recording_notice: {
        Args: { p_line_id: string; p_on: boolean };
        Returns: boolean;
      };
      // phone_calls_in migration (card #7, step 2). A member files a call
      // that came in and matched no one sponsor, or says it was no sponsor.
      file_call: {
        Args: { p_call_id: string; p_customer_id: string; p_contact_id: string | null };
        Returns: string;
      };
      set_call_aside: {
        Args: { p_call_id: string; p_aside: boolean };
        Returns: boolean;
      };
      // text_messages migration (card #7, step 5). A super admin turns
      // texts on or off for a line; a member files a text that came in from
      // a number no one sponsor has, or says it was no sponsor.
      set_line_texts: {
        Args: { p_line_id: string; p_on: boolean };
        Returns: boolean;
      };
      // phone_line_admin migration (card #7). A super admin adds, moves or
      // retires a charity's phone line, turns its other two switches, and
      // lists every line. Each refuses anyone else as "forbidden".
      add_phone_line: {
        Args: { p_charity_id: string; p_phone_number: string; p_account_sid: string; p_number_sid?: string | null };
        Returns: string;
      };
      move_phone_line: {
        Args: { p_line_id: string; p_to_charity_id: string };
        Returns: string;
      };
      retire_phone_line: {
        Args: { p_line_id: string };
        Returns: boolean;
      };
      set_line_talk: {
        Args: { p_line_id: string; p_on: boolean };
        Returns: boolean;
      };
      set_line_inbound: {
        Args: { p_line_id: string; p_on: boolean };
        Returns: boolean;
      };
      // phone_live_words migration (card #7). A super admin turns live words
      // on or off for a line.
      set_line_live: {
        Args: { p_line_id: string; p_on: boolean };
        Returns: boolean;
      };
      list_phone_lines: {
        Args: Record<string, never>;
        Returns: {
          id: string;
          charity_id: string;
          charity_name: string;
          charity_is_sandbox: boolean;
          phone_number: string;
          active: boolean;
          talk_enabled: boolean | null;
          inbound_enabled: boolean | null;
          texts_enabled: boolean | null;
          notice_enabled: boolean | null;
          account_tail: string;
          has_number_id: boolean;
          created_at: string;
          added_by_name: string | null;
          retired_at: string | null;
          retired_by_name: string | null;
          moved_from: string | null;
          moved_to_charity_name: string | null;
        }[];
      };
      // The text_terms migration: a super admin sets the name a line's
      // public texting pages show, and those pages read it signed out.
      set_line_texts_brand: {
        Args: { p_line_id: string; p_name: string };
        Returns: string | null;
      };
      text_terms: {
        Args: { p_line_id: string };
        Returns: { brand_name: string; phone_number: string }[];
      };
      file_text: {
        Args: { p_text_id: string; p_customer_id: string; p_contact_id: string | null };
        Returns: string;
      };
      set_text_aside: {
        Args: { p_text_id: string; p_aside: boolean };
        Returns: boolean;
      };
      close_approach: {
        Args: { p_id: string; p_outcome: 'declined' | 'withdrawn'; p_note?: string | null };
        Returns: Database['public']['Tables']['approaches']['Row'];
      };
      hand_over_approach: {
        Args: { p_id: string; p_to: string };
        Returns: Database['public']['Tables']['approaches']['Row'];
      };
      // The one window between charities: see the migration's header.
      approach_signals: {
        Args: { p_charity: string; p_eins?: string[] | null };
        Returns: Array<{
          ein: string;
          mine_charity_id: string | null;
          mine_charity_name: string | null;
          others_open: boolean;
          // Who: [{ charity, rep }]. Missing until the approaches_warn_and_names
          // migration is applied.
          others?: unknown;
        }>;
      };
      search_bmf: {
        Args: {
          _states?: string[] | null;
          _ntee_majors?: string[] | null;
          _ntee_prefixes?: string[] | null;
          _subsections?: string[] | null;
          _statuses?: string[] | null;
          _foundations?: string[] | null;
          _min_revenue?: number | null;
          _org_type?: string | null;
          _daf_only?: boolean | null;
          _q?: string | null;
          _sort_key?: string | null;
          _sort_dir?: string | null;
          _limit?: number | null;
          _after_sortval?: string | null;
          _after_ein?: string | null;
        };
        Returns: Array<{ total: number; stats: Json; rows: Json }>;
      };
      list_charity_members: {
        Args: { c_id: string };
        Returns: Array<{
          user_id: string;
          email: string | null;
          full_name: string | null;
          role: 'admin' | 'rep';
          invited_at: string | null;
          accepted_at: string | null;
          deactivated_at: string | null;
          must_change_password: boolean;
          suspended_at: string | null;
        }>;
      };
      create_invite_code: {
        Args: { c_id: string; p_role: 'admin' | 'rep'; p_email?: string | null };
        Returns: Database['public']['Tables']['invitations']['Row'];
      };
      rotate_join_code: {
        Args: { c_id: string; p_role?: 'admin' | 'rep'; p_max_uses?: number; p_days?: number };
        Returns: Database['public']['Tables']['join_codes']['Row'];
      };
      charity_access_state: {
        Args: Record<string, never>;
        Returns: Json;
      };
      request_charity_access: {
        Args: { p_note?: string | null };
        Returns: Json;
      };
      decide_charity_access: {
        Args: {
          p_request: string;
          p_decision: 'approve' | 'reject';
          p_charity?: string | null;
          p_role?: 'admin' | 'rep';
          p_note?: string | null;
        };
        Returns: Database['public']['Tables']['charity_access_requests']['Row'];
      };
      super_admin_user_overview: {
        Args: { since?: string };
        Returns: Array<{
          user_id: string;
          email: string | null;
          full_name: string | null;
          app_seconds: number;
          visit_seconds: number;
          active_days: number;
          note_count: number;
          call_count: number;
        }>;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
