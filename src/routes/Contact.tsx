import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate, useNavigationType, useParams, useSearchParams } from 'react-router-dom';
import {
  displayName,
  hasAnyInfo,
  primaryContact,
  sortedContacts,
  useCustomer,
  useDeleteCustomer,
  useRestoreCustomer,
  type CustomerContactRow,
  type CustomerRow,
} from '@/state/customers';
import { useCreateNote, useFollowUps, useNotes, type FollowUpRow, type NoteRow } from '@/state/notes';
import {
  useDeleteContact,
  useSetPrimaryContact,
} from '@/state/contacts';
import { useIsCharityAdmin, useIsSuperAdmin, useProfile } from '@/state/profile';
import { useAuth } from '@/auth/AuthProvider';
import { useContactQueue } from '@/state/queue';
import { rememberCharity, useActiveCharity } from '@/state/activeCharity';
import { useSetStickyCustomer, useStickyCustomer } from '@/state/stickyCustomer';
import { commitmentDate, type DayItem } from '@/lib/today';
import { advanceToday, nextToday, resumeToday, sponsorPath, type Visit } from '@/lib/todayResume';
import { useCharityDate } from '@/state/followUpDay';
import { useToday } from '@/state/today';
import { VisitStopwatch } from '@/components/VisitStopwatch';
import { byDayThenTime, timeLabel } from '@/lib/followUpTime';
import { useRelationshipColumns, useTeammates } from '@/state/relationships';
import { useApproachSignals, useApproachesTable, useCustomerApproaches } from '@/state/approaches';
import { useMyCharities } from '@/state/charities';
import { approachView, openApproach, holderGone, holderLabel, normEin, type ApproachView } from '@/lib/approaches';
import { ApproachHistory, ApproachStrip } from './contact/ApproachStrip';
import { useActiveCall, useAppCalling, useCustomerCalls } from '@/state/phone';
import { prettyNumber, usNumber, thisDevice } from '@/lib/phone';
import { MailIcon, MessageIcon, MicIcon, NoteIcon, PhoneIcon, REACH_BUTTON, ReachLabel } from '@/routes/contact/ReachOut';
import { Composer } from '@/routes/contact/Composer';
import { TextComposer } from '@/routes/contact/TextComposer';
import { useCustomerTexts, useLineTexts } from '@/state/texts';
import { MicTestModal } from '@/components/MicTest';
import { CallButton } from '@/components/CallButton';
import { TalkButton } from '@/components/TalkButton';
import { useTalkHere } from '@/state/talk';
import { NextStep } from './contact/NextStep';
import type { Outreach } from './contact/outreach';
import { NoteForm } from './contact/NoteForm';
import { LastReached, SponsorTimeline } from './contact/timeline/Timeline';
import { FIT_LABEL, NOT_JUDGED_LABEL } from '@/lib/fit';
import { formatCents, useDonations } from '@/state/donations';
import { agoWords, inWords, composeFromAddress, mayFollowOn, type FollowOn } from '@/lib/timeline';
import { mailboxVisit, matchesMailboxSponsor } from '@/lib/mailboxVisit';
import { MyMail } from './contact/MyMail';
import { FollowUpList } from './contact/FollowUpList';
import { EmailComposer } from './contact/EmailComposer';
import { DonationModal } from './contact/DonationModal';
import { DonationsSection } from './contact/DonationsSection';
import { ContactNav } from './contact/ContactNav';
import { CompanyOverview } from './contact/CompanyOverview';
import { CallScriptModal } from './contact/CallScriptModal';
import { FaqModal } from './contact/FaqModal';
import { ArchiveWithNoteModal } from './contact/ArchiveWithNoteModal';
import { useFootFirst } from '@/lib/footFirst';
import { useAtFoot, useStartAtFoot, useStartAtTop } from '@/lib/scrollToTop';
import {
  dueLabel,
  lastSpoke,
  nextFollowUpFor,
  ownerLabel,
  personName,
  shortDate,
  teammateLabel,
  toYmd,
  type Teammate,
} from '@/lib/relationships';
import { askConfirm } from '@/components/ConfirmDialog';

export function ContactPage() {
  const { id } = useParams<{ id?: string }>();
  const entry = useLocation().state?.today;
  // Next on Today replaces the sponsor entry. Start each such sponsor on
  // its own requested side, with fresh editors even on a cache hit.
  return <SponsorPage key={entry ? id : undefined} id={id} entry={entry} />;
}

