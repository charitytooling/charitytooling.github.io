import { useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import { WhenPicker } from '@/components/FollowUpParts';
import { factsMissing, fillFields, repFieldValues } from '@/lib/fields';
import { shortDate, toYmd, whenYmd } from '@/lib/relationships';
import { useCharityDate } from '@/state/followUpDay';
import { latestCheck, verificationStatus } from '@/lib/verification';
import { useActiveCharity } from '@/state/activeCharity';
import { useCallScriptItems } from '@/state/callScript';
import { useMyCharities, type CharitySummary } from '@/state/charities';
import { useCharityRow } from '@/state/fields';
import { useMyRepPhone, usePhoneLine, usePhoneTables } from '@/state/phone';
import { useMyMemberships, useProfile } from '@/state/profile';
import { useMyMail } from '@/state/sponsorMail';
import { useTemplates } from '@/state/templates';
import { useCharityVerifications } from '@/state/verifications';
import { jumpTo } from '../admin/JumpRow';

// Keep ordinary Settings visits light. Back from Admin reopens the checklist
// and reads the same queries the editors invalidate when they save.
export function GettingStarted() {
  const [params, setParams] = useSearchParams();
  const open = params.get('setup') === '1';
  function toggle() {
    const next = new URLSearchParams(params);
    if (open) next.delete('setup');
    else next.set('setup', '1');
    setParams(next, { replace: true });
  }
  return (
    <section className="card [overflow-wrap:anywhere]">
      <h2>
        <button type="button" className="flex min-h-[44px] w-full items-center justify-between gap-2 text-left font-semibold"
          aria-controls="settings-setup" aria-expanded={open} onClick={toggle}>
          Getting started
          <span className="text-sm font-medium underline">{open ? 'Hide' : 'Show checklist'}</span>
        </button>
      </h2>
      <div id="settings-setup" hidden={!open} className="space-y-3 text-sm">
        {open && <SetupAccess />}
      </div>
    </section>
  );
}

function SetupAccess() {
  const { user } = useAuth();
  const { activeCharityId } = useActiveCharity();
  const charities = useMyCharities();
  const profile = useProfile();
  const memberships = useMyMemberships();
  if (charities.isLoading || profile.isLoading || memberships.isLoading) {
    return <p role="status">Checking your role…</p>;
  }
  if (!user || charities.isError || profile.isError || memberships.isError || profile.data?.id !== user.id) {
    return <p role="alert">Couldn’t check your access. Reopen Settings to try again.</p>;
  }

  // A remembered id or admin rights elsewhere are insufficient.
  const charity = charities.data?.find(c => c.id === activeCharityId);
  const role = profile.data.is_super_admin ? 'super_admin'
    : memberships.data?.find(m => m.charity_id === activeCharityId)?.role;
  if (!charity || !role) return <p>Choose a charity you belong to for setup.</p>;
  return (
    <Checklist
      key={user.id + ':' + charity.id}
      charity={charity}
      userId={user.id}
      name={profile.data.full_name}
      role={role}
    />
  );
}

function Jump({ id, children }: { id: string; children: ReactNode }) {
  function go() {
    const target = jumpTo(id) ?? jumpTo('settings-account');
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
  }
  return <button type="button" className="min-h-[44px] font-medium underline" onClick={go}>{children}</button>;
}

// Practice uses the same shortcuts and charity clock as NextStep, but never
// loads sponsors or mounts a form that could save a reminder or invite someone.
function Practice({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" className="min-h-[44px] text-left font-medium underline"
        aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}<span aria-hidden="true">{open ? ' −' : ' +'}</span>
      </button>
      {open && <div role="group" aria-label={label} className="space-y-2">{children}</div>}
    </div>
  );
}

