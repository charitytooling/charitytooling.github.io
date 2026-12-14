import { startPage } from '@/lib/startPage';
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthProvider';
import PublicLayout from '@/components/PublicLayout';

export function LandingPage() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to={startPage(user.id)} replace />;
  return <DonorLanding />;
}

const CONTACT_MAILTO =
  'mailto:admin@charitytooling.com?subject=CharityTooling%20question';

// The page shows more than it tells. Each picture is drawn here from made-up
// rows and carries a "Sample" tag: no charity, donor or figure in a picture is
// real. The promises themselves (95%, the Form 990 check, the books audit, the
// yearly re-check) keep the wording they had before the pictures came.
function DonorLanding() {
  return (
    <PublicLayout>
      <Hero />
      <Standard />
      <HowWeVerify />
      <WhatItIs />
      <Questions />
    </PublicLayout>
  );
}

// The site uses a hash router, so a plain "#standard" link is read as a route
// that does not exist and the page never moves. Scroll by hand.
function showStandard() {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document
    .getElementById('standard')
    ?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
}

function SampleTag() {
  return (
    <span className="shrink-0 rounded-full bg-ink-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink-500 dark:bg-ink-800 dark:text-ink-400">
      Sample
    </span>
  );
}

function Hero() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 pt-10 pb-14 sm:pt-20 sm:pb-20">
      <div className="grid gap-10 md:grid-cols-2 md:items-center md:gap-12">
        <div className="flex justify-center md:justify-start">
          <ReceiptIllustration />
        </div>
        <div className="text-center md:text-left">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-tight">
            If your receipt to a charity came from us, you can trust where your money went.
          </h1>
          <p className="mt-5 text-lg text-ink-600 dark:text-ink-300 leading-relaxed">
            We only accept groups that spend at least 95% of every dollar received on
            qualifying distributions.
          </p>
          <p className="mt-6">
            <button
              type="button"
              onClick={showStandard}
              className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:text-accent-hover"
            >
              How we verify charities
              <span aria-hidden="true">&darr;</span>
            </button>
          </p>
        </div>
      </div>
    </section>
  );
}

function ReceiptIllustration() {
  return (
    <svg
      viewBox="0 0 240 320"
      className="w-full max-w-[220px] sm:max-w-[260px] md:max-w-[320px] -rotate-3 drop-shadow-md"
      aria-hidden="true"
    >
      <path
        d="M20 20 L220 20 L220 280 L210 290 L200 280 L190 290 L180 280 L170 290 L160 280 L150 290 L140 280 L130 290 L120 280 L110 290 L100 280 L90 290 L80 280 L70 290 L60 280 L50 290 L40 280 L30 290 L20 280 Z"
        className="fill-white stroke-ink-200 dark:fill-ink-800 dark:stroke-ink-600"
        strokeWidth="2"
      />
      <text
        x="120"
        y="55"
        textAnchor="middle"
        fontSize="14"
        fontWeight="700"
        letterSpacing="2"
        className="fill-ink-700 dark:fill-ink-50"
      >
        DONATION RECEIPT
      </text>
      <line
        x1="35"
        y1="75"
        x2="205"
        y2="75"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        className="stroke-ink-300 dark:stroke-ink-500"
      />
      <rect x="35" y="92" width="90" height="6" rx="2" className="fill-ink-200 dark:fill-ink-600" />
      <rect x="155" y="92" width="50" height="6" rx="2" className="fill-ink-200 dark:fill-ink-600" />
      <rect x="35" y="108" width="70" height="6" rx="2" className="fill-ink-200 dark:fill-ink-600" />
      <rect x="155" y="108" width="50" height="6" rx="2" className="fill-ink-200 dark:fill-ink-600" />
      <rect x="35" y="124" width="100" height="6" rx="2" className="fill-ink-200 dark:fill-ink-600" />
      <rect x="155" y="124" width="50" height="6" rx="2" className="fill-ink-200 dark:fill-ink-600" />
      <line
        x1="35"
        y1="145"
        x2="205"
        y2="145"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        className="stroke-ink-300 dark:stroke-ink-500"
      />
      <path
        d="M120 230 s-36 -15 -36 -50 a23 23 0 0 1 36 -19 a23 23 0 0 1 36 19 c0 28 -36 50 -36 50 z"
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-accent"
      />
      <circle cx="120" cy="192" r="9" className="fill-accent" />
      <path
        d="M55 248 q10 -12 25 0 t25 0 t25 0 t25 0 t25 0"
        fill="none"
        strokeWidth="2.5"
        strokeLinecap="round"
        className="stroke-ink-700 dark:stroke-ink-200"
      />
      <text
        x="120"
        y="272"
        textAnchor="middle"
        fontSize="9"
        fontWeight="600"
        letterSpacing="1.5"
        className="fill-ink-500 dark:fill-ink-300"
      >
        CharityTooling.com
      </text>
    </svg>
  );
}

