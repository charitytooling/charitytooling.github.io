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
import { SettingsGroup, SettingsLink, SettingsTask } from '@/components/SettingsMenu';
import { RecordingNoticeSection } from '../settings/RecordingNoticeSection';
import type { Database } from '@/lib/database.types';
import { askConfirm } from '@/components/ConfirmDialog';

type CharityRow = Database['public']['Tables']['charities']['Row'];

// These task links always describe the charity in the URL. A person can
// manage another team without changing the charity used for outreach.
const tasks = [
  { id: 'team', label: 'Team & invitations', hint: 'Members, roles and join code' },
  { id: 'facts', label: 'Charity details & facts', hint: 'Name, EIN, address and time zone' },
  { id: 'sender', label: 'Sending name & address', hint: 'The From line on sponsor emails' },
  { id: 'templates', label: 'Email templates & materials' },
  { id: 'notice', label: 'Call recording notice' },
  { id: 'receipts', label: 'Receipts & donations', hint: 'Logo, receipt replies and donation instructions' },
] as const;
const platformTasks = [
  { id: 'routing', label: 'Phone line & mail domains' },
  { id: 'verification', label: 'Charity verification' },
] as const;

export function CharityDetail() {
  const { id } = useParams<{ id: string }>();
  // Remount every form, including the domain retry, when changing teams.
  return <CharitySettings key={id} charityId={id!} />;
}

