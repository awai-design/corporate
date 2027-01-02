// トップページの文章（英語）
// ※仮: すべて Claude の下書き。Kota さんの確認がまだ
// 日本語（ja.ts）と同じ名前・同じ数で書く。足りないとビルドが止まる（index.ts）。
// 直訳ではなく、英語で読んで自然な言い方にしている。
import type { Text } from './ja';

export const en: Text = {
  meta: {
    title: 'Awai Inc.',
  },

  header: {
    logo: 'Awai',
    menuLabel: 'Main menu',
    nav: [
      { label: 'Services & Pricing', note: 'Plans and what you keep' },
      { label: 'New here?', note: 'How it works, costs, FAQ' },
      { label: 'About', note: 'Our name and who runs Awai' },
    ],
    contact: 'Contact',
    contactOther: 'Other inquiries',
    cta: 'Talk to us for free',
    ctaNote: '30 min online',
    menuOpen: 'Menu',
    menuClose: 'Close',
    languageLabel: 'Language',
  },

  firstView: {
    heading: ['Design that', 'makes your team’s', 'work lighter.'],
    lead: 'Documents, handoffs to developers, prototypes. We step into the fuzzy problems in between and give them a shape, so your team can move ahead with confidence.',
    cta: 'First Session (free, 30 min)',
    link: 'See our services',
  },

  film: {
    problemsLabel: 'Problems',
    problemsHeading: [['Do any of'], ['these sound'], ['familiar?']],
    changesLabel: 'What changes',
    changesHeading: [['With a system in place,', 'things change.']],
    items: [
      {
        word: 'Documents',
        problem: ['Every one takes time,', 'and the message', 'still gets lost.'],
        result: ['Clear and consistent,', 'whoever makes them.'],
        method: ['How: rules, templates'],
      },
      {
        word: 'Handoffs',
        problem: ['Too much rework, and', 'developers are left', 'waiting for design.'],
        result: ['Everyone speaks the same language,', 'and no one has to wait.'],
        method: ['How: components, guidelines, AI workflows'],
      },
      {
        word: 'Prototypes',
        problem: ['It takes too long to make', 'something you can test.'],
        result: ['Have an idea,', 'and test it right away.'],
        method: ['How: AI workflows'],
      },
    ],
  },

  system: {
    label: 'Building the system',
    heading: [['How we get there:'], ['a design system.']],
    nodes: [
      { title: 'Rules', description: ['Shared agreements', 'for quick decisions'] },
      { title: 'Figma templates', description: ['Everyone starts from', 'the same base'] },
      { title: 'In-house guidelines', description: ['Share the thinking', 'behind the design'] },
      { title: 'AI workflows', description: ['Try faster,', 'fix faster'] },
    ],
    note: ['We also take on UI, web', 'and branding projects.'],
  },

  plans: {
    label: 'How we work together',
    heading: ['Start small.', 'Add only what you need.'],
    deliverableLabel: 'What you keep',
    items: [
      {
        tag: 'Free, 30 min',
        title: [['01 First Session']],
        outcome: ['See what the real problem is'],
        deliverable: ['Session notes', '(the problems, sorted, and a direction for solving them)'],
      },
      {
        tag: '2 weeks',
        title: [['02 Design Audit']],
        outcome: ['See what to solve, how, and in what order'],
        deliverable: ['Audit report and a rough estimate'],
      },
      {
        tag: 'Monthly, from 1 month',
        title: [['03 System Partnership']],
        outcome: ['We build the rules and templates,', 'and stay until your team can use them'],
        deliverable: ['Rules, templates,', 'guidelines, AI workflows, etc.'],
      },
    ],
    review: { title: '04 Review', text: ['Use it, then fix', 'what doesn’t fit, together'] },
    singleLabel: 'One-off projects',
    single: ['Simple websites /', 'UI, web and branding projects'],
    links: ['See a sample audit report', 'See services & pricing'],
  },

  about: {
    heading: ['The person', 'you talk to is', 'the person', 'who makes it.'],
    label: 'About Awai',
    body: 'The person who hears your problem is the one who designs the answer and builds it. Nothing gets lost along the way, so we can move at the pace of a small team.',
    name: 'Awai is a Japanese word for the space in between. We chose it because we step in between things that are still fuzzy and give them a shape.',
    // ※要確認: 「代表」の英語の肩書き
    person: 'Kota Oda, CEO',
  },

  works: {
    label: 'Our own work',
    heading: [['Systems and insights', 'we built ourselves']],
    note: 'We will add client work here as we receive permission to publish it.',
    listLabel: 'Our own work (scrolls sideways)',
    items: [
      {
        meta: 'Self-initiated | awai-os',
        title: 'An AI and operations system that runs a one-person company',
        description: 'A way of working, built up from skills and good examples.',
      },
      {
        meta: 'Self-initiated | design-research',
        title: 'A system that gathers design insights every week, automatically',
        description: 'Looks into five fields each week and sums them up in concept diagrams.',
      },
      {
        meta: 'Self-initiated | Sample audit report',
        title: 'What you keep from our service',
        description: 'A sample that uses Awai itself as the subject.',
      },
      {
        meta: 'Self-initiated | How this site is built',
        title: 'The rules for color, type and components on this site',
        description: 'A proposal to show the site itself as a piece of work.',
      },
    ],
  },

  faq: {
    label: 'FAQ',
    heading: ['Common', 'questions'],
    link: 'New here?',
    items: [
      {
        question: 'Can we work with you if we have no designer?',
        answer:
          'Yes. Most of the teams we work with have few designers, or none. We hand over rules, templates and other tools in a form your own people can keep using.',
      },
      {
        question: 'Can we talk to you before we know what to ask for?',
        answer:
          'Yes. You can come to us with “our documents are hard to read” or “we don’t know where to start.” In the First Session (free, 30 min) we sort out the problems together. Afterwards, we send you session notes with a direction for solving them.',
      },
      {
        question: 'How much does it cost?',
        answer:
          'It depends on what you need and how much of it. We can adjust the scope to fit your budget, so feel free to talk to us before you have a figure in mind.',
      },
    ],
  },

  finalCta: {
    heading: ['Let’s start with', 'a 30-minute talk.'],
    cta: 'First Session (free, 30 min)',
    mail: 'By email: ',
    // ※要確認: 英語での相談や打ち合わせを受けるか。受けるなら、この一文を消す（'' にする）
    note: 'Please note that sessions are held in Japanese.',
  },

  footer: {
    logo: 'Awai',
    company: 'Awai Inc. | Ota City, Tokyo',
    menuLabel: 'Footer menu',
    links: ['Services & Pricing', 'New here?', 'About', 'Contact', 'GitHub', 'Privacy Policy'],
  },
};
