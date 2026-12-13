import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { supabase } from '@/lib/supabase';
import { useIsSuperAdmin, useMyMemberships } from '@/state/profile';
import {
  useTemplates,
  useUpsertTemplate,
  useDeleteTemplate,
  type TemplateRow,
  type TemplateKind,
} from '@/state/templates';
import { InsertFact } from '@/components/InsertFact';
import { fillFields, listWords } from '@/lib/fields';
import { useCharityFactsColumns } from '@/state/fields';
import { CharityFactsCard } from './CharityFactsCard';
import { VerificationCard } from './VerificationCard';
import { PhoneLineCard } from './PhoneLineCard';
import { MailDomainsCard, type MailDomainNotAdded } from './MailDomainsCard';
import { StarterSetCard } from './StarterSetCard';
import { BulkAcceptCard } from './BulkAcceptCard';
import { DonationInstructionsCard } from './DonationInstructionsCard';
import { MaterialsSection } from './MaterialsSection';
import { ReceiptLogoBox } from './ReceiptLogoBox';
import { InvitationsSection, JoinCodeCard, MembersSection } from './MembersPanel';
import { OpenApproachesCard } from './OpenApproachesCard';
import { JumpAction, JumpRow, jumpTo } from './JumpRow';
import { PageGroup } from '@/components/PageGroup';
import type { Database } from '@/lib/database.types';
import { askConfirm } from '@/components/ConfirmDialog';

type CharityRow = Database['public']['Tables']['charities']['Row'];