function CharitySettings({ charityId }: { charityId: string }) {
  const isSuper = useIsSuperAdmin();
  const { data: memberships } = useMyMemberships();
  const canAdmin = isSuper || memberships?.some((m) => m.charity_id === charityId && m.role === 'admin');
  const location = useLocation();
  const navigate = useNavigate();
  const base = `/admin/charities/${charityId}`;
  const [notAdded] = useState(() => (location.state as { mailDomainNotAdded?: MailDomainNotAdded } | null)?.mailDomainNotAdded ?? null);
  // A failed domain addition opens the retry form immediately. Clear the
  // state so refreshing the page doesn't resubmit or repeat the failure.
  useEffect(() => {
    if (location.state?.mailDomainNotAdded) navigate(base + '?section=routing', { replace: true, state: null });
  }, [location.state, base, navigate]);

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

  const requested = new URLSearchParams(location.search).get('section');
  const section = requested === 'people' ? 'team' : requested;
  const task = !canAdmin ? undefined : (tasks.find(t => t.id === section) ??
    (isSuper ? platformTasks.find(t => t.id === section) : undefined));
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (!charity.data || canAdmin === undefined) return;
    const before = previous.current;
    const current = task ? task.id : null;
    previous.current = current;
    if (before && !current) {
      const row = document.querySelector<HTMLAnchorElement>(`[data-charity-menu] a[href$="?section=${before}"]`);
      if (row) {
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'center' });
        return;
      }
    }
    if (current !== before) {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, [task, canAdmin, charity.data]);

  const settings = <Link to="/settings" className="inline-flex min-h-11 items-center font-medium text-sm text-accent dark:text-blue-300">
    <span aria-hidden="true" className="mr-1">‹</span> Settings
  </Link>;
  if (charity.isLoading) {
    return <div role="status" className="mx-auto max-w-3xl px-4 py-6 text-ink-400 dark:text-ink-500">Loading…</div>;
  }
  if (charity.error || !charity.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-6">
        {settings}
        <p role="alert" className="text-red-600">{(charity.error as Error)?.message ?? 'Charity not found.'}</p>
      </div>
    );
  }
  const name = charity.data.name;
  const links = (items: readonly { id: string; label: string; hint?: string }[]) => items.map(item => (
    <SettingsLink key={item.id} label={item.label} hint={item.hint}
      to={base + '?section=' + item.id} state={{ charityMenu: charityId }} />
  ));
  const fromMenu = location.state?.charityMenu === charityId;
  return (
    <div className="mx-auto max-w-2xl px-4 pb-6 pt-2 space-y-5 [overflow-wrap:anywhere]">
      <header className="space-y-2">
        {task ? (
          <Link to={base} replace className="inline-flex min-h-11 items-center text-sm font-medium text-accent dark:text-blue-300"
            onClick={event => {
              if (fromMenu && !event.defaultPrevented && event.button === 0 &&
                  !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) {
                event.preventDefault();
                navigate(-1);
              }
            }}>
            <span aria-hidden="true" className="mr-1">‹</span> {name}
          </Link>
        ) : settings}
        <h1 ref={heading} tabIndex={-1} className="text-2xl font-semibold">{task ? task.label : name}</h1>
        {canAdmin && (
          <p className="rounded-xl bg-blue-50 px-3 py-2 text-sm font-medium text-blue-800 dark:bg-blue-950 dark:text-blue-200">
            {task ? `Everyone at ${name}` : 'Changes here affect everyone at this charity.'}
          </p>
        )}
      </header>

      {!canAdmin ? (
        <>
          <p className="card text-sm">View only. An admin of {name} can change these settings.</p>
          <CharityFactsCard charity={charity.data} canEdit={false} />
          <VerificationCard charity={charity.data} isSuper={false} />
          <MembersSection charityId={charityId} canAdmin={false} isSuper={false} />
        </>
      ) : (
        <>
          {!task && (
            <nav data-charity-menu aria-label="Charity settings" className="space-y-5">
              <SettingsGroup title="Charity settings">{links(tasks)}</SettingsGroup>
              {isSuper && <SettingsGroup title="Platform access">{links(platformTasks)}</SettingsGroup>}
            </nav>
          )}
          <SettingsTask active={task?.id === 'team'}>
            <JumpRow action={
              <JumpAction onClick={() => {
                const form = jumpTo('invite-member');
                if (window.matchMedia('(pointer: fine)').matches) {
                  form?.querySelector('input')?.focus({ preventScroll: true });
                }
              }}>+ Invite a member</JumpAction>
            } jumps={[{ id: 'charity-join-code', label: 'Join code' }]} />
            <MembersSection charityId={charityId} canAdmin isSuper={isSuper} />
            <InvitationsSection charityId={charityId} />
            <JoinCodeCard charityId={charityId} />
            <BulkAcceptCard charityId={charityId} />
            <OpenApproachesCard charityId={charityId} />
          </SettingsTask>
          <SettingsTask active={task?.id === 'facts'}>
            <SettingsCard charity={charity.data} section="facts" />
            <CharityFactsCard charity={charity.data} canEdit />
            {!isSuper && <VerificationCard charity={charity.data} isSuper={false} />}
          </SettingsTask>
          <SettingsTask active={task?.id === 'sender'}>
            <SettingsCard charity={charity.data} section="sender" />
          </SettingsTask>
          <SettingsTask active={task?.id === 'templates'}>
            <JumpRow jumps={[{ id: 'charity-templates', label: 'Email templates' }, { id: 'charity-materials', label: 'Materials' }]} />
            <StarterSetCard charityId={charityId} />
            <TemplatesSection charityId={charityId} />
            <MaterialsSection charityId={charityId} />
          </SettingsTask>
          <SettingsTask active={task?.id === 'notice'}>
            <RecordingNoticeSection charityId={charityId} charityName={name} />
          </SettingsTask>
          <SettingsTask active={task?.id === 'receipts'}>
            <SettingsCard charity={charity.data} section="receipts" />
            <DonationInstructionsCard charity={charity.data} />
          </SettingsTask>
          {isSuper && (
            <>
              <SettingsTask active={task?.id === 'routing'}>
                <PhoneLineCard charityId={charityId} charityName={name} isSandbox={charity.data.is_sandbox === true} />
                <MailDomainsCard charityId={charityId} notAdded={notAdded} />
              </SettingsTask>
              <SettingsTask active={task?.id === 'verification'}>
                <VerificationCard charity={charity.data} isSuper />
              </SettingsTask>
            </>
          )}
        </>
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
    <div data-update-dirty="true" className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-ink-900/40 px-3" onClick={onCancel}>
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
  name: z.string().min(2, 'Enter at least two characters for the charity name.'),
  ein: z.string().nullable().optional(),
  address_line1: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  postal_code: z.string().nullable().optional(),
  default_tz: z.string().min(1, 'Enter a time zone.'),
  resend_from_email: z.string().email('Enter a valid sending address.').nullable().optional().or(z.literal('')),
  resend_from_name: z.string().nullable().optional(),
  receipt_signatory_name: z.string().nullable().optional(),
  receipt_disclaimer: z.string().nullable().optional(),
  // These four arrive with the charity_contact_and_receipt_lines migration
  // (card #17).
  phone: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  receipt_tax_exempt_line: z.string().nullable().optional(),
  receipt_reply_to_email: z.string().nullable().optional(),
});

const receiptExtras = ['phone', 'website', 'receipt_tax_exempt_line', 'receipt_reply_to_email'] as const;
const saveLabels = { facts: 'Save details', sender: 'Save sender', receipts: 'Save receipts' };
const fields = {
  facts: ['name', 'ein', 'default_tz', 'address_line1', 'city', 'state', 'postal_code'],
  sender: ['resend_from_name', 'resend_from_email'],
  receipts: ['receipt_signatory_name', 'receipt_disclaimer', ...receiptExtras],
} as const;

type SettingsSection = keyof typeof fields;
type SettingsField = (typeof fields)[SettingsSection][number];

function SettingsCard({ charity, section }: { charity: CharityRow; section: SettingsSection }) {
  const qc = useQueryClient();
  const values = () => Object.fromEntries(fields[section].map(key => [key, charity[key] ?? '']));
  const { register, handleSubmit, reset, formState: { isDirty, dirtyFields } } =
    useForm<Record<string, string>>({ defaultValues: values() });

  // A change on another screen refetches this charity. Refresh untouched
  // values, but preserve edits in a section the user has left open.
  useEffect(() => {
    reset(values(), { keepDirtyValues: true, keepDirty: true });
  }, [charity, section, reset]);

  const update = useMutation({
    mutationFn: async (input: Record<string, string>) => {
      // Only write fields changed on this screen. In particular, saving a
      // name must never restore an older sender or receipt reply address.
      const patch: Record<string, string | null> = {};
      for (const key of fields[section]) {
        if (!dirtyFields[key]) continue;
        const value = input[key].trim();
        patch[key] = value || (key === 'name' || key === 'default_tz' ? '' : null);
      }
      const replyTo = patch.receipt_reply_to_email;
      if (replyTo && !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(replyTo)) {
        throw new Error('Enter a valid reply address for receipts.');
      }
      const parsed = settingsSchema.partial().safeParse(patch);
      if (!parsed.success) throw new Error(parsed.error.issues[0].message);
      const { error } = await supabase.from('charities').update(parsed.data).eq('id', charity.id);
      if (error) throw error;
      return patch;
    },
    onSuccess: (patch, input) => {
      reset({ ...input, ...Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, value ?? ''])) });
      qc.invalidateQueries({ queryKey: ['charity', charity.id] });
      if (section === 'facts') qc.invalidateQueries({ queryKey: ['charities'] });
      if (section !== 'sender') qc.invalidateQueries({ queryKey: ['charities_facts'] });
    },
  });

  const input = (key: SettingsField, label: string, type = 'text') => {
    const id = 'charity-' + key;
    return (
      <div>
        <label className="label" htmlFor={id}>{label}</label>
        {type === 'textarea' ? (
          <textarea id={id} className="field" rows={3} {...register(key)} />
        ) : (
          <input id={id} className="field" type={type} required={key === 'name' || key === 'default_tz'} {...register(key)} />
        )}
      </div>
    );
  };
  return (
    <form data-update-dirty={isDirty} className="card space-y-4" onSubmit={handleSubmit(v => update.mutate(v))}>
      <fieldset disabled={update.isPending} className="min-w-0 space-y-4">
        {section === 'facts' && (
          <>
            <legend className="font-semibold">Charity details</legend>
            {input('name', 'Name')}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {input('ein', 'EIN')}
              {input('default_tz', 'Time zone')}
            </div>
            {input('address_line1', 'Address')}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {input('city', 'City')}
              {input('state', 'State')}
              {input('postal_code', 'ZIP')}
            </div>
          </>
        )}
        {section === 'sender' && (
          <>
            <legend className="font-semibold">What sponsors see</legend>
            <p className="text-sm text-ink-600 dark:text-ink-300">
              Your team uses this sender for sponsor emails and receipts. Changing it leaves personal inboxes and sign-ins alone.
            </p>
            {input('resend_from_name', 'From name')}
            {input('resend_from_email', 'From address', 'email')}
          </>
        )}
        {section === 'receipts' && (
          <>
            <legend className="font-semibold">Donation receipts</legend>
            {'receipt_tax_exempt_line' in charity && (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {input('phone', 'Phone printed on receipts', 'tel')}
                  {input('website', 'Website printed on receipts')}
                </div>
                <div>
                  {input('receipt_reply_to_email', 'Reply-to for receipts', 'email')}
                  <p className="mt-1 text-xs text-ink-500 dark:text-ink-400">
                    Leave blank to send donor replies to the charity’s sending address.
                  </p>
                </div>
                {input('receipt_tax_exempt_line', 'Tax-exempt line', 'textarea')}
              </>
            )}
            {input('receipt_signatory_name', 'Receipt signatory')}
            {input('receipt_disclaimer', 'Receipt disclaimer', 'textarea')}
          </>
        )}
      </fieldset>
      {update.error && <p role="alert" className="text-red-600 text-sm">{update.error.message}</p>}
      <button type="submit" className="btn-primary w-full" disabled={!isDirty || update.isPending}>
        {update.isPending ? 'Saving…' : saveLabels[section]}
      </button>
      {isDirty ? <p className="text-sm text-amber-700 dark:text-amber-400">Unsaved changes</p>
        : update.isSuccess && <p role="status" className="text-sm">Saved for {charity.name}.</p>}
      {section === 'receipts' && 'receipt_logo_path' in charity && (
        <ReceiptLogoBox charityId={charity.id} path={charity.receipt_logo_path ?? null} />
      )}
    </form>
  );
}
