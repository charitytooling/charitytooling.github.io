// The standard set (to-do card #8, step 4): the questions a donor-advised
// fund sponsor asks, a call script, and one email, worded so that they are
// true of any charity. Everything particular to a charity is a field, filled
// from that charity's facts when shown. No charity's details live here.
//
// "Add the standard set" on a charity's page copies what the charity does
// not have yet. After that the charity owns its copy: a later change to this
// file does not reach a charity that already has an entry.

import type { Database } from '@/lib/database.types';

type TemplateKind = Database['public']['Tables']['email_templates']['Row']['kind'];

export interface StarterFaq {
  question: string;
  answer: string;
}

// In the order a rep should find them, top to bottom.
export const STARTER_FAQ: StarterFaq[] = [
  {
    question: 'What does the charity do?',
    answer: '{{charity.what_we_do}}',
  },
  {
    question: 'Who do you serve, and where?',
    answer:
      'We serve {{charity.who_we_serve}}, {{charity.where_we_serve}}.\n\nIf you only fund charities in your own region and we do not serve it, I would rather know now than take your time.',
  },
  {
    question: 'Can you give me an example?',
    answer: '{{charity.story_1}}\n\n{{charity.story_2}}',
  },
  {
    question: 'Are you a 501(c)(3)? What is your EIN?',
    // Says no more than every 501(c)(3) can. A private foundation is not a
    // public charity, and a new charity has no Form 990 to offer yet. A
    // charity that wants to say which it is adds that to its own copy.
    answer:
      'Yes. We are a 501(c)(3) organization. Our legal name is {{charity.legal_name}} and our EIN is {{charity.ein}}. You can check us on the IRS Tax Exempt Organization Search under that number, and I can email our IRS determination letter.',
  },
  {
    question: 'How big are you? What is your annual budget?',
    answer:
      'Our most recent IRS filing, for {{charity.form_990_year}}, shows revenue of {{charity.revenue}}, and we helped {{charity.people_helped}} that year.',
  },
  {
    question: 'How much of a donation reaches people?',
    answer:
      '{{charity.program_percent}} of what we receive goes to the work itself, per our most recent IRS filing, for {{charity.form_990_year}}. I can email you the filing.',
  },
  {
    question: 'Who runs the organization?',
    answer:
      '{{charity.next_contact_name}}, our {{charity.next_contact_title}}. I can set up a call or pass on your question today.',
  },
  {
    question: 'What are you asking for?',
    answer:
      'Two things. That your donors can recommend a grant to us from their donor-advised fund, and that we are on whatever list or portal you keep for charities your donors can find. If there is a form for either, tell me where to send it.',
  },
  {
    question: 'Our donors decide where grants go',
    answer:
      'Understood, and that is how it should be. We are not asking you to choose for them. We would like to be easy to find when a donor is looking for a charity like ours. Is there a list, a portal or a newsletter where charities can be seen?',
  },
  {
    question: 'What do you need from us to receive a grant?',
    answer:
      "Very little. Most sponsors only need our legal name and EIN to find us, and a donor's recommendation.\n\nLegal name: {{charity.legal_name}}\nEIN: {{charity.ein}}\nChecks payable to: {{charity.check_payable_to}}\nMail to: {{charity.grant_address}}\nACH: {{charity.ach}}\n\nIf you need a form, a W-9 or our IRS determination letter, tell me where to send it and I will send it today.",
  },
  {
    question: 'Will you send the donor a tax receipt?',
    answer: '{{charity.tax_receipt_answer}}',
  },
  {
    question: 'Do you report back on how a grant was used?',
    answer:
      "Yes. {{charity.reporting_promise}}\n\nWe do not share a person's name or details without their permission.",
  },
  {
    question: 'How did you get this number?',
    answer:
      "From your organization's public filings and website. We contact donor-advised fund sponsors because your donors can recommend grants to charities like ours. If there is a better person or address for this, I will use that instead.",
  },
  {
    question: 'Please do not call us again',
    answer:
      'Of course. I will mark that now, and nobody from {{charity.name}} will call again. Thank you for your time.\n\nAfterwards: archive the sponsor, with this as the note.',
  },
];

// A checklist ticked per sponsor, in the order of a call.
export const STARTER_SCRIPT: string[] = [
  "Before you dial: read the sponsor's record and the last note.",
  'Ask for the person who handles grant recommendations or charity relations.',
  'Add that person under People, with their email and phone.',
  'Say what we do: {{charity.what_we_do}}',
  "Ask where their donors' funds can go: any limits by region, cause or size?",
  'Ask how their donors find charities: a list, a portal, a newsletter?',
  'Ask what they need on file. Our EIN is {{charity.ein}}.',
  "Set Fit on the sponsor's record.",
  'Log a note, with a follow-up and a date.',
];

export interface StarterTemplate {
  kind: TemplateKind;
  name: string;
  subject: string;
  body_md: string;
}

export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    kind: 'follow_up',
    name: 'After a call',
    subject: 'Our details for your files',
    body_md:
      'Hi {{contact.first_name}},\n\nThank you for taking my call today.\n\nAs promised, here are our details for your files:\n\nLegal name: {{charity.legal_name}}\nEIN: {{charity.ein}}\nMailing address for grants: {{charity.grant_address}}\nOur most recent IRS filing: {{charity.form_990_url}}\n\nIn short: {{charity.what_we_do}} {{charity.program_percent}} of what we receive goes to that work.\n\nIf one of your donors would like to recommend a grant, or if there is a list or portal where we should be, I would be glad to send whatever you need.\n\nThank you,\n{{rep.signature}}',
  },
];

// Two pieces of wording are the same entry when they read the same, whatever
// the capitals, the spacing or the last full stop or question mark.
export function sameWording(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim().replace(/[.?!]+$/, '');
  return norm(a) === norm(b);
}

export interface StarterPlan {
  faq: { add: StarterFaq[]; kept: StarterFaq[] };
  script: { add: string[]; kept: string[] };
  templates: { add: StarterTemplate[]; kept: StarterTemplate[] };
}

// What the standard set would add to a charity, and what it already has.
// A question the charity has, matched on its wording, is left exactly as it
// is. So is a script step with the same words and a template with the same
// name. Nothing is ever changed or deleted.
export function planStarterSet(have: { questions: string[]; steps: string[]; templateNames: string[] }): StarterPlan {
  const split = <T,>(items: T[], text: (item: T) => string, existing: string[]) => ({
    add: items.filter((i) => !existing.some((e) => sameWording(e, text(i)))),
    kept: items.filter((i) => existing.some((e) => sameWording(e, text(i)))),
  });
  return {
    faq: split(STARTER_FAQ, (f) => f.question, have.questions),
    script: split(STARTER_SCRIPT, (s) => s, have.steps),
    templates: split(STARTER_TEMPLATES, (t) => t.name, have.templateNames),
  };
}

// The FAQ lists the newest entry first, and rows inserted together share one
// time, so their order would not be kept. Each question gets its own time, a
// second apart, the first question the latest.
export function faqTimes(count: number, now: Date = new Date()): string[] {
  return Array.from({ length: count }, (_, i) => new Date(now.getTime() - i * 1000).toISOString());
}
