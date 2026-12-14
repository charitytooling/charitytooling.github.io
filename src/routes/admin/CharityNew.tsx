import { AdminBack } from './AdminBack';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { edgeFunctions } from '@/lib/edgeFunctions';
import { refusalWords, tidyDomain } from '@/lib/sponsorMail';
import { usePhoneTables } from '@/state/phone';
import { refusalWord, useMailDomainTable } from '@/state/sponsorMail';
import type { MailDomainNotAdded } from './MailDomainsCard';
import { PhoneSetupSteps, TWILIO_PROFILES_URL } from './PhoneLineCard';

const TIMEZONES = [
  'America/Chicago',
  'America/New_York',
  'America/Denver',
  'America/Los_Angeles',
  'America/Phoenix',
  'America/Anchorage',
  'Pacific/Honolulu',
];

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  ein: z.string().optional(),
  address_line1: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postal_code: z.string().optional(),
  country: z.string().default('US'),
  default_tz: z.string(),
  resend_from_email: z.string().email().optional().or(z.literal('')),
  resend_from_name: z.string().optional(),
  receipt_signatory_name: z.string().optional(),
  receipt_disclaimer: z.string().optional(),
});
// `mail_domain` is not a column of the charity: it goes on the charity's list
// of mail domains once the charity exists.
type FormValues = z.infer<typeof schema> & { mail_domain?: string };

export function CharityNew() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const hasPhone = usePhoneTables();
  // Hidden until the table that keeps a charity's mail domains exists.
  const hasMailDomains = useMailDomainTable();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    // A box with a rule of its own (the mail domain) says what is wrong on
    // leaving it, and stops saying it as soon as it is put right.
    mode: 'onTouched',
    defaultValues: {
      country: 'US',
      default_tz: 'America/Chicago',
      receipt_disclaimer: 'No goods or services were provided in exchange for this contribution.',
    },
  });

  const create = useMutation({
    mutationFn: async ({ values, domain }: { values: FormValues; domain: string | null }) => {
      const parsed = schema.parse(values);
      const payload = {
        ...parsed,
        // An empty box is saved as nothing, not as "" (card #17's tenth fault).
        resend_from_email: parsed.resend_from_email?.trim() || null,
        resend_from_name: parsed.resend_from_name?.trim() || null,
      };
      const { data, error } = await supabase
        .from('charities')
        .insert(payload)
        .select('id')
        .single();
      if (error) throw error;
      // The charity is made. Its mail domain goes on the way the charity's
      // Mail domains card puts one on: through the sponsor-mail function,
      // which lets a super admin alone do it. If that is refused the charity
      // stays, and its page says the domain did not go on.
      let notAdded: MailDomainNotAdded | null = null;
      if (domain) {
        try {
          const r = await edgeFunctions.sponsorMailDomainAdd({ charity_id: data.id, domain });
          if (!r?.ready) notAdded = { domain, said: refusalWords('not-ready') };
        } catch (err) {
          notAdded = { domain, said: refusalWords(await refusalWord(err)) };
        }
      }
      return { id: data.id, notAdded };
    },
    onSuccess: async (made) => {
      await qc.invalidateQueries({ queryKey: ['charities'] });
      qc.invalidateQueries({ queryKey: ['charity_routing'] });
      navigate(`/admin/charities/${made.id}`, made.notAdded ? { state: { mailDomainNotAdded: made.notAdded } } : undefined);
    },
  });

  async function onSubmit(values: FormValues) {
    // The box's own rule has already stopped a domain that is not one, before
    // anything is made.
    const typed = hasMailDomains ? (values.mail_domain ?? '').trim() : '';
    await create.mutateAsync({ values, domain: typed ? tidyDomain(typed) : null });
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-4">
      <header>
        <AdminBack platform />
        <h1 className="text-xl font-semibold">New charity</h1>
      </header>
      <form onSubmit={handleSubmit(onSubmit)} className="card space-y-4">
        <Field label="Name" error={errors.name?.message}>
          <input className="field" {...register('name')} autoFocus />
        </Field>
        <Field label="EIN (tax ID)">
          <input className="field" {...register('ein')} placeholder="12-3456789" />
        </Field>
        <Field label="Address">
          <input className="field" {...register('address_line1')} placeholder="123 Main St" />
        </Field>
        <div className="grid grid-cols-3 gap-3">
          <Field label="City"><input className="field" {...register('city')} /></Field>
          <Field label="State"><input className="field" {...register('state')} /></Field>
          <Field label="ZIP"><input className="field" {...register('postal_code')} /></Field>
        </div>
        <Field label="Default time zone">
          <select className="field" {...register('default_tz')}>
            {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
          </select>
        </Field>
        <Field label="Sending email address" error={errors.resend_from_email?.message}>
          <input className="field" type="email" {...register('resend_from_email')} placeholder="receipts@yourcharity.org" />
        </Field>
        <Field label="Sending name">
          <input className="field" {...register('resend_from_name')} placeholder="Your Charity Name" />
        </Field>
        <Field label="Signatory (on receipts)">
          <input className="field" {...register('receipt_signatory_name')} />
        </Field>
        <Field label="Receipt disclaimer">
          <textarea className="field" rows={3} {...register('receipt_disclaimer')} />
        </Field>
        {hasMailDomains && (
          <Field
            label="Mail domain (optional)"
            error={errors.mail_domain?.message}
            hint="What comes after the @ in its reps’ Google addresses. A rep who signs in with Google on this domain can see their own Google Mail with a sponsor, once the domain’s Google Workspace has let the app read mail. More can be added, or this one taken off, on the charity’s page."
          >
            <input
              className="field"
              {...register('mail_domain', { validate: (v) => !v?.trim() || !!tidyDomain(v) || refusalWords('bad-domain') })}
              aria-invalid={errors.mail_domain ? true : undefined}
              placeholder="example.org"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </Field>
        )}
        {create.error && (
          <p className="text-red-600 text-sm">{(create.error as Error).message}</p>
        )}
        <button type="submit" className="btn-primary w-full" disabled={isSubmitting}>
          {isSubmitting ? 'Creating...' : 'Create charity'}
        </button>
      </form>
      {/* Card #7: a new charity needs its own number and profile at Twilio. */}
      {hasPhone && (
        <section className="card space-y-3 border-amber-600/40">
          <div>
            <h2 className="font-semibold">Remember the charity's phone line</h2>
            <p className="text-xs text-ink-500 dark:text-ink-400">
              Creating a charity here does not give it a number. For its reps to call from the app, each new
              charity also needs these steps done at Twilio. The charity's page keeps this list until its line
              is on.
            </p>
          </div>
          <PhoneSetupSteps />
          <a href={TWILIO_PROFILES_URL} target="_blank" rel="noreferrer" className="text-sm text-accent hover:underline">
            Open Twilio's compliance profiles
          </a>
        </section>
      )}
    </div>
  );
}

function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      {/* The box sits inside its label, so a click on the words lands in it. */}
      <label className="block">
        <span className="label">{label}</span>
        {children}
      </label>
      {hint && <p className="text-xs text-ink-500 dark:text-ink-400 mt-1">{hint}</p>}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