export function CharityDetail() {
  const { id } = useParams<{ id: string }>();
  const charityId = id!;
  const isSuper = useIsSuperAdmin();
  const { data: memberships } = useMyMemberships();
  const myRole = memberships?.find((m) => m.charity_id === charityId)?.role;
  const canAdmin = isSuper || myRole === 'admin';
  // From the new-charity form, when the mail domain typed there did not go
  // on. Read once and then dropped from the browser's history, so a reload
  // does not say it again.
  const location = useLocation();
  const navigate = useNavigate();
  const [notAdded] = useState(() => (location.state as { mailDomainNotAdded?: MailDomainNotAdded } | null)?.mailDomainNotAdded ?? null);
  useEffect(() => {
    if (notAdded) navigate(location.pathname + location.search, { replace: true, state: null });
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const charity = useQuery({
    queryKey: ['charity', charityId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('charities')
        .select('*')
        .eq('id', charityId)
        .single();
      if (error) throw error;
      return data;
    },
  });

  if (charity.isLoading) {
    return <div className="mx-auto max-w-3xl px-4 py-6 text-ink-400 dark:text-ink-500">Loading...</div>;
  }
  if (charity.error || !charity.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 text-red-600">
        {(charity.error as Error)?.message ?? 'Charity not found.'}
      </div>
    );
  }

  return (
    // Keyed by the charity: going from one charity's page straight to
    // another's keeps this route mounted, and every form below keeps what it
    // held (the first charity's payee, address and bank details among them)
    // unless it starts again. A refetch of the same charity keeps the key, so
    // nothing typed is lost to one.
    <div key={charityId} className="mx-auto max-w-3xl px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold truncate">{charity.data.name}</h1>
        <Link to="/admin" className="text-ink-500 dark:text-ink-400 text-sm">Back</Link>
      </div>

      {/* The invite form is in the Members card, several screens down. The
          button goes to it; on a computer the email box takes the cursor too
          (on a phone that would bring the keyboard up over the form). */}
      {canAdmin && (
        <JumpRow
          action={
            <JumpAction
              onClick={() => {
                const form = jumpTo('invite-member');
                if (window.matchMedia('(pointer: fine)').matches) {
                  form?.querySelector('input')?.focus({ preventScroll: true });
                }
              }}
            >
              + Invite a member
            </JumpAction>
          }
          jumps={[
            ...(isSuper ? [{ id: 'charity-reached', label: 'Number and mail' }] : []),
            { id: 'charity-members', label: 'Members' },
            { id: 'charity-join-code', label: 'Join code' },
            { id: 'charity-templates', label: 'Email templates' },
          ]}
        />
      )}

      {/* The page in four parts, in the order a charity is set up: what it
          is, how it is reached, who works for it, and what it sends. A part
          is drawn only for someone who has something in it. */}
      <PageGroup title="The charity">
        {canAdmin ? (
          <SettingsCard charity={charity.data} />
        ) : (
          <div className="card">
            <p className="text-ink-500 dark:text-ink-400 text-sm">View-only. Admins can edit settings, members, and templates.</p>
          </div>
        )}
        <CharityFactsCard charity={charity.data as CharityRow} canEdit={canAdmin} />
        {/* Card #16. Hidden until its table exists; a member who is not a super
            admin sees it only once a check is on record. */}
        <VerificationCard charity={charity.data as CharityRow} isSuper={isSuper} />
      </PageGroup>

      {/* For a super admin: the number and the mail domains. They are what
          send a call, a text or a rep's own mail to this charity and no
          other, so they sit together. Each card is hidden until its tables
          exist. */}
      {isSuper && (
        <PageGroup
          id="charity-reached"
          title="How this charity is reached"
          about="Its number for calls and texts, and the mail domains its reps’ own Google Mail is read on. These send a call, a text or a mail to this charity."
        >
          {/* Card #7: the charity's number, or what is left to do at Twilio
              before it has one, and where its line is added, moved or retired. */}
          <PhoneLineCard
            charityId={charityId}
            charityName={charity.data.name}
            isSandbox={charity.data.is_sandbox === true}
          />
          <MailDomainsCard charityId={charityId} notAdded={notAdded} />
        </PageGroup>
      )}

      <PageGroup title="People">
        <MembersSection charityId={charityId} canAdmin={canAdmin} isSuper={isSuper} />
        {canAdmin && <InvitationsSection charityId={charityId} />}
        {canAdmin && <JoinCodeCard charityId={charityId} />}
        {canAdmin && <BulkAcceptCard charityId={charityId} />}
        {canAdmin && <OpenApproachesCard charityId={charityId} />}
      </PageGroup>

      {canAdmin && (
        <PageGroup title="What is sent">
          <StarterSetCard charityId={charityId} />
          <TemplatesSection charityId={charityId} />
          <MaterialsSection charityId={charityId} />
          <DonationInstructionsCard charity={charity.data as CharityRow} />
        </PageGroup>
      )}
    </div>
  );
}

const TEMPLATE_KINDS: { value: TemplateKind; label: string }[] = [
  { value: 'thank_you', label: 'Thank you' },
  { value: 'donation_receipt', label: 'Donation receipt' },
  { value: 'follow_up', label: 'Follow up' },
  { value: 'intro', label: 'Intro' },
  { value: 'custom', label: 'Custom' },
];

function TemplatesSection({ charityId }: { charityId: string }) {
  const templates = useTemplates(charityId);
  const upsert = useUpsertTemplate();
  const del = useDeleteTemplate();
  const [editing, setEditing] = useState<Partial<TemplateRow> | null>(null);
  // The standard set is offered only once the fact columns exist.
  const hasFacts = useCharityFactsColumns();

  return (
    <section id="charity-templates" className="card space-y-3 scroll-under-tall-top-bar">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Email templates</h2>
        <button
          type="button"
          className="text-accent text-sm"
          onClick={() =>
            setEditing({
              charity_id: charityId,
              kind: 'thank_you',
              name: '',
              subject: '',
              body_md: '',
              is_default: false,
            })
          }
        >
          + New
        </button>
      </div>
      {templates.isLoading ? (
        <div className="text-ink-400 dark:text-ink-500 text-sm">Loading...</div>
      ) : (templates.data ?? []).length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">
          No templates yet.
          {hasFacts && ' "Add the standard FAQ, script and email", above, adds the first one.'}
        </p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800">
          {(templates.data ?? []).map((t) => (
            <li key={t.id} className="py-2 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-medium truncate">{t.name}</div>
                <div className="text-xs text-ink-500 dark:text-ink-400">
                  {t.kind.replace('_', ' ')}{t.is_default && ' - default'}
                </div>
              </div>
              <div className="flex gap-2 shrink-0">
                <button className="text-sm text-ink-600 dark:text-ink-300" onClick={() => setEditing(t)}>Edit</button>
                <button
                  className="text-sm text-red-600"
                  onClick={async () => {
                    if (await askConfirm('Delete this template?', { confirmLabel: 'Delete', danger: true })) del.mutate(t.id);
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <TemplateEditor
          template={editing}
          onCancel={() => setEditing(null)}
          onSave={async (next) => {
            await upsert.mutateAsync({ ...next, charity_id: charityId });
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

function TemplateEditor({
  template,
  onCancel,
  onSave,
}: {
  template: Partial<TemplateRow>;
  onCancel: () => void;
  onSave: (t: Partial<TemplateRow> & { name: string; subject: string; body_md: string; kind: TemplateKind; charity_id: string }) => Promise<void>;
}) {
  const [t, setT] = useState<Partial<TemplateRow>>(template);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  // Field names in the subject or body that are not fields, most often a
  // misspelling. Said before the save, not found out in front of a sponsor.
  const notFields = fillFields(`${t.subject ?? ''}\n${t.body_md ?? ''}`, {}, 'email').unknown;

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-ink-900/40 px-3" onClick={onCancel}>
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-ink-900 p-4 shadow-xl safe-bottom"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-semibold mb-3">{template.id ? 'Edit template' : 'New template'}</h3>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label">Name</label>
              <input
                className="field"
                value={t.name ?? ''}
                onChange={(e) => setT((p) => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Kind</label>
              <select
                className="field"
                value={t.kind ?? 'thank_you'}
                onChange={(e) => setT((p) => ({ ...p, kind: e.target.value as TemplateKind }))}
              >
                {TEMPLATE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Subject</label>
            <input
              className="field"
              value={t.subject ?? ''}
              onChange={(e) => setT((p) => ({ ...p, subject: e.target.value }))}
              placeholder="Thank you, {{customer.first_name}}!"
            />
          </div>
          <div>
            <label className="label">Body (Markdown)</label>
            <textarea
              ref={bodyRef}
              className="field font-mono text-base sm:text-xs"
              rows={10}
              value={t.body_md ?? ''}
              onChange={(e) => setT((p) => ({ ...p, body_md: e.target.value }))}
            />
          </div>
          <InsertFact
            targetRef={bodyRef}
            value={t.body_md ?? ''}
            onChange={(next) => setT((p) => ({ ...p, body_md: next }))}
            scope="email"
          />
          <p className="text-xs text-ink-500 dark:text-ink-400">
            A fact is filled in when the email is written, for this charity and the person it goes to. If one is
            empty then, the email shows the gap and will not send until it is filled.
          </p>
          {notFields.length > 0 && (
            <p className="text-xs text-amber-700 dark:text-amber-400">
              {listWords(notFields.map((k) => `{{${k}}}`))}{' '}
              {notFields.length === 1 ? 'is not a field' : 'are not fields'}. Check the spelling, or use the buttons
              above.
            </p>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={t.is_default ?? false}
              onChange={(e) => setT((p) => ({ ...p, is_default: e.target.checked }))}
            />
            Use as the default template for this kind
          </label>
        </div>
        <div className="flex gap-2 mt-4">
          <button type="button" className="btn-ghost flex-1" onClick={onCancel}>Cancel</button>
          <button
            type="button"
            className="btn-primary flex-1"
            disabled={!t.name || !t.subject || !t.body_md || !t.kind}
            onClick={() =>
              onSave({
                id: t.id,
                name: t.name!,
                subject: t.subject!,
                body_md: t.body_md!,
                kind: t.kind!,
                is_default: t.is_default ?? false,
                charity_id: template.charity_id!,
              })
            }
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

const settingsSchema = z.object({
  name: z.string().min(2),
  ein: z.string().nullable().optional(),
  address_line1: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  postal_code: z.string().nullable().optional(),
  default_tz: z.string(),
  resend_from_email: z.string().email().nullable().optional().or(z.literal('')),
  resend_from_name: z.string().nullable().optional(),
  receipt_signatory_name: z.string().nullable().optional(),
  receipt_disclaimer: z.string().nullable().optional(),
  // These four arrive with the charity_contact_and_receipt_lines migration
  // (card #17); see `hasReceiptBoxes` below.
  phone: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  receipt_tax_exempt_line: z.string().nullable().optional(),
  receipt_reply_to_email: z.string().nullable().optional(),
});

const RECEIPT_BOXES = ['phone', 'website', 'receipt_tax_exempt_line', 'receipt_reply_to_email'] as const;

function SettingsCard({ charity }: { charity: Record<string, unknown> }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const { register, handleSubmit, reset, formState: { isSubmitting, isDirty } } = useForm({
    defaultValues: charity as Record<string, string>,
  });

  // The boxes for the charity's phone, website, tax-exempt line and reply-to
  // show once their columns are in the database. Before that the row has no
  // such keys, the boxes are not drawn, and a save does not name them.
  const hasReceiptBoxes = 'receipt_tax_exempt_line' in charity;
  // The logo's box shows once its column is there (the receipt_logo
  // migration). It keeps its own file and saves by itself; the form's Save
  // never names the column.
  const hasLogoBox = 'receipt_logo_path' in charity;

  const update = useMutation({
    mutationFn: async (values: Record<string, string>) => {
      const parsed = settingsSchema.partial().parse(values);
      const boxes: Record<string, string | null> = {};
      if (hasReceiptBoxes) {
        // An emptied box is saved as nothing, not as an empty line.
        for (const key of RECEIPT_BOXES) boxes[key] = parsed[key]?.trim() || null;
        const replyTo = boxes.receipt_reply_to_email;
        if (replyTo && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(replyTo)) {
          throw new Error('Reply-to for receipts is not an email address.');
        }
      }
      // An emptied sender box is saved as nothing, not as "": an empty name
      // was sent as the From name and refused (card #17's tenth fault).
      const sender = {
        resend_from_email: parsed.resend_from_email?.trim() || null,
        resend_from_name: parsed.resend_from_name?.trim() || null,
      };
      const { error } = await supabase
        .from('charities')
        .update({ ...parsed, ...boxes, ...sender })
        .eq('id', charity.id as string);
      if (error) throw error;
    },
    onSuccess: (_data, values) => {
      qc.invalidateQueries({ queryKey: ['charity', charity.id] });
      // What was saved is where the form starts from now, so "unsaved" goes
      // and Save waits for the next change.
      reset(values);
    },
  });

  const headerId = `settings-header-${charity.id as string}`;
  const panelId = `settings-panel-${charity.id as string}`;

  return (
    <form
      className="card space-y-4"
      onSubmit={handleSubmit((v) => update.mutateAsync(v))}
    >
      <button
        type="button"
        id={headerId}
        aria-controls={panelId}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="-m-2 flex w-[calc(100%+1rem)] items-center justify-between gap-2 rounded-lg p-2 text-left hover:bg-ink-50 dark:hover:bg-ink-900 focus:outline-none focus:ring-2 focus:ring-accent/40"
      >
        <h2 className="font-semibold truncate">
          Settings - <span className="text-ink-600 dark:text-ink-300 font-normal">{charity.name as string}</span>
          {isDirty && <span className="ml-2 text-xs text-amber-600">unsaved</span>}
        </h2>
        <svg
          className={`h-4 w-4 shrink-0 text-ink-500 dark:text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {open && (
        <div id={panelId} role="region" aria-labelledby={headerId} className="space-y-4">
          <div>
            <label className="label">Name</label>
            <input className="field" {...register('name')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">EIN</label>
              <input className="field" {...register('ein')} />
            </div>
            <div>
              <label className="label">Time zone</label>
              <input className="field" {...register('default_tz')} />
            </div>
          </div>
          <div>
            <label className="label">Address</label>
            <input className="field" {...register('address_line1')} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="label">City</label>
              <input className="field" {...register('city')} />
            </div>
            <div>
              <label className="label">State</label>
              <input className="field" {...register('state')} />
            </div>
            <div>
              <label className="label">ZIP</label>
              <input className="field" {...register('postal_code')} />
            </div>
          </div>
          {hasReceiptBoxes && (
            <div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor={`${panelId}-phone`}>Phone</label>
                  <input className="field" id={`${panelId}-phone`} type="tel" {...register('phone')} />
                </div>
                <div>
                  <label className="label" htmlFor={`${panelId}-website`}>Website</label>
                  <input className="field" id={`${panelId}-website`} {...register('website')} />
                </div>
              </div>
              <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                Printed under the address on a receipt, as typed. Empty: not printed.
              </p>
            </div>
          )}
          <div>
            <label className="label">Resend from email</label>
            <input className="field" type="email" {...register('resend_from_email')} />
          </div>
          <div>
            <label className="label">Resend from name</label>
            <input className="field" {...register('resend_from_name')} />
          </div>
          {hasReceiptBoxes && (
            <div>
              <label className="label" htmlFor={`${panelId}-reply-to`}>Reply-to for receipts</label>
              <input
                className="field"
                id={`${panelId}-reply-to`}
                type="email"
                {...register('receipt_reply_to_email')}
              />
              <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                A donor&apos;s reply to a receipt email goes to this address. Empty: it goes to the sender&apos;s address.
              </p>
            </div>
          )}
          <div>
            <label className="label">Receipt signatory</label>
            <input className="field" {...register('receipt_signatory_name')} />
          </div>
          <div>
            <label className="label">Receipt disclaimer</label>
            <textarea className="field" rows={3} {...register('receipt_disclaimer')} />
          </div>
          {hasReceiptBoxes && (
            <div>
              <label className="label" htmlFor={`${panelId}-tax-exempt`}>Tax-exempt line</label>
              <textarea
                className="field"
                id={`${panelId}-tax-exempt`}
                rows={2}
                placeholder="For example: Your Charity is a 501(c)(3) tax-exempt organization."
                {...register('receipt_tax_exempt_line')}
              />
              <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                Your own sentence about the charity&apos;s tax-exempt status, printed on a receipt under the disclaimer.
                Empty: the receipt prints no such line.
              </p>
            </div>
          )}
          {update.error && <p className="text-red-600 text-sm">{(update.error as Error).message}</p>}
          <button type="submit" className="btn-primary w-full" disabled={!isDirty || isSubmitting}>
            {isSubmitting ? 'Saving...' : 'Save'}
          </button>
          {hasLogoBox && (
            <ReceiptLogoBox
              charityId={charity.id as string}
              path={typeof charity.receipt_logo_path === 'string' && charity.receipt_logo_path ? charity.receipt_logo_path : null}
            />
          )}
        </div>
      )}
    </form>
  );
}