function SponsorPage({ id, entry }: { id?: string; entry: unknown }) {
  const page = useRef<HTMLDivElement>(null);
  const customer = useCustomer(id);
  const notes = useNotes(id);
  const followUps = useFollowUps(id);
  const giving = useDonations(id);
  const createNote = useCreateNote();
  const isSuper = useIsSuperAdmin();
  const { user } = useAuth();
  // Pulled before any early return so the hook order stays stable while
  // customer.data is undefined. useIsCharityAdmin tolerates a null
  // charityId (returns false for non-supers) so this is safe to call
  // before customer.data resolves.
  const isCharityAdmin = useIsCharityAdmin(customer.data?.charity_id ?? null);
  const navigate = useNavigate();
  const setSticky = useSetStickyCustomer();
  const [sentTo, setSentTo] = useState<Outreach | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  // Who the composer starts on when it was opened from a Calendar row
  // (/contact/<id>?compose=<person id>); null means the primary person.
  const [composeTo, setComposeTo] = useState<string | null>(null);
  // Remember which address a stale Calendar or Activity link asked for.
  const [missingRecipient, setMissingRecipient] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  // Carriage 5 of card #23, for the devices that have asked for it.
  const footFirst = useFootFirst(searchParams.get('foot'));
  const historyEvent = searchParams.get('event');
  const footRef = useRef<HTMLDivElement>(null);
  // Counts the times the page is sent to its foot again while the same
  // sponsor is open, and kept there a few seconds while lines arrive: the
  // switch coming back to Conversation, and a note saved with the page at
  // its foot. (The composer changing height is useAtFoot's, below.)
  const [footAgain, setFootAgain] = useState(0);
  // A note saved: if the page was at its foot, its new line arrives there.
  // A rep who has gone up to read keeps their place.
  const keepFoot = () => {
    if (atFoot()) setFootAgain((n) => n + 1);
  };
  // Counts the notes saved with nothing more to ask: the composer then folds.
  const [noteDone, setNoteDone] = useState(0);
  const [donationOpen, setDonationOpen] = useState(false);
  const [newFollowUpOpen, setNewFollowUpOpen] = useState(false);
  // Which sponsor's Details side is showing on a narrow screen. Kept by id, so
  // the next sponsor opens on its conversation.
  // Today links directly to the side with follow-ups and donations.
  const [detailsFor, setDetailsFor] = useState<string | null>(() =>
    searchParams.get('details') === '1' ? id ?? null : null,
  );
  // Who a new follow-up starts on: a person's id, or null for nobody yet.
  const [newFollowUpWith, setNewFollowUpWith] = useState<string | null>(null);
  // Card #4: a follow-up's person and owner, once the database can hold them.
  const withPeople = useRelationshipColumns();
  const teammates = useTeammates(customer.data?.charity_id ?? null);
  // Card #6: who is approaching this sponsor, once the database can say.
  const hasApproaches = useApproachesTable();
  const approaches = useCustomerApproaches(id, hasApproaches);
  const signals = useApproachSignals(customer.data?.charity_id ?? null, hasApproaches);
  const { data: myCharities, isError: charityError } = useMyCharities();
  // Card #7: calls through the charity's own line, once the database can
  // hold them, the charity has a line and this rep has proved a phone.
  const calling = useAppCalling(customer.data?.charity_id ?? null, user?.id ?? null);
  const talkHere = useTalkHere(customer.data?.charity_id ?? null);
  const calls = useCustomerCalls(id, calling.hasTables);
  // Card #7, step 5: texts from the charity's line, where the line's switch
  // is on. A sponsor's texts show in History wherever there are any.
  const textsOn = useLineTexts(calling.line?.id);
  const texts = useCustomerTexts(id, calling.hasTables, textsOn);
  const [textOpen, setTextOpen] = useState(false);
  // Who the text window is for when it was opened from a line in History;
  // null means the primary person, as the Text button.
  const [textTo, setTextTo] = useState<string | null>(null);
  const [scriptOpen, setScriptOpen] = useState(false);
  const [faqOpen, setFaqOpen] = useState(false);
  const [micTestOpen, setMicTestOpen] = useState(false);
  const [archiveNoteOpen, setArchiveNoteOpen] = useState(false);
  // Pulled at the top level so it stays in the same hook-call order across
  // renders (customer.data and the early returns below depend on it). The
  // hook tolerates a null charityId by short-circuiting to an empty queue.
  const queue = useContactQueue(customer.data?.charity_id ?? null);

  // The hook signature requires an id, but the buttons that call its
  // mutations only render once we have customer.data. Empty-string sentinel
  // keeps the hook order stable while id is undefined.
  const restore = useRestoreCustomer(id ?? '');
  const hardDelete = useDeleteCustomer(id ?? '');

  const loadedId = customer.data?.id ?? null;
  const { activeCharityId } = useActiveCharity();
  const mailbox = mailboxVisit(useLocation().state, useNavigationType(), user?.id, activeCharityId);
  const activeSponsor = !charityError && customer.data?.charity_id === activeCharityId &&
    !!myCharities?.some((c) => c.id === activeCharityId);
  const fromMailboxes = mailbox?.customerId === id && matchesMailboxSponsor(mailbox, customer.data);
  const revealMail = activeSponsor && fromMailboxes;
  useEffect(() => {
    if (revealMail && id) setDetailsFor(id);
  }, [revealMail, id]);
  useEffect(() => {
    if (loadedId) setSticky(loadedId);
  }, [loadedId, setSticky]);

  // The page goes to the top whenever the sponsor changes (a row in the
  // Ledger, Next, archive-then-jump, a link), so the person lands on the
  // heading of the new card and not partway down the last page: once when the
  // address names the sponsor, and again when the sponsor has loaded and the
  // page has its full height. useStartAtTop says why it also holds it there.
  useStartAtTop(id ?? null);
  useStartAtTop(footFirst ? null : loadedId);
  // Or at its foot, where the conversation's newest line is.
  // And again each time `footAgain` counts: on a phone, Details and then
  // Conversation left the page at its top; and a composer that opens, folds
  // or saves a note with the page at its foot would leave it off its foot.
  useStartAtFoot(footFirst && loadedId && ((!historyEvent && !fromMailboxes) || footAgain > 0) ? `${loadedId}:${footAgain}` : null, footRef);
  // And kept there as the composer changes height or an iPhone's keyboard
  // goes, where the page was at its foot.
  const atFoot = useAtFoot(footRef, footFirst ? loadedId : null);
  // The composer sticks to the foot of the screen, and `position: sticky`
  // holds to the nearest box that scrolls. The shell's <main> is written as
  // one (Layout.tsx), though it is the page that scrolls, so inside it nothing
  // ever sticks. While this page is open with its composer at the foot, <main> is told
  // it does not scroll; it is put back when the page is left.
  useEffect(() => {
    if (!footFirst) return;
    const main = document.querySelector<HTMLElement>('main[data-shell="main"]');
    if (!main) return;
    const was = main.style.overflowY;
    main.style.overflowY = 'visible';
    return () => {
      main.style.overflowY = was;
    };
  }, [footFirst]);

  // Email on a Calendar row lands here with ?compose=<person id>. Open the
  // composer on that person once, then drop the parameter so a reload or the
  // back button does not open it again.
  // The Activity page's "Write again" lands here the same way; "primary"
  // stands for the sponsor's primary person.
  //
  // A window belongs to the sponsor it was opened for. This page stays up
  // while the sponsor in the address changes (Next, a link), so whatever was
  // open or asked for is put away first: an email window asked for on a
  // sponsor with no address used to wait, unseen, and open on the next one.
  useEffect(() => {
    setComposerOpen(false);
    setComposeTo(null);
    setTextOpen(false);
    setTextTo(null);
    setMissingRecipient(null);
  }, [id]);
  const composeParam = searchParams.get('compose');
  const loaded = customer.data ?? null;
  useEffect(() => {
    if (!loaded || loaded.id !== id || !composeParam) return;
    const asked = composeFromAddress(composeParam, {
      primaryEmail: primaryContact(loaded)?.email,
      contacts: sortedContacts(loaded),
      archived: loaded.archived_at != null,
    });
    if (asked.open) {
      setMissingRecipient(null);
      setComposeTo(asked.to);
      setComposerOpen(true);
    } else {
      setComposerOpen(false);
      setMissingRecipient(asked.noAddress ? composeParam : null);
    }
    const next = new URLSearchParams(searchParams);
    next.delete('compose');
    setSearchParams(next, { replace: true });
  }, [loaded, id, composeParam, searchParams, setSearchParams]);

  // A sponsor belongs to one charity. Opened by a link while the top bar is on
  // another of the rep's charities, this page used to show the sponsor under
  // the wrong name: the owner's first test call (2026-12-10) went out, rightly,
  // as the sponsor's own charity, while the top bar named a different one.
  // So make the top bar follow the sponsor: remember their charity and start
  // the app again on it, as picking it in the top bar does. Not while a call
  // is going, which a fresh start would cut; the page says so instead.
  useEffect(() => {
    setSentTo(null);
  }, [id, activeCharityId, user?.id]);
  useEffect(() => {
    if (composerOpen || textOpen) setSentTo(null);
  }, [composerOpen, textOpen]);
  const activeCall = useActiveCall();
  const theirCharityId = customer.data?.charity_id ?? null;
  const zone = entry && !charityError ? myCharities?.find(c => c.id === activeCharityId)?.default_tz : null;
  const day = useCharityDate(zone);
  const visit = id && user && activeCharityId && zone && day && (!theirCharityId || theirCharityId === activeCharityId)
    ? resumeToday({ rep: user.id, charity: activeCharityId, zone, day }, entry, id) : null;
  const elsewhere =
    !!theirCharityId &&
    !!activeCharityId &&
    theirCharityId !== activeCharityId &&
    !!myCharities?.some((x) => x.id === theirCharityId);
  const callGoing = !!activeCall && !activeCall.over;
  useEffect(() => {
    if (!elsewhere || callGoing || !theirCharityId || mailbox?.customerId === id) return;
    if (rememberCharity(theirCharityId)) window.location.reload();
  }, [elsewhere, callGoing, theirCharityId, mailbox?.customerId, id]);

  // If the customer in the URL no longer exists (e.g. sticky points at a
  // deleted row), drop the sticky so the next landing falls back to the queue
  // head instead of looping on a dead id.
  useEffect(() => {
    if (customer.error) setSticky(null);
  }, [customer.error, setSticky]);

  if (!id) {
    return <ContactLanding />;
  }

  if (customer.isLoading) {
    return <div className="mx-auto max-w-3xl px-4 py-6 text-ink-400 dark:text-ink-500">Loading...</div>;
  }
  if (customer.error || !customer.data) {
    // The database's own words stay off the page. A sponsor in a charity the
    // reader is not a member of looks, from here, like one that is not there:
    // no row comes back (PGRST116). An address that is not an id at all is
    // refused as one (22P02). Anything else is a load that failed, and can be
    // tried again.
    const code = (customer.error as { code?: string } | null)?.code;
    const notThere = !customer.error || code === 'PGRST116' || code === '22P02';
    return (
      <div className="mx-auto max-w-3xl px-4 py-6 space-y-3">
        <p className="text-sm text-ink-700 dark:text-ink-200">
          {notThere
            ? 'There is no sponsor here that you can open. It may belong to a charity you are not a member of, or it may have been deleted.'
            : 'This sponsor did not load. Check your connection, then try again.'}
        </p>
        <div className="flex flex-wrap gap-2">
          {visit && <button type="button" className="btn-ghost" onClick={() => navigate(-1)}>Back to Today</button>}
          {!notThere && (
            <button type="button" className="btn-ghost" onClick={() => customer.refetch()}>
              Try again
            </button>
          )}
          <Link to="/ledger" className="btn-ghost">
            Go to the Ledger
          </Link>
        </div>
      </div>
    );
  }

  const c = customer.data;
  const name = displayName(c);
  const isArchived = c.archived_at != null;
  const primary = primaryContact(c);
  const primaryEmail = primary?.email ?? null;
  const primaryPhone = primary?.phone ?? null;
  // The number Call rings: the primary person's own line when there is one,
  // else the sponsor's front door, as the Calendar row and phone-call do.
  const callPhone = primaryPhone?.trim() || c.website_phone?.trim() || c.filing_phone?.trim() || null;
  // Talk here is a second button beside Call, where it can work (card #7).
  const talkOffered = talkHere && !!usNumber(callPhone);
  // Text is a button of its own where the line may text (card #7, step 5).
  // It texts the number Call would ring.
  const textOffered = textsOn && !!calling.line;
  const textNumber = usNumber(callPhone);
  // Hide fully-empty placeholder contacts (no name, email, phone, or note) so
  // the People card doesn't surface '(1)' / '(unnamed)' for nothing. The DB
  // rows are untouched -- this is display-only, so primaryContact() and the
  // donation-flow contact picker still see the full set.
  const allContacts = sortedContacts(c).filter(hasAnyInfo);
  const hasRecipient = (recipient: string | null) =>
    composeFromAddress(recipient ?? 'primary', { primaryEmail, contacts: allContacts, archived: isArchived }).open;
  const followUpList = followUps.data ?? [];
  // Hide the Follow-ups card when there is nothing to show, unless the user
  // is actively opening a brand-new follow-up via the shortcut next to the
  // Log a note header.
  const showFollowUpsCard = followUpList.length > 0 || newFollowUpOpen;
  const showDetails = detailsFor === c.id;
  const openFollowUps = followUpList.filter((f) => f.status !== 'done').length;

  const myId = user?.id ?? null;
  const team = teammates.data ?? [];
  const view: ApproachView = hasApproaches
    ? approachView(approaches.data ?? [], signals.data?.get(normEin(c.ein) ?? '') ?? null, myId)
    : { kind: 'none' };
  // A rep locked in at this sponsor for another charity is warned here and
  // not stopped (the owner's answer, 2026-12-07). What they log saves, and
  // the lock stays where it is.
  const lockedFor = view.kind === 'lockedElsewhere' ? view.charityName : null;
  // A teammate's approach: a note still saves, with a line saying whose it is.
  const heldBy =
    view.kind === 'teammate' && !holderGone(view.approach.rep_id, team)
      ? holderLabel(view.approach.rep_id, myId, team)
      : null;
  const approach = openApproach(approaches.data ?? []);
  const next = followUpList.filter((f) => f.status !== 'done').sort(byDayThenTime)[0];
  const withPerson = next?.contact_id ? allContacts.find((p) => p.id === next.contact_id) : null;
  const sponsorCharity = myCharities?.find((x) => x.id === c.charity_id);
  const charityName = sponsorCharity?.name ?? 'this charity';
  // Who the Call button rings: the primary person by name when the number is
  // their own, else the sponsor.
  const callWho =
    (primaryPhone?.trim() ? `${primary?.first_name ?? ''} ${primary?.last_name ?? ''}`.trim() : '') || name;

  // Who a call or a text reaches for one person, as phone-call and phone-text
  // work it out: that person's own number, else the sponsor's front door.
  // `id` null is the primary person. A person who is no longer on the sponsor
  // answers null, and nothing is offered for them.
  const reachFor = (id: string | null) => {
    const person = id ? sortedContacts(c).find((p) => p.id === id) ?? null : primary ?? null;
    if (id && !person) return null;
    const own = person?.phone?.trim() || null;
    const phone = own || c.website_phone?.trim() || c.filing_phone?.trim() || null;
    const who = (own ? `${person?.first_name ?? ''} ${person?.last_name ?? ''}`.trim() : '') || name;
    return { person, phone, who };
  };
  const textReach = reachFor(textTo);
  const textToNumber = usNumber(textReach?.phone);

  // A line's next move in History (Call again, Call back, Write again,
  // Reply), drawn with the same call button and the same two windows as the
  // buttons at the top of the page, for the person the line was with.
  // An archived sponsor is offered none: History is told so below, and
  // followOns then asks for no move to be drawn.
  const renderFollowOn = (next: FollowOn): ReactNode => {
    const LINK = 'text-accent hover:underline disabled:opacity-50';
    const reach = reachFor(next.contactId);
    if (!reach) return null;
    // mayFollowOn says what must be on file, and that a call or a text that
    // came in is answered only at the number it came from.
    if (!mayFollowOn(next, { phone: reach.phone, email: reach.person?.email, mayText: textOffered })) return null;
    if (next.kind === 'call') {
      return (
        <CallButton
          className={LINK}
          charityId={c.charity_id}
          customerId={c.id}
          contactId={reach.person?.id ?? null}
          phone={reach.phone}
          who={reach.who}
          lockedFor={lockedFor}
          onDialerNote={() => {
            createNote.mutate({
              charity_id: c.charity_id,
              customer_id: c.id,
              kind: 'call',
              body: 'Initiated call',
              ...(withPeople && reach.person ? { contact_id: reach.person.id } : {}),
            });
          }}
        >
          {next.label}
        </CallButton>
      );
    }
    if (next.kind === 'email') {
      return (
        <button
          type="button"
          className={LINK}
          onClick={() => {
            setComposeTo(next.contactId);
            setComposerOpen(true);
          }}
        >
          {next.label}
        </button>
      );
    }
    return (
      <button
        type="button"
        className={LINK}
        onClick={() => {
          setTextTo(next.contactId);
          setTextOpen(true);
        }}
      >
        {next.label}
      </button>
    );
  };

  async function onRestore() {
    try {
      await restore.mutateAsync();
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function onDeletePermanently() {
    if (
      !(await askConfirm(
        `Permanently delete ${name}? This cannot be undone. All notes, follow-ups, and donations for this sponsor will be deleted.`,
        { confirmLabel: 'Delete permanently', danger: true },
      ))
    )
      return;
    try {
      await hardDelete.mutateAsync();
      setSticky(null);
      navigate('/ledger');
    } catch (e) {
      alert((e as Error).message);
    }
  }

  async function leaveTodaySponsor(button: HTMLButtonElement, next?: DayItem) {
    if (!visit || !page.current || composerOpen || textOpen) return;
    // Inline note and follow-up editors don't have outgoing draft recovery.
    // Hidden composer tabs and the other side of the phone still count.
    const fields = page.current.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      '[data-region="conversation"] textarea, [data-region="conversation"] input:not([type])',
    );
    if (newFollowUpOpen || Array.from(fields).some(field => field.value.trim())) {
      const discard = await askConfirm('Leave this sponsor and discard unsaved edits?', {
        confirmLabel: 'Discard edits', cancelLabel: 'Keep editing', danger: true,
      });
      // A refresh or switch while the question was open can withdraw
      // the button or change its destination.
      if (!discard || !button.isConnected) return;
    }
    if (!next) return navigate(-1);
    advanceToday(visit, next);
    navigate(sponsorPath(next), { replace: true, state: { today: visit.entry } });
  }

  const nextStep = sentTo && !isArchived && sentTo.sponsor === c.id && sentTo.charity === c.charity_id &&
    sentTo.user === myId && activeCharityId === c.charity_id && (
      <NextStep to={sentTo} onClose={() => setSentTo(null)} />
    );

  // One place to act from (card #23, carriage 3): what were the Reach out,
  // For the call and Log a note blocks, a tab each. The buttons and the note
  // form are the same ones; only where they sit has changed.
  const composerBlock = !isArchived && (
    <Composer
      // At the foot of the screen it names the sponsor, whose header has
      // scrolled away, and folds down to its tabs.
      title={footFirst ? name : undefined}
      foldable={footFirst}
      foldCount={noteDone}
      // A different sponsor starts the note form again, on its own people.
      key={c.id}
      tabs={[
        {
          id: 'note',
          label: 'Note',
          icon: <NoteIcon />,
          panel: (
            <div className="space-y-3">
              {!showFollowUpsCard && (
                <button
                  type="button"
                  onClick={() => {
                    setNewFollowUpWith(primary?.id ?? null);
                    setNewFollowUpOpen(true);
                    setDetailsFor(c.id);
                  }}
                  className="ml-auto block text-accent text-sm"
                >
                  + Follow-up
                </button>
              )}
              <NoteForm
                // A different sponsor starts the form again, on its own people.
                key={JSON.stringify([myId, c.charity_id, c.id])}
                customerId={c.id}
                charityId={c.charity_id}
                people={allContacts}
                primaryId={primary?.id ?? null}
                withPeople={withPeople}
                myId={myId}
                lockedFor={lockedFor}
                heldBy={heldBy}
                // The new line comes at History's foot.
                onSaved={keepFoot}
                // Nothing more to ask: the composer folds, out of the way of
                // the line just saved.
                onDone={() => setNoteDone((n) => n + 1)}
              />
            </div>
          ),
        },
        {
          id: 'email',
          label: 'Email',
          icon: <MailIcon />,
          panel: (
            <div className="grid">
              <button
                type="button"
                className={REACH_BUTTON}
                onClick={() => {
                  setComposeTo(null);
                  setComposerOpen(true);
                }}
                disabled={!primaryEmail}
              >
                <ReachLabel icon={<MailIcon />} label="Email" sub={primaryEmail ? 'write to them' : 'no email on file'} />
              </button>
            </div>
          ),
        },
        // Text: a tab where the line may text; a greyed tab with the reason
        // where the charity has a line that may not text yet; no tab at
        // all where it has no line.
        ...(textOffered
          ? [
              {
                id: 'text' as const,
                label: 'Text',
                icon: <MessageIcon />,
                panel: (
                  <div className="grid">
                    <button
                      type="button"
                      className={REACH_BUTTON}
                      onClick={() => {
                        setTextTo(null);
                        setTextOpen(true);
                      }}
                      disabled={!textNumber}
                      title={
                        !callPhone
                          ? undefined
                          : !textNumber
                            ? 'This number is not one the charity\u2019s line can text'
                            : 'Sends a text from the charity\u2019s number'
                      }
                    >
                      <ReachLabel
                        icon={<MessageIcon />}
                        label="Text"
                        sub={!callPhone ? 'no phone on file' : !textNumber ? 'not a US number' : 'from our number'}
                      />
                    </button>
                  </div>
                ),
              },
            ]
          : calling.line
            ? [
                {
                  id: 'text' as const,
                  label: 'Text',
                  icon: <MessageIcon />,
                  panel: null,
                  off: 'Texts start when the phone company approves the charity’s number.',
                },
              ]
            : []),
        {
          id: 'call',
          label: 'Call',
          icon: <PhoneIcon />,
          panel: (
            <div className="space-y-3">
              <div className={talkOffered ? 'grid grid-cols-2 gap-2' : 'grid gap-2'}>
                <CallButton
                  className={REACH_BUTTON}
                  charityId={c.charity_id}
                  customerId={c.id}
                  contactId={primary?.id ?? null}
                  phone={callPhone}
                  who={callWho}
                  lockedFor={lockedFor}
                  onDialerNote={() => {
                    // Fire-and-forget so the dialer launch is not blocked on the
                    // round-trip. useCreateNote stamps last_contacted_at and
                    // invalidates the notes/customer caches on success, so the
                    // History panel updates when the user returns.
                    createNote.mutate({
                      charity_id: c.charity_id,
                      customer_id: c.id,
                      kind: 'call',
                      body: 'Initiated call',
                      ...(withPeople && primary ? { contact_id: primary.id } : {}),
                    });
                  }}
                >
                  <ReachLabel
                    icon={<PhoneIcon />}
                    label="Call"
                    sub={!callPhone ? 'no phone on file' : calling.ready && usNumber(callPhone) ? 'rings my phone' : 'opens my dialer'}
                  />
                </CallButton>
                <TalkButton
                  className={REACH_BUTTON}
                  charityId={c.charity_id}
                  customerId={c.id}
                  contactId={primary?.id ?? null}
                  phone={callPhone}
                  who={callWho}
                  lockedFor={lockedFor}
                >
                  <ReachLabel icon={<MicIcon />} label="Call here" sub="in this app" />
                </TalkButton>
              </div>
              {calling.line && callPhone && (
                <p className="text-xs text-ink-500 dark:text-ink-400">
                  {!calling.ready ? (
                    <>
                      <Link to="/settings" className="text-accent hover:underline">
                        Save your phone in Settings
                      </Link>{' '}
                      and Call will ring it, then connect the call from {charityName}'s number,{' '}
                      {prettyNumber(calling.line.phone_number)}, recorded with a transcript. Until then Call opens your
                      own dialer.
                    </>
                  ) : usNumber(callPhone) ? (
                    <>
                      Call rings your phone, then connects {callWho} from{' '}
                      {charityName}'s number, {prettyNumber(calling.line.phone_number)}. The call is
                      recorded.
                    </>
                  ) : (
                    <>This number is not one the charity's line can call, so Call opens your own dialer.</>
                  )}
                  {talkOffered && (
                    <>
                      {' '}
                      Call here places the same call through this {thisDevice()}'s microphone, and no phone rings on your
                      side.{' '}
                      <button type="button" className="text-accent hover:underline" onClick={() => setMicTestOpen(true)}>
                        Test my microphone
                      </button>
                    </>
                  )}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="btn-ghost" onClick={() => setScriptOpen(true)}>
                  Call script
                </button>
                <button type="button" className="btn-ghost" onClick={() => setFaqOpen(true)}>
                  FAQ
                </button>
              </div>
            </div>
          ),
        },
      ]}
    />
  );

  // History, the page's ledger (card #23): it was the tenth block of eleven.
  // Everything about the sponsor that is not the conversation is in the
  // details panel.
  const historyBlock = (
    <section className="card space-y-3" data-block="history">
      <h2 className="font-semibold">History</h2>
      {notes.isError ? (
        // Surface load failures inline so silent regressions like the
        // PGRST200 embed bug (notes_created_by_profile_fkey) are obvious
        // instead of looking like an empty list.
        <p className="text-sm text-red-600">
          Could not load notes.{' '}
          <button
            type="button"
            className="text-accent underline"
            onClick={() => notes.refetch()}
          >
            Retry
          </button>
          <span className="ml-2 text-xs text-ink-500 dark:text-ink-400">
            ({(notes.error as Error)?.message ?? 'unknown error'})
          </span>
        </p>
      ) : (
        <SponsorTimeline
          // A different sponsor starts on All, with nothing being edited.
          key={c.id}
          eventKey={historyEvent}
          customerId={c.id}
          charityId={c.charity_id}
          notes={notes.data ?? []}
          loading={notes.isLoading || (calling.hasTables && calls.isLoading)}
          calls={calls.data ?? []}
          followUps={followUps.data ?? []}
          userId={user?.id ?? null}
          isAdmin={isCharityAdmin}
          people={allContacts}
          teammates={team}
          renderFollowOn={renderFollowOn}
          renderSummary={isArchived ? undefined : (answered) => (
            <details className="rounded-xl bg-ink-100 px-3 text-sm dark:bg-ink-800 [overflow-wrap:anywhere]">
              <summary className="cursor-pointer py-3 font-medium">
                {next ? (
                  <>
                    Next · {commitmentDate(next.due_date, new Date(), sponsorCharity?.default_tz)} {timeLabel(next.due_time)}
                    {next.contact_id && <> · {withPerson ? personName(withPerson) : 'Contact unavailable'}</>}
                    <span className="line-clamp-2 text-xs font-normal">
                      {ownerLabel(next.assigned_to ?? null, myId, team)} · {next.reason || 'Follow up'}
                    </span>
                  </>
                ) : followUps.isError ? 'Follow-ups unavailable' : followUps.isLoading ? 'Checking follow-ups…' : 'Sponsor summary · No open follow-up'}
              </summary>
              <div className="space-y-1 pb-3 text-xs">
                {primary && <p>Primary contact · {personName(primary)}</p>}
                <p>Last response · {answered ? agoWords(answered.at) + ' (' + inWords(answered) + ')' : 'None in History'}</p>
                {approach && <p>Approach · {holderLabel(approach.rep_id, myId, team)}</p>}
                <p>{c.fit ? FIT_LABEL[c.fit] : 'Fit · ' + NOT_JUDGED_LABEL}
                  {giving.data && <> · {formatCents(giving.data.reduce((total, gift) => total + gift.amount_cents, 0))} given here</>}
                </p>
              </div>
            </details>
          )}
          archived={isArchived}
          // The details panel says when the sponsor was last tried.
          facts={false}
          newestLast={footFirst}
        />
      )}
    </section>
  );

  return (
    <div ref={page} className="mx-auto max-w-3xl px-4 py-4 space-y-4 lg:max-w-6xl">
      {visit && (
        <nav aria-label="Today navigation"
          className="sticky-under-top-bar z-10 flex flex-wrap items-center justify-between gap-x-2 bg-ink-50 text-sm font-medium text-accent dark:bg-ink-950 dark:text-blue-300">
          <button type="button" className="min-h-11" onClick={e => leaveTodaySponsor(e.currentTarget)}>
            <span aria-hidden="true">← </span>Back to Today
          </button>
          {!teammates.isError && team.some(m => m.user_id === myId) &&
            <TodayNext visit={visit} onNext={leaveTodaySponsor} />}
        </nav>
      )}
      <header className="card">
        <div className="min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="min-w-0 text-2xl font-semibold [overflow-wrap:anywhere]">
              <a
                href={`https://www.google.com/search?q=${encodeURIComponent(name)}`}
                target="_blank"
                rel="noopener noreferrer"
                title={`Search Google for "${name}"`}
                className="underline decoration-ink-300 decoration-dotted underline-offset-4 hover:decoration-accent dark:decoration-ink-600"
              >
                {name}
              </a>
            </h1>
            {isArchived && (
              <span className="shrink-0 text-[10px] uppercase tracking-wide bg-ink-100 dark:bg-ink-800 text-ink-500 dark:text-ink-400 px-2 py-0.5 rounded-full">
                Archived
              </span>
            )}
          </div>
          <div className="text-sm text-ink-500 dark:text-ink-400 truncate">
            {primaryEmail && (
              <a href={`mailto:${primaryEmail}`} className="hover:text-accent">{primaryEmail}</a>
            )}
            {primaryEmail && primaryPhone && ' - '}
            {primaryPhone && (
              <a href={`tel:${primaryPhone}`} className="hover:text-accent">{primaryPhone}</a>
            )}
          </div>
          {c.website && (
            <div className="text-xs text-ink-500 dark:text-ink-400 truncate">
              <a href={ensureProtocol(c.website)} target="_blank" rel="noreferrer" className="hover:text-accent">
                {c.website}
              </a>
            </div>
          )}
        </div>
      </header>

      {!isArchived && (
        <ApproachStrip
          view={view}
          sponsor={name}
          ein={c.ein}
          charityName={charityName}
          lastContactedAt={c.last_contacted_at}
          myId={myId}
          teammates={team}
          isAdmin={isCharityAdmin}
        />
      )}

      {isArchived ? (
        <section className="card bg-ink-50 dark:bg-ink-950 border-ink-200 dark:border-ink-700">
          <p className="text-sm text-ink-700 dark:text-ink-200">
            Archived on {new Date(c.archived_at as string).toLocaleDateString()}. Restore to edit.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn-primary flex-1"
              onClick={onRestore}
              disabled={restore.isPending}
            >
              {restore.isPending ? 'Restoring...' : 'Restore'}
            </button>
            {isSuper && (
              <button
                type="button"
                className="btn-ghost flex-1 text-red-600"
                onClick={onDeletePermanently}
                disabled={hardDelete.isPending}
              >
                {hardDelete.isPending ? 'Deleting...' : 'Delete permanently'}
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          {/* Three groups (card #7): the ways to reach the sponsor, what to
              read from during a call, and what to record. A donation is not
              a way to reach anyone, so it sits apart and looks different. */}
          {missingRecipient && !hasRecipient(missingRecipient) && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100" role="status">
              {missingRecipient === 'primary'
                ? 'The primary contact has no email address. Add one under People, then press Email.'
                : 'The person in this link is missing or has no email address. Check People before starting a new email.'}
            </p>
          )}
          {elsewhere && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100" role="status">
              This sponsor belongs to {charityName}, not the charity in the top bar. A call, an email or a note from this
              page goes out as {charityName}.
            </p>
          )}
        </>
      )}

      {/* Below a computer's width the page shows one side at a time (card #23,
          carriage 4): the conversation, or everything else about the sponsor.
          Both stay on the page, so a note half typed is kept. */}
      <div role="group" aria-label="What to show" data-block="switch" className="grid grid-cols-2 gap-1 rounded-xl bg-ink-100 p-1 dark:bg-ink-800 lg:hidden">
        {(
          [
            ['conversation', 'Conversation', !showDetails],
            ['details', 'Details', showDetails],
          ] as const
        ).map(([side, label, on]) => (
          <button
            key={side}
            type="button"
            data-side-button={side}
            aria-pressed={on}
            onClick={() => {
              // Back from Details, the conversation is met at its newest line.
              if (side === 'conversation' && showDetails) setFootAgain((n) => n + 1);
              setDetailsFor(side === 'details' ? c.id : null);
            }}
            className={`min-h-[40px] rounded-lg px-3 text-sm font-medium ${
              on ? 'bg-white text-ink-900 shadow-sm dark:bg-ink-950 dark:text-ink-50' : 'text-ink-600 dark:text-ink-300'
            }`}
          >
            {label}
            {side === 'details' && openFollowUps > 0 && (
              <span className="ml-1.5 text-xs font-normal text-ink-500 dark:text-ink-400">
                · {openFollowUps} follow-up{openFollowUps === 1 ? '' : 's'}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* From a computer's width the two sides sit beside each other. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start">
        <div data-region="conversation" className={`min-w-0 space-y-4 ${showDetails ? 'hidden lg:block' : ''}`}>
          {/* History and the one place to act from (card #23). History runs
              down to its newest line and the composer rests at the foot of
              the screen, over the tab bar (carriage 5); or, on a device that
              asked for the page as it was (`?foot=0`, see footFirst.ts), the
              composer is first and History newest first. A
              call's own bar sits there too, so while one is going the composer
              keeps its place at the foot of the list. */}
          {footFirst ? (
            <>
              {historyBlock}
              {composerBlock && (
                <div
                  data-part="foot-composer"
                  className={`rounded-2xl ${callGoing ? '' : 'sticky above-tabs z-20 shadow-[0_-8px_24px_-10px_rgba(0,0,0,0.35)]'}`}
                >
                  {nextStep}
                  {composerBlock}
                </div>
              )}
              {/* The mark the page opens at. It stops where the composer
                  sticks (.above-tabs), with no gap of its own, so at rest the
                  composer sits as close to the tab bar as when stuck. */}
              <div ref={footRef} data-part="foot" aria-hidden="true" className="rests-above-tabs !mt-0" />
            </>
          ) : (
            <>
              {nextStep}
              {composerBlock}
              {historyBlock}
            </>
          )}
        </div>

        <div
          data-region="details"
          // Beside a conversation that opens at its foot, the panel stays in
          // view and scrolls on its own. It rests under the app's top bar,
          // which sticks to the top of the window too (TopBar.tsx keeps
          // --top-bar-height), with the gap a page's first line has under the
          // bar, and ends clear of the tab bar.
          className={`min-w-0 space-y-4 ${showDetails ? '' : 'hidden lg:block'}${
            footFirst
              ? visit
                ? ' lg:sticky lg:top-[calc(var(--top-bar-height,0px)_+_3.25rem)] lg:max-h-[calc(100dvh_-_var(--top-bar-height,0px)_-_8.25rem)] lg:overflow-y-auto'
                : ' lg:sticky lg:top-[calc(var(--top-bar-height,0px)_+_0.5rem)] lg:max-h-[calc(100dvh_-_var(--top-bar-height,0px)_-_5.5rem)] lg:overflow-y-auto'
              : ''
          }`}
        >
          {/* What the app knows of the sponsor apart from the conversation.
              It was the lower part of the header card; here the header stays
              a slim title and the conversation starts higher. */}
          <section className="card" data-block="overview">
            <h2 className="mb-2 font-semibold">About this sponsor</h2>
            <LastReached
              customerId={c.id}
              charityId={c.charity_id}
              lastContactedAt={c.last_contacted_at}
              notes={notes.data ?? []}
              loading={notes.isLoading || (calling.hasTables && calls.isLoading)}
              calls={calls.data ?? []}
              followUps={followUps.data ?? []}
            />
            <CompanyOverview customer={c} />
            {!isArchived && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setArchiveNoteOpen(true)}
                  className="text-xs text-accent hover:underline shrink-0"
                >
                  Archive & leave note
                </button>
              </div>
            )}
          </section>

          {!isArchived && (
            <>
              {showFollowUpsCard && (
                <FollowUpList
                  customerId={c.id}
                  charityId={c.charity_id}
                  followUps={followUpList}
                  people={allContacts}
                  myId={user?.id ?? null}
                  teammates={teammates.data ?? []}
                  withPeople={withPeople}
                  showNew={newFollowUpOpen}
                  newContactId={newFollowUpWith}
                  onShowNewChange={(next) => {
                    // The card's own "+ Add" starts on the primary person.
                    if (next) setNewFollowUpWith(primary?.id ?? null);
                    setNewFollowUpOpen(next);
                  }}
                />
              )}

              <PeopleSection
                customer={c}
                contacts={allContacts}
                notes={notes.data ?? []}
                followUps={followUpList}
                myId={user?.id ?? null}
                teammates={teammates.data ?? []}
                withPeople={withPeople}
                onFollowUp={(personId) => {
                  setNewFollowUpWith(personId);
                  setNewFollowUpOpen(true);
                  setDetailsFor(c.id);
                }}
              />
            </>
          )}

          {/* Record a donation sits with the donations it adds to. */}
          {!isArchived && (
            <button
              type="button"
              className="btn w-full border border-ink-300 text-ink-800 hover:bg-ink-100 dark:border-ink-600 dark:text-ink-100 dark:hover:bg-ink-800"
              onClick={() => setDonationOpen(true)}
            >
              <span aria-hidden="true">+</span> Record a donation
            </button>
          )}
          <DonationsSection customer={c} />

          {hasApproaches && <ApproachHistory approaches={approaches.data ?? []} myId={myId} teammates={team} />}

          {/* The rep's own Google Mail with this sponsor. Draws nothing unless
              their organization's Workspace has been set up for it. */}
          {!isArchived && (
            <MyMail charityId={c.charity_id} customerId={c.id} userId={user?.id ?? null}
              active={activeSponsor} reveal={revealMail && showDetails} />
          )}
        </div>
      </div>

      {visit ? <div className="flex justify-center"><VisitStopwatch /></div>
        : <ContactNav currentId={c.id} charityId={c.charity_id} />}

      {composerOpen && !elsewhere && hasRecipient(composeTo) && (
        <EmailComposer
          key={JSON.stringify([myId, c.charity_id, c.id, composeTo])}
          customer={c}
          initialContactId={composeTo}
          lockedFor={lockedFor}
          onSent={setSentTo}
          onClose={() => setComposerOpen(false)}
        />
      )}

      {textOpen && !elsewhere && textOffered && textToNumber && calling.line && !isArchived && (
        <TextComposer
          // A different person starts with an empty box.
          key={textToNumber}
          charityId={c.charity_id}
          customerId={c.id}
          contactId={textReach?.person?.id ?? null}
          who={textReach?.who ?? callWho}
          number={textToNumber}
          charityName={charityName}
          lineNumber={calling.line.phone_number}
          lockedFor={lockedFor}
          hasEarlierTexts={(texts.data ?? []).some(
            (t) => t.direction === 'outbound' && t.other_number === textToNumber && t.status !== 'refused' && t.status !== 'failed',
          )}
          onSent={setSentTo}
          onClose={() => setTextOpen(false)}
        />
      )}

      {donationOpen && !isArchived && (
        <DonationModal
          customer={c}
          lockedFor={lockedFor}
          onClose={() => setDonationOpen(false)}
        />
      )}

      {scriptOpen && !isArchived && (
        <CallScriptModal
          customerId={c.id}
          charityId={c.charity_id}
          onClose={() => setScriptOpen(false)}
        />
      )}

      {micTestOpen && <MicTestModal onClose={() => setMicTestOpen(false)} />}

      {faqOpen && !isArchived && (
        <FaqModal charityId={c.charity_id} onClose={() => setFaqOpen(false)} />
      )}

      {archiveNoteOpen && !isArchived && (
        <ArchiveWithNoteModal
          customer={c}
          onClose={() => setArchiveNoteOpen(false)}
          onArchived={() => {
            // Capture the next queue id BEFORE invalidations land so we
            // can hand the user straight to the next customer instead of
            // bouncing through the /contact landing redirect. The queue
            // value at this moment still includes c (archive only just
            // resolved); use indexOf+1 the same way ContactNav does.
            const idx = queue.findIndex((q) => q.id === c.id);
            const nextId =
              idx !== -1 && idx < queue.length - 1 ? queue[idx + 1].id : null;
            setArchiveNoteOpen(false);
            setSticky(null);
            if (nextId) navigate(`/contact/${nextId}`);
            else navigate('/contact');
          }}
        />
      )}
    </div>
  );
}

function TodayNext({ visit, onNext }: { visit: Visit; onNext: (button: HTMLButtonElement, row: DayItem) => void }) {
  const { rep, charity, day, zone } = visit;
  const query = useToday(charity, rep, day, zone);
  if (!query.data || query.isError || query.isFetching || query.isPaused || query.data.unavailable.length || query.data.cut) return null;
  const next = nextToday(visit, query.data.rows);
  if (!next) return null;
  return (
    <button key={next.key + ':' + next.customerId} type="button" className="min-h-11" onClick={e => onNext(e.currentTarget, next)}>
      Next sponsor <span aria-hidden="true">→</span>
    </button>
  );
}

function ContactLanding() {
  const { activeCharityId } = useActiveCharity();
  const profile = useProfile();
  const queue = useContactQueue(activeCharityId);
  const sticky = useStickyCustomer();

  // Sticky wins: if a customer was last viewed in this charity, jump straight
  // back there before consulting the queue head.
  if (sticky) {
    return <Navigate to={`/contact/${sticky}`} replace />;
  }

  // Gate the redirect on the profile load so we honor the user's saved sort
  // preference instead of jumping to the default-sorted first card and then
  // re-routing once the profile finishes loading.
  if (!profile.isSuccess) {
    return <div className="mx-auto max-w-3xl px-4 py-6 text-ink-400 dark:text-ink-500">Loading...</div>;
  }
  if (queue.length > 0) {
    return <Navigate to={`/contact/${queue[0].id}`} replace />;
  }
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="text-xl font-semibold">Contact</h1>
      <p className="mt-2 text-ink-500 dark:text-ink-400 text-sm">
        No sponsors to contact. Add one in the{' '}
        <Link className="text-accent" to="/ledger">Ledger</Link>.
      </p>
    </div>
  );
}

function ensureProtocol(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `https://${url}`;
}

function PeopleSection({
  customer,
  contacts,
  notes,
  followUps,
  myId,
  teammates,
  withPeople,
  onFollowUp,
}: {
  customer: CustomerRow;
  contacts: CustomerContactRow[];
  notes: NoteRow[];
  followUps: FollowUpRow[];
  myId: string | null;
  teammates: Teammate[];
  // True once the database can tie a note and a follow-up to a person.
  withPeople: boolean;
  onFollowUp: (personId: string) => void;
}) {
  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">People ({contacts.length})</h2>
        <Link to={`/update?id=${customer.id}`} className="text-xs text-ink-500 dark:text-ink-400 hover:text-accent">
          Edit
        </Link>
      </div>
      {contacts.length === 0 ? (
        <p className="text-sm text-ink-500 dark:text-ink-400">
          No contacts yet.{' '}
          <Link to={`/update?id=${customer.id}`} className="text-accent">
            Add one
          </Link>{' '}
          to enable Call and Email.
        </p>
      ) : (
        <ul className="divide-y divide-ink-100 dark:divide-ink-800 -mx-4 px-4">
          {contacts.map((p) => (
            <PersonRow
              key={p.id}
              person={p}
              notes={notes}
              followUps={followUps}
              myId={myId}
              teammates={teammates}
              withPeople={withPeople}
              onFollowUp={onFollowUp}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function PersonRow({
  person,
  notes,
  followUps,
  myId,
  teammates,
  withPeople,
  onFollowUp,
}: {
  person: CustomerContactRow;
  notes: NoteRow[];
  followUps: FollowUpRow[];
  myId: string | null;
  teammates: Teammate[];
  withPeople: boolean;
  onFollowUp: (personId: string) => void;
}) {
  const setPrimary = useSetPrimaryContact();
  const del = useDeleteContact();
  const name = `${person.first_name ?? ''} ${person.last_name ?? ''}`.trim() || '(unnamed)';
  const todayYmd = toYmd(new Date());
  const spoke = withPeople ? lastSpoke(notes, person.id) : null;
  const next = withPeople ? nextFollowUpFor(followUps, person.id) : null;
  const nextDue = next ? dueLabel(next.due_date, todayYmd) : null;

  async function onMakePrimary() {
    try {
      await setPrimary.mutateAsync({ id: person.id, customer_id: person.customer_id });
    } catch (err) {
      alert((err as Error).message);
    }
  }

  async function onDelete() {
    if (!(await askConfirm(`Delete ${name}?`, { confirmLabel: 'Delete', danger: true }))) return;
    try {
      await del.mutateAsync({ id: person.id, customer_id: person.customer_id });
    } catch (err) {
      alert((err as Error).message);
    }
  }

  return (
    <li className="py-3 flex items-start gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 min-w-0">
          <p className="font-medium truncate">{name}</p>
          {person.is_primary && (
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-accent/10 text-accent">
              Primary
            </span>
          )}
        </div>
        {person.title && <div className="text-sm text-ink-700 dark:text-ink-200 truncate">{person.title}</div>}
        <div className="text-sm text-ink-500 dark:text-ink-400 truncate">
          {person.email && (
            <a href={`mailto:${person.email}`} className="hover:text-accent">
              {person.email}
            </a>
          )}
          {person.email && person.phone && ' - '}
          {person.phone && (
            <a href={`tel:${person.phone}`} className="hover:text-accent">
              {person.phone}
            </a>
          )}
        </div>
        {person.note && (
          <p className="text-xs text-ink-500 dark:text-ink-400 mt-1 whitespace-pre-wrap">{person.note}</p>
        )}
        {withPeople && (
          <>
            <div className="text-xs text-ink-500 dark:text-ink-400 mt-1">
              {spoke
                ? `Last logged ${spoke.kind} · ${shortDate(toYmd(new Date(spoke.created_at)), todayYmd)} · ${authorLabel(spoke, myId, teammates)}`
                : 'No call, email or meeting logged'}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              {next && nextDue ? (
                <span
                  className={[
                    'rounded-full px-2 py-0.5 font-medium',
                    nextDue.late
                      ? 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'
                      : 'bg-accent/10 text-accent',
                  ].join(' ')}
                >
                  Next: {nextDue.text}
                  {!nextDue.late && timeLabel(next.due_time) ? `, ${timeLabel(next.due_time)}` : ''} ·{' '}
                  {ownerLabel(next.assigned_to ?? null, myId, teammates)}
                </span>
              ) : (
                <>
                  <span className="text-ink-500 dark:text-ink-400">No follow-up set</span>
                  <button
                    type="button"
                    className="rounded-md border border-ink-200 dark:border-ink-700 bg-white dark:bg-ink-900 px-2 py-0.5 font-medium text-accent"
                    onClick={() => onFollowUp(person.id)}
                  >
                    + Follow-up
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
      <div className="flex flex-col gap-1 shrink-0 text-xs">
        {!person.is_primary && (
          <button
            type="button"
            className="text-ink-500 dark:text-ink-400 hover:text-accent disabled:opacity-50"
            onClick={onMakePrimary}
            disabled={setPrimary.isPending}
          >
            Make primary
          </button>
        )}
        <button
          type="button"
          className="text-ink-500 dark:text-ink-400 hover:text-red-600 disabled:opacity-50"
          onClick={onDelete}
          disabled={del.isPending}
        >
          Delete
        </button>
      </div>
    </li>
  );
}

// Who logged the last call, email or meeting: "you", a teammate's name,
// or the part of the author's email before the @.
function authorLabel(note: NoteRow, myId: string | null, teammates: Teammate[]): string {
  if (note.created_by && note.created_by === myId) return 'you';
  const t = teammates.find((x) => x.user_id === note.created_by);
  if (t) return teammateLabel(t);
  if (note.author?.email) return note.author.email.split('@')[0];
  return 'a teammate';
}