function PracticeFollowUp({ zone }: { zone: string }) {
  const today = useCharityDate(zone);
  const [date, setDate] = useState('');
  if (!today) return <p role="status">Check the charity’s time zone before practicing dates.</p>;
  const requested = whenYmd('threeDays', today);
  return (
    <>
      <p>Alex asks for a call in three days. Pick a date using the charity’s time zone ({zone}).</p>
      <WhenPicker choices={['tomorrow', 'threeDays', 'week']} todayYmd={today} value={date} onChange={setDate} />
      <p role="status">{date && (date === requested
        ? `Call Alex · ${shortDate(date, today)}. A real follow-up would appear in Calendar after you save it. No reminder was created.`
        : `Alex asked for ${shortDate(requested, today)}. Try a different date.`)}</p>
    </>
  );
}

function PracticeRole() {
  const [role, setRole] = useState<'Rep' | 'Admin'>();
  return (
    <>
      <p>Sam only needs to contact sponsors and take notes. Try a role. No invitation will go out.</p>
      <div className="flex flex-wrap gap-2">
        {(['Rep', 'Admin'] as const).map(choice => (
          <button key={choice} type="button" className={choice === role ? 'btn-primary' : 'btn-ghost'}
            aria-pressed={role === choice} onClick={() => setRole(choice)}>{choice}</button>
        ))}
      </div>
      <p role="status">{role && (role === 'Rep'
        ? 'Rep gives Sam the access needed for outreach. Review Members before inviting anyone.'
        : 'Admin also lets Sam manage members, templates and charity settings. Try Rep for outreach alone.')}</p>
    </>
  );
}

const mailStatus = {
  yes: 'Reading available for this charity.',
  no: 'Access unconfirmed. If this persists, ask an admin about Workspace.',
  off: 'Reading is off by choice. You can leave it off.',
  'sign-in': 'Sign in with Google to read sponsor mail.',
  connect: 'Connect or verify your work mailbox with Google.',
};

