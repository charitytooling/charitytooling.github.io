// The three public pages a phone company's reviewers read before a charity's
// line may send text messages (to-do card #7, step 5): how a person agrees
// to be texted, a privacy policy, and terms. One set for each line, at
// /#/texts/<line id>, /#/texts/<line id>/privacy and /#/texts/<line id>/terms.
//
// They are a first-pass draft, they are not legal advice, and counsel has
// not reviewed them. They say what the app does and no more: a rep asks
// before the first text and ticks a box, the first text names the charity
// and says how to stop, and STOP is honoured by the phone company and by the
// app. If the app changes, these change with it.
//
// The organization's name is not in this file. It is typed by a super admin
// on the line's card and read from the database, and a line with no name
// typed shows "not set up" to everyone.
import { useEffect, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import PublicLayout from '@/components/PublicLayout';
import { prettyNumber } from '@/lib/phone';
import { useTextTerms, type TextTerms } from '@/state/texts';

const UPDATED = 'December 2026';

// The sentence the phone companies ask to see, word for word.
const NO_SHARING = 'We do not sell or share your SMS opt-in data or personal information with third parties for marketing purposes.';

export function TextSignUpPage() {
  return (
    <Page title="Text messages" tabTitle={(t) => `Text messages from ${t.brand_name}`}>
      {(t, base) => (
        <>
          <Section title="Who sends them">
            <p>
              {t.brand_name} sends text messages to its sponsors and donors from {prettyNumber(t.phone_number)}.
              Each text is written and sent by one of our staff or volunteers to one person. We do not send
              bulk or automated marketing texts.
            </p>
          </Section>

          <Section title="How you agree to get them">
            <p>
              We text you only if you have agreed. We ask in person or on a call, before the first text, in
              words like these:
            </p>
            <blockquote className="border-l-4 border-ink-200 pl-4 dark:border-ink-700">
              "May {t.brand_name} text you at this number about your sponsorship or donation, such as a thank
              you, a meeting time or an answer to a question? How often depends on what we are working on
              together. Message and data rates may apply. You can reply STOP at any time to stop, or HELP for
              help."
            </blockquote>
            <p>
              When you say yes, the staff member or volunteer records that you agreed, with the date, against
              your phone number. Nobody is texted without that record. Agreeing is not a condition of
              sponsoring or giving, and it covers this one number only.
            </p>
          </Section>

          <Section title="What the first text looks like">
            <p>The first text to your number names us and says how to stop:</p>
            <blockquote className="border-l-4 border-ink-200 pl-4 dark:border-ink-700">
              Thank you for meeting with us today. I have emailed the sponsorship form.
              <br />
              {t.brand_name}. Reply STOP to opt out.
            </blockquote>
          </Section>

          <Section title="Stopping, and help">
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Reply <strong>STOP</strong> at any time. You get one text confirming it, and we cannot text
                that number again unless you reply <strong>START</strong>.
              </li>
              <li>
                Reply <strong>HELP</strong> for help, or call {prettyNumber(t.phone_number)}.
              </li>
              <li>Message frequency varies. Message and data rates may apply.</li>
            </ul>
          </Section>

          <Section title="More">
            <p>
              <Link to={`${base}/privacy`} className={LINK}>
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link to={`${base}/terms`} className={LINK}>
                Terms &amp; Conditions
              </Link>{' '}
              for these text messages.
            </p>
          </Section>
        </>
      )}
    </Page>
  );
}

export function TextPrivacyPage() {
  return (
    <Page title="Privacy Policy" tabTitle={(t) => `Privacy Policy: text messages from ${t.brand_name}`}>
      {(t, base) => (
        <>
          <Section title="Who this covers">
            <p>
              This policy covers the text messages {t.brand_name} sends from and receives at{' '}
              {prettyNumber(t.phone_number)}. It says what we collect when we text with you, and how it is
              used.
            </p>
          </Section>

          <Section title="What we collect">
            <ul className="list-disc space-y-2 pl-5">
              <li>Your mobile phone number, and the name of the person or business it belongs to.</li>
              <li>That you agreed to be texted, when, and which of our staff or volunteers recorded it.</li>
              <li>The words of the texts we send you and the texts you send us, with their date and time.</li>
              <li>Whether each text was delivered, as reported by the phone company.</li>
              <li>That you replied STOP or START, and when.</li>
            </ul>
            <p>A picture sent to our number is not kept.</p>
          </Section>

          <Section title="How we use it">
            <ul className="list-disc space-y-2 pl-5">
              <li>To text with you about your sponsorship or donation, and to answer you.</li>
              <li>To keep a record of our contact with you, which our own staff and volunteers can read.</li>
              <li>To honour a request to stop: a number that has replied STOP is not texted again.</li>
            </ul>
          </Section>

          <Section title="Who else handles it">
            <p>
              {NO_SHARING}
            </p>
            <p>
              Two service providers handle this information for us, only to deliver the service: the phone
              company that carries the texts (Twilio, and the mobile carriers it hands them to), and
              CharityTooling, the record system our staff and volunteers use, whose own{' '}
              <Link to="/privacy" className={LINK}>
                privacy policy
              </Link>{' '}
              applies to how it stores records. Neither may use your information for its own marketing.
            </p>
          </Section>

          <Section title="How long we keep it">
            <p>
              For as long as we keep our record of you as a sponsor or donor.
            </p>
          </Section>

          <Section title="Your choices">
            <p>
              Reply STOP at any time to stop texts from us. Reply HELP for help. To ask what we hold about
              you, or to ask us to correct or remove it, call {prettyNumber(t.phone_number)}.
            </p>
          </Section>

          <Section title="More">
            <p>
              <Link to={base} className={LINK}>
                How you agree to texts from us
              </Link>{' '}
              and the{' '}
              <Link to={`${base}/terms`} className={LINK}>
                Terms &amp; Conditions
              </Link>
              .
            </p>
          </Section>
        </>
      )}
    </Page>
  );
}

export function TextTermsPage() {
  return (
    <Page title="Terms & Conditions" tabTitle={(t) => `Terms & Conditions: text messages from ${t.brand_name}`}>
      {(t, base) => (
        <>
          <Section title="SMS Terms">
            <p>
              These terms cover the text messages {t.brand_name} sends from {prettyNumber(t.phone_number)}.
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <strong>What you get.</strong> One-to-one texts from our staff and volunteers about your
                sponsorship or donation: a thank you, a meeting or call time, an answer to your question,
                or word that a form or receipt has been emailed.
              </li>
              <li>
                <strong>Agreeing.</strong> We text you only after you have agreed, in person or on a call.
                Agreeing is not a condition of sponsoring or giving.
              </li>
              <li>
                <strong>How often.</strong> Message frequency varies with what we are working on together.
              </li>
              <li>
                <strong>Cost.</strong> Message and data rates may apply, as set by your mobile plan. We do
                not charge for texts.
              </li>
              <li>
                <strong>Stopping.</strong> Reply STOP at any time. You get one text confirming it and no
                more after that, unless you reply START.
              </li>
              <li>
                <strong>Help.</strong> Reply HELP, or call {prettyNumber(t.phone_number)}.
              </li>
              <li>
                <strong>Carriers.</strong> Mobile carriers are not liable for delayed or undelivered
                messages.
              </li>
              <li>
                <strong>Privacy.</strong> What we collect and how it is used is in our{' '}
                <Link to={`${base}/privacy`} className={LINK}>
                  Privacy Policy
                </Link>
                . {NO_SHARING}
              </li>
            </ul>
          </Section>

          <Section title="Changes">
            <p>
              If these terms change, this page changes and its date with it. Texts already sent are covered by
              the terms that stood when they were sent.
            </p>
          </Section>

          <Section title="More">
            <p>
              <Link to={base} className={LINK}>
                How you agree to texts from us
              </Link>
              .
            </p>
          </Section>
        </>
      )}
    </Page>
  );
}

const LINK = 'text-accent hover:text-accent-hover underline-offset-2 hover:underline';

// One page: its heading, the organization's name under it, and its body once
// the line's name is read. A line id that is not one, a line that is not
// active, and a line with no name typed all read the same: not set up.
function Page({
  title,
  tabTitle,
  children,
}: {
  title: string;
  tabTitle: (terms: TextTerms) => string;
  children: (terms: TextTerms, base: string) => ReactNode;
}) {
  const { lineId } = useParams();
  const terms = useTextTerms(lineId);
  const found = terms.data ?? null;

  useEffect(() => {
    if (!found) return;
    const before = document.title;
    document.title = tabTitle(found);
    return () => {
      document.title = before;
    };
    // The tab's title follows the name read, and nothing else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found?.brand_name]);

  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 py-14 leading-relaxed text-ink-700 dark:text-ink-200 sm:px-6 sm:py-20">
        <header>
          <h1 className="text-3xl font-bold tracking-tight text-ink-900 dark:text-ink-50 sm:text-4xl">{title}</h1>
          {found && (
            <p className="mt-3 text-lg text-ink-700 dark:text-ink-200">Text messages from {found.brand_name}</p>
          )}
          <p className="mt-3 text-sm text-ink-500 dark:text-ink-400">Last updated: {UPDATED}</p>
        </header>
        {terms.isLoading ? (
          <p className="mt-10" role="status">
            Loading...
          </p>
        ) : found ? (
          children(found, `/texts/${lineId}`)
        ) : (
          <p className="mt-10">This page is not set up. Check the address, or ask the organization that sent it to you.</p>
        )}
      </article>
    </PublicLayout>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold tracking-tight text-ink-900 dark:text-ink-50 sm:text-2xl">{title}</h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}
