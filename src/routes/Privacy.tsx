// This page is live. It is a first-pass draft, it is not legal advice, and
// counsel has not reviewed it. A provider that starts to handle people's
// data (a phone service, say) is added under "Third parties" before it is
// switched on.
import PublicLayout from '@/components/PublicLayout';

const CONTACT_MAILTO =
  'mailto:admin@charitytooling.com?subject=Privacy%20question';

export function PrivacyPage() {
  return (
    <PublicLayout>
      <article className="mx-auto max-w-3xl px-4 sm:px-6 py-14 sm:py-20 leading-relaxed text-ink-700 dark:text-ink-200">
        <header>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-ink-900 dark:text-ink-50">
            Privacy Policy
          </h1>
          <p className="mt-3 text-sm text-ink-500 dark:text-ink-400">
            Last updated: December 2026
          </p>
        </header>

        <Section title="Who we are">
          <p>
            CharityTooling is a donor-management tool used by verified charities to
            keep track of donations and donor communication. This policy describes
            what data we collect, why we collect it, and how we handle it. Questions?
            Email{' '}
            <a
              href={CONTACT_MAILTO}
              className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
            >
              admin@charitytooling.com
            </a>
            .
          </p>
        </Section>

        <Section title="Data we collect">
          <p>
            We collect two categories of data: account data for the people at a
            charity who use the platform, its administrators and its
            representatives ("reps"), and donor records that charities import or
            enter on their own behalf.
          </p>
          <ul className="mt-3 list-disc pl-5 space-y-2">
            <li>
              <strong>Accounts for charity admins and reps.</strong> Your email
              address, your name and sign-in details, handled by our authentication
              provider (Supabase). You can sign in with an emailed link, a password
              or Google. We do not store passwords directly. If you choose Google,
              it tells us your name, your email address and your profile picture,
              and nothing else from your Google account. We also keep what you set
              in the app, such as your email signature, your meeting link and your
              notification choices.
            </li>
            <li>
              <strong>Your activity in the app.</strong> When the app is open on
              your device, which records you open, and the notes, calls, emails and
              follow-ups you log. The other members of your charity can see the
              work you record there. CharityTooling's administrators see summaries
              of this activity.
            </li>
            <li>
              <strong>Donor records.</strong> Names, contact details, donation amounts,
              dates, and any notes a charity adds. These records belong to the charity
              that entered them.
            </li>
            <li>
              <strong>Payment metadata.</strong> When donations are processed via
              Stripe, we store identifiers and amounts returned by Stripe. We do not
              store full card numbers or bank credentials.
            </li>
            <li>
              <strong>Operational logs.</strong> Standard server logs for security and
              debugging (timestamps, IP addresses, user-agent strings). These are
              retained for a limited period.
            </li>
          </ul>
        </Section>

        <Section title="How we use it">
          <p>
            We use this data to provide the tool to charities and the people who
            work for them: rendering ledgers, generating receipts, sending
            transactional email on the charity's behalf, and supporting their donor
            relationships.
          </p>
          <p className="mt-3">
            <strong>We do not sell donor data.</strong> Each charity owns its own
            ledger. We do not combine donor records across charities for marketing,
            and we do not use donor data to train models.
          </p>
        </Section>

        <Section title="Third parties we share data with">
          <ul className="mt-3 list-disc pl-5 space-y-2">
            <li>
              <strong>Supabase</strong> &mdash; database, authentication, file
              storage and the server functions behind the app.
            </li>
            <li>
              <strong>GitHub</strong> &mdash; serves the website and the app's own
              files (GitHub Pages). It receives the technical details of a visit,
              such as an IP address, and none of a charity's records.
            </li>
            <li>
              <strong>Google</strong> &mdash; sign-in, only if you choose "Continue
              with Google".
            </li>
            <li>
              <strong>Stripe</strong> &mdash; payment processing for donations.
            </li>
            <li>
              <strong>Resend</strong> &mdash; transactional email (receipts and
              donor communication initiated by the charity).
            </li>
            <li>
              <strong>Cloudflare</strong> &mdash; runs the connection point for AI
              agents. It carries data only when a signed-in person has approved an
              agent to act for them, and then only what that person could see
              themselves.
            </li>
          </ul>
          <p className="mt-3">
            We share only what each provider needs to deliver its service, and we do
            not authorize them to use that data for their own marketing.
          </p>
        </Section>

        <Section title="Cookies and analytics">
          <p>
            We do not use advertising or tracking cookies. Your sign-in and a few
            preferences, such as light or dark mode, are kept in your browser's own
            storage on your device. We do not use third-party advertising trackers.
            If we add product analytics in the future, we will update this policy
            and disclose the provider here.
          </p>
        </Section>

        <Section title="Donor rights">
          <p>
            If you received an email or receipt from a charity that uses
            CharityTooling and you want to update your information or unsubscribe,
            reply directly to that email or contact the charity. We do not manage
            donor preferences on the charity's behalf, and the charity has the full
            context on your gift.
          </p>
          <p className="mt-3">
            If you believe a charity is using your data improperly and you cannot
            resolve it with them directly, write to{' '}
            <a
              href={CONTACT_MAILTO}
              className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
            >
              admin@charitytooling.com
            </a>{' '}
            and we will help.
          </p>
        </Section>

        <Section title="Data retention">
          <p>
            Charity records are retained for as long as the charity uses the platform.
            When a charity leaves, they may export their ledger; we then delete or
            archive their records on a defined schedule. Operational logs are retained
            for a limited period for security and debugging.
          </p>
        </Section>

        <Section title="Security">
          <p>
            Data is encrypted in transit (HTTPS) and at rest by our hosting and
            database providers. Access to production systems is limited to the
            CharityTooling team, and we follow standard practices for credential
            handling and audit logging. No system is perfectly secure; if we discover
            a breach affecting your data we will notify the affected charity promptly.
          </p>
        </Section>

        <Section title="Children's privacy">
          <p>
            CharityTooling is not directed to children under 13, and we do not
            knowingly collect personal information from children under 13. If you
            believe we have, contact us and we will delete it.
          </p>
        </Section>

        <Section title="Changes to this policy">
          <p>
            We may update this policy from time to time. The "Last updated" date at
            the top reflects the most recent change. Material changes will be
            communicated to charity administrators by email.
          </p>
        </Section>

        <Section title="Governing law and contact">
          <p>
            {/* Texas, on the owner's word, 2026-12-10. Counsel has not reviewed it. */}
            This policy is governed by the laws of the United States and the State
            of Texas. For privacy questions, write to{' '}
            <a
              href={CONTACT_MAILTO}
              className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
            >
              admin@charitytooling.com
            </a>
            .
          </p>
        </Section>
      </article>
    </PublicLayout>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink-900 dark:text-ink-50">
        {title}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}