function Checklist({ charity, userId, name, role }: {
  charity: CharitySummary;
  userId: string;
  name: string | null;
  role: CharitySummary['role'];
}) {
  const { id } = charity;
  const admin = role === 'admin' || role === 'super_admin';
  const row = useCharityRow(id);
  const checks = useCharityVerifications(id);
  const script = useCallScriptItems(id);
  const templates = useTemplates(id);
  const mail = useMyMail(userId, id);

  const saved = row.isSuccess && row.data?.id === id ? row.data : null;
  const charityName = saved?.name ?? charity.name;
  const missing = saved && 'fact_what_we_do' in saved ? factsMissing(saved) : null;
  const sandbox = charity.is_sandbox || saved?.is_sandbox === true;
  const verification = sandbox || checks.isSuccess
    ? verificationStatus(latestCheck(checks.data?.filter(c => c.charity_id === id) ?? []), sandbox, toYmd(new Date()))
    : null;
  const hasScript = script.data?.some(s => s.charity_id === id && s.body.trim());
  const hasTemplate = templates.data?.some(t => t.charity_id === id && t.subject.trim() && t.body_md.trim());
  const suggestStandardSet = admin && missing !== null &&
    ((script.isSuccess && !hasScript) || (templates.isSuccess && !hasTemplate));
  const greeting = fillFields('Hello {{contact.first_name}}, I’m {{rep.name}} with {{charity.name}}. May I tell you about our work?', {
    'contact.first_name': 'Alex', 'charity.name': charityName, ...repFieldValues({ full_name: name }),
  }, 'email');

  return (
    <>
      <p className="font-semibold">{charityName} · {role === 'super_admin' ? 'Super admin' : admin ? 'Admin' : 'Rep'}</p>
      <div className="rounded-xl bg-ink-50 p-3 dark:bg-ink-800">
        <h3 className="font-medium">Practice with a fictional sponsor</h3>
        <p className="my-1">“{greeting.text}”</p>
        <p className="text-xs">Check your name and charity before outreach. Nothing is saved or sent.</p>
        <Practice label="Try a follow-up">
          <PracticeFollowUp zone={charity.default_tz} />
        </Practice>
      </div>
      <h3 className="font-semibold">Your outreach</h3>
      <ul className="divide-y divide-ink-100 dark:divide-ink-800" aria-live="polite">
        <li>
          <Jump id="settings-account">Your name</Jump> · {name?.trim() ? 'Name ready.' : 'Missing. Add it in Account.'}
        </li>
        <PhoneCheck charityId={id} userId={userId} />
        <li className={mail.state === 'no' ? 'py-2' : ''}>
          {mail.state === 'no' ? <strong>Sponsor Gmail</strong> : <Jump id="settings-mailboxes">Google mailboxes</Jump>}
          {' · '}{mailStatus[mail.state]}
        </li>
      </ul>
      <h3 className="font-semibold">{admin ? 'Before inviting your team' : 'Ask an admin about missing items'}</h3>
      <ul className="list-disc space-y-2 pl-5" aria-live="polite">
        <li><strong>Charity facts</strong> · {row.isLoading ? 'Checking…' : !missing ? 'Unavailable.'
          : missing.length ? `Missing ${missing.length}. Start with ${missing[0]}.` : 'Facts filled in.'}</li>
        <li><strong>Verification</strong> · {verification?.label ?? (checks.isLoading ? 'Checking…' : 'Unavailable.')}
          {verification && !sandbox && verification.kind !== 'verified' && ' Only a super admin can record the check.'}</li>
        <li><strong>Outreach</strong> · {script.isLoading ? 'Checking script…' : !script.isSuccess ? 'Script unavailable.'
          : hasScript ? 'Script saved.' : 'Missing call script.'}{' '}
          {templates.isLoading ? 'Checking templates…' : !templates.isSuccess ? 'Templates unavailable.'
            : hasTemplate ? 'Template saved.' : 'Missing email template.'}
          {suggestStandardSet && ' Review the standard set under What is sent.'}</li>
        <li><strong>Receipt branding</strong> · {row.isLoading ? 'Checking…' : !saved ? 'Unavailable.' : <>
          {saved.receipt_signatory_name?.trim() ? 'Signer saved.' : 'No signer saved.'}{' '}
          {saved.receipt_logo_path?.trim() ? 'Logo saved.' : 'receipt_logo_path' in saved ? 'Logo optional.' : 'Logo status unavailable.'}
        </>} Delivery needs a separate provider check.</li>
      </ul>
      {admin ? <>
        <p>Review Members before inviting anyone. Choose Rep for outreach or Admin to manage the charity.</p>
        <Practice label="Compare roles with a sample teammate"><PracticeRole /></Practice>
        <Link className="btn-ghost w-full" to={`/admin/charities/${id}`}>Review charity and members</Link>
      </> : <>
        <p>Your admin manages roles and invitations. You can review your follow-ups now.</p>
        <Link className="btn-ghost w-full" to="/today">Open Today</Link>
      </>}
    </>
  );
}

function PhoneCheck({ charityId, userId }: { charityId: string; userId: string }) {
  const available = usePhoneTables();
  const line = usePhoneLine(charityId, available);
  const phone = useMyRepPhone(userId, available);
  const active = available && line.isSuccess && line.data?.charity_id === charityId && line.data.active;

  function status() {
    if (line.isLoading) return 'Checking…';
    if (!available || !line.isSuccess) return 'Line status unavailable.';
    if (!line.data) return 'No active line. Call opens your dialer. A super admin sets up the line with Twilio.';
    if (phone.isLoading) return 'Checking…';
    if (!active || !phone.isSuccess || (phone.data && phone.data.user_id !== userId)) return 'Phone status unavailable.';
    return phone.data?.verified_at ? 'Phone verified for the charity line.' : 'Verify your phone to use the charity line.';
  }

  return (
    <li className={active ? '' : 'py-2'}>
      {active ? <Jump id="settings-reach">Your phone</Jump> : <strong>Calls</strong>}
      {' · '}{status()}
    </li>
  );
}