const LINES: { label: string; figure: string; percent: number; ours?: boolean }[] = [
  {
    label: 'Charity Navigator\'s "give with confidence" threshold',
    figure: '70%',
    percent: 70,
  },
  { label: 'The average US nonprofit', figure: 'near 75%', percent: 75 },
  { label: 'Our line', figure: '95%', percent: 95, ours: true },
];

function Standard() {
  return (
    <section
      id="standard"
      className="scroll-mt-14 bg-white dark:bg-ink-900 border-y border-ink-100 dark:border-ink-800"
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid gap-10 sm:grid-cols-2 sm:items-center sm:gap-12">
          <div className="text-center">
            <p className="text-7xl sm:text-8xl font-bold tracking-tight text-accent leading-none">
              95%+
            </p>
            <p className="mt-3 text-base sm:text-lg font-medium text-ink-700 dark:text-ink-200">
              of every dollar to programs
            </p>
          </div>
          <div>
            <ul className="space-y-4">
              {LINES.map((line) => (
                <li key={line.label}>
                  <div className="flex items-baseline justify-between gap-4 text-sm">
                    <span
                      className={
                        line.ours
                          ? 'font-semibold'
                          : 'text-ink-600 dark:text-ink-300'
                      }
                    >
                      {line.label}
                    </span>
                    <span
                      className={`shrink-0 font-semibold tabular-nums ${
                        line.ours ? 'text-accent' : ''
                      }`}
                    >
                      {line.figure}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-1.5 h-3 rounded-full bg-ink-100 dark:bg-ink-800"
                  >
                    <div
                      className={`h-3 rounded-full ${
                        line.ours ? 'bg-accent' : 'bg-ink-300 dark:bg-ink-600'
                      }`}
                      style={{ width: `${line.percent}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-ink-500 dark:text-ink-400">
              The IRS doesn't set one.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// One row of a small picture: a label and its figure.
function Figure({ label, figure }: { label: string; figure: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span>{label}</span>
      <span className="shrink-0 tabular-nums">{figure}</span>
    </div>
  );
}

function Tick({ ok = true }: { ok?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`h-4 w-4 shrink-0 ${ok ? 'text-accent' : 'text-red-600 dark:text-red-400'}`}
      aria-hidden="true"
    >
      {ok ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <path d="M6 6l12 12M18 6L6 18" />}
    </svg>
  );
}

function Picture({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[10.5rem] flex-col rounded-xl bg-ink-50 p-3 text-xs text-ink-700 dark:bg-ink-950 dark:text-ink-200">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
          {heading}
        </span>
        <SampleTag />
      </div>
      <div className="mt-3 flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function Form990Picture() {
  return (
    <Picture heading="Form 990">
      <div className="space-y-1.5">
        <Figure label="Program services expenses" figure="$482,500" />
        <Figure label="÷ Total functional expenses" figure="$500,000" />
      </div>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-ink-200 pt-3 dark:border-ink-800">
        <span className="flex items-center gap-1.5 font-medium">
          <Tick />
          95% or higher
        </span>
        <span className="text-xl font-bold tabular-nums text-accent">96.5%</span>
      </div>
    </Picture>
  );
}

function BooksPicture() {
  return (
    <Picture heading="No Form 990 yet">
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5">
          <Tick />
          Current books presented to us
        </div>
        <div className="flex items-center gap-1.5">
          <Tick />
          Attestation signed
        </div>
      </div>
      <div className="mt-auto border-t border-ink-200 pt-3 dark:border-ink-800">
        <div className="italic text-ink-600 dark:text-ink-300">
          "Our first 990 will land above 95%."
        </div>
        <svg
          viewBox="0 0 150 20"
          className="mt-1 h-5 w-28 text-ink-700 dark:text-ink-200"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 14 q10 -14 22 0 t22 0 t22 0 t22 0 t22 0" />
        </svg>
      </div>
    </Picture>
  );
}

const YEARS: { year: string; figure: string; ok: boolean }[] = [
  { year: 'Year 1', figure: '96.5%', ok: true },
  { year: 'Year 2', figure: '95.4%', ok: true },
  { year: 'Year 3', figure: '93.8%', ok: false },
];

function YearsPicture() {
  return (
    <Picture heading="Each new Form 990">
      <div className="space-y-1.5">
        {YEARS.map((y) => (
          <div key={y.year} className="flex items-center gap-1.5">
            <Tick ok={y.ok} />
            <span className="flex-1">{y.year}</span>
            <span className="tabular-nums">{y.figure}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto border-t border-ink-200 pt-3 font-medium text-red-600 dark:border-ink-800 dark:text-red-400">
        Below 95%: access lost
      </div>
    </Picture>
  );
}

const PILLARS: { title: string; body: string; picture: JSX.Element }[] = [
  {
    title: 'Public IRS Form 990 check',
    body: 'Every active charity submitted their most recent Form 990.',
    picture: <Form990Picture />,
  },
  {
    title: 'Books audit for new charities',
    body: 'Younger than 12 months from incorporation, so no 990 yet.',
    picture: <BooksPicture />,
  },
  {
    title: 'Annual re-verification',
    body: 'When the next 990 hits the IRS or ProPublica, we re-check. Charities that slipped below 95% lose access.',
    picture: <YearsPicture />,
  },
];

const VERIFY_LINKS: { title: string; host: string; href: string; body: string }[] = [
  {
    title: 'IRS Tax Exempt Search',
    host: 'apps.irs.gov',
    href: 'https://apps.irs.gov/app/eos/',
    body: 'Determination letter and recent filings.',
  },
  {
    title: 'ProPublica Nonprofit Explorer',
    host: 'projects.propublica.org',
    href: 'https://projects.propublica.org/nonprofits/',
    body: 'Form 990 PDFs back to 2001, with line-item program spending.',
  },
];

function HowWeVerify() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20">
      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
        How we verify charities
      </h2>
      <ul className="mt-8 grid gap-4 md:grid-cols-3">
        {PILLARS.map((p) => (
          <li key={p.title} className="card flex flex-col gap-4">
            {p.picture}
            <div>
              <h3 className="font-semibold">{p.title}</h3>
              <p className="mt-1 text-sm text-ink-600 dark:text-ink-300 leading-relaxed">
                {p.body}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <h3 className="mt-12 text-lg font-semibold">Verify a charity yourself</h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {VERIFY_LINKS.map((link) => (
          <a
            key={link.href}
            href={link.href}
            target="_blank"
            rel="noreferrer"
            className="card flex items-start gap-3 hover:border-accent dark:hover:border-accent transition-colors"
          >
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{link.title}</div>
              <div className="mt-0.5 text-xs text-ink-500 dark:text-ink-400">{link.host}</div>
              <div className="mt-2 text-sm text-ink-600 dark:text-ink-300 leading-relaxed">
                {link.body}
              </div>
            </div>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="mt-0.5 h-5 w-5 shrink-0 text-accent"
              aria-hidden="true"
            >
              <path d="M8 16L16 8" />
              <path d="M9 8h7v7" />
            </svg>
          </a>
        ))}
      </div>
    </section>
  );
}

const DONOR_BULLETS = [
  "The charity's spreadsheet and mailbox for calls, emails, and follow-ups.",
  "We generated your tax receipt PDF on the charity's behalf.",
  "We don't sell donor data. Each charity owns its own ledger.",
  'Free for a charity until it gets over a certain size.',
];

const ACTIONS: { label: string; icon: JSX.Element }[] = [
  {
    label: 'Call',
    icon: (
      <path d="M5 4h3l2 5-2 1a11 11 0 0 0 6 6l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    ),
  },
  {
    label: 'Email',
    icon: (
      <>
        <path d="M4 6h16v12H4Z" />
        <path d="M4 7l8 6 8-6" />
      </>
    ),
  },
  {
    label: 'Follow-up',
    icon: (
      <>
        <path d="M5 6h14v14H5Z" />
        <path d="M5 10h14M9 3v4M15 3v4" />
      </>
    ),
  },
];

const HISTORY: { what: string; when: string }[] = [
  { what: 'Receipt emailed, $250.00', when: 'Mar 3' },
  { what: 'Called, left a message', when: 'Feb 20' },
  { what: 'Emailed', when: 'Feb 12' },
];

// A donor's record as the charity sees it, drawn from made-up rows.
function LedgerPicture() {
  return (
    <div className="mx-auto w-full max-w-xs rounded-3xl border border-ink-200 bg-ink-50 p-3 shadow-md dark:border-ink-700 dark:bg-ink-950">
      <div className="card">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-semibold">Sample Family Fund</div>
            <div className="text-xs text-ink-500 dark:text-ink-400">Follow-up due Friday</div>
          </div>
          <SampleTag />
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {ACTIONS.map((a) => (
            <div
              key={a.label}
              className="flex flex-col items-center gap-1 rounded-xl bg-accent/10 py-2 text-xs font-medium text-accent dark:bg-accent/20"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                {a.icon}
              </svg>
              {a.label}
            </div>
          ))}
        </div>
      </div>
      <div className="card mt-2">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-500 dark:text-ink-400">
          History
        </div>
        <ul className="mt-2 space-y-2 text-xs text-ink-700 dark:text-ink-200">
          {HISTORY.map((h) => (
            <li key={h.what} className="flex items-baseline justify-between gap-3">
              <span>{h.what}</span>
              <span className="shrink-0 text-ink-500 dark:text-ink-400">{h.when}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function WhatItIs() {
  return (
    <section className="bg-white dark:bg-ink-900 border-y border-ink-100 dark:border-ink-800">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid gap-10 md:grid-cols-2 md:items-center md:gap-12">
          <div>
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
              What is CharityTooling?
            </h2>
            <ul className="mt-6 space-y-4">
              {DONOR_BULLETS.map((line) => (
                <li
                  key={line}
                  className="flex gap-3 text-ink-700 dark:text-ink-200 leading-relaxed"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <LedgerPicture />
        </div>
      </div>
    </section>
  );
}

function Questions() {
  return (
    <section className="mx-auto max-w-5xl px-4 sm:px-6 py-14 sm:py-20">
      <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">Have a question?</h2>
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <div className="card">
          <h3 className="font-semibold">Your donation, receipt, or unsubscribing</h3>
          <p className="mt-2 text-sm text-ink-600 dark:text-ink-300 leading-relaxed">
            Reply to the email you received, or contact the charity. We don't manage donor
            preferences or intervene in their donor relationships.
          </p>
        </div>
        <div className="card">
          <h3 className="font-semibold">
            CharityTooling, the 95% policy, or a charity you think shouldn't be on our
            roster
          </h3>
          <p className="mt-2 text-sm text-ink-600 dark:text-ink-300 leading-relaxed">
            Write to{' '}
            <a
              href={CONTACT_MAILTO}
              className="text-accent hover:text-accent-hover underline-offset-2 hover:underline"
            >
              admin@charitytooling.com
            </a>
            . We read everything and reply within a day or two.
          </p>
        </div>
      </div>
      <p className="mt-12 text-center text-xl sm:text-2xl font-semibold tracking-tight">
        Most CRM tools will take any client with a credit card. We won't.
      </p>
      <p className="mt-2 text-center text-sm text-ink-500 dark:text-ink-400">
        Built by a small team.
      </p>
    </section>
  );
}
