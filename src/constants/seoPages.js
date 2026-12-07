// Public, indexable landing pages. Each one is rendered by <SeoPage /> in the app AND pre-rendered to
// static HTML at build time (scripts/prerender-seo.mjs) so search engines and AI crawlers get the real
// content without running JavaScript. Plain ESM on purpose: Node imports this file directly.
//
// Keep titles <= ~60 characters and descriptions <= ~155 so Google shows them in full.

export const SITE = 'https://www.campusbull.com'

export const SEO_PAGES = [
  {
    slug: 'neet-ug-counselling',
    title: 'NEET UG Counselling 2026: MCC, State Quota & Choice Filling | Campus Bull',
    description: 'NEET UG counselling guide for MBBS, BDS and AYUSH: MCC AIQ, state quota, management and NRI quota, rounds, documents, rank and college predictor.',
    h1: 'NEET UG Counselling: MCC, State Quota, Management & NRI Quota',
    intro: 'Everything a NEET UG aspirant needs after the result: how MCC and state counselling work, which seats you are eligible for, how to fill choices across rounds, and which colleges your rank can realistically get.',
    sections: [
      { h2: 'What you can do on Campus Bull for NEET UG counselling', points: [
        'Estimate your All India Rank from your NEET UG score with the rank predictor.',
        'Match your rank and category to MBBS, BDS and AYUSH colleges with the college predictor.',
        'Follow the counselling guide for MCC AIQ and state quota rounds: registration, choice filling, allotment, reporting.',
        'Get one-to-one help with choice filling, documents and management or NRI quota seats from our counsellors.',
        'Ask questions in the community Q&A and get answers from verified experts.',
      ] },
      { h2: 'NEET UG counselling types in India', points: [
        'MCC AIQ: 15% of seats in government medical colleges, plus AIIMS, JIPMER, ESIC, AFMC, deemed and central universities.',
        'State quota: the remaining 85% of government seats, run by each state authority for domicile candidates.',
        'Management quota and NRI quota: private and deemed college seats filled through college-level or state processes.',
        'AYUSH counselling (BAMS, BHMS, BUMS and others) through AACCC and state authorities.',
        'Rounds: Round 1, Round 2, Mop-Up and Stray Vacancy. Many good seats open in the later rounds.',
      ] },
    ],
    faqs: [
      { q: 'How does NEET UG counselling work?', a: 'You register on the MCC site (and on your state site for state quota), pay the fees, fill and lock your college choices, wait for seat allotment, then accept, upgrade or exit and report to the college. MCC runs Round 1, Round 2, Mop-Up and Stray Vacancy rounds.' },
      { q: 'What is the difference between MCC and state counselling?', a: 'MCC fills the 15% All India Quota seats in government colleges and all seats in AIIMS, JIPMER and deemed and central universities. States fill the other 85% of government college seats, usually only for candidates who hold that state\'s domicile.' },
      { q: 'Can I get a government MBBS seat with my NEET rank?', a: 'It depends on your category, state and the year\'s cut-offs. Use the Campus Bull college predictor with your rank and category to see which colleges were realistic in earlier years.' },
    ],
    related: ['neet-rank-predictor', 'neet-college-predictor', 'neet-ug-mock-test', 'neet-pg-counselling'],
  },
  {
    slug: 'neet-pg-counselling',
    title: 'NEET PG Counselling 2026: MCC, State Quota, MD/MS Seats | Campus Bull',
    description: 'NEET PG counselling guide for MD, MS and diploma seats: MCC AIQ, state quota, deemed universities, speciality and college selection, bond and fee details.',
    h1: 'NEET PG Counselling: MD, MS & Diploma Seat Guidance',
    intro: 'Choosing a speciality and college is the hardest part of NEET PG. Campus Bull helps you shortlist colleges and specialities by rank and category, understand bond and fee trade-offs, and fill choices across counselling rounds.',
    sections: [
      { h2: 'NEET PG counselling support', points: [
        'PG college predictor: speciality-wise closing ranks for MCC AIQ and state quota.',
        'Seat matrix, fee and bond information to compare options before you lock choices.',
        'Alerts and guidance for NBEMS results, MCC schedules and state PG counselling.',
        'One-to-one counselling to shortlist specialities and colleges by rank, category and budget.',
        'Choice-filling help across Round 1, Round 2, Mop-Up and Stray Vacancy rounds.',
      ] },
      { h2: 'How NEET PG seats are filled', points: [
        'MCC conducts counselling for the All India Quota (50% of government seats) and central institutes, deemed universities and ESIC seats.',
        'State authorities fill the remaining state quota seats, usually with domicile rules.',
        'Management, NRI and deemed-university seats follow their own processes and fee structures.',
        'Specialities in demand close at much higher ranks, so a realistic ranked list matters.',
      ] },
    ],
    faqs: [
      { q: 'Who conducts NEET PG counselling?', a: 'MCC conducts All India Quota counselling for 50% of government PG seats and for central and deemed institutions. State authorities conduct counselling for the state quota seats.' },
      { q: 'How do I choose a speciality and college in NEET PG?', a: 'Start from your rank and category, check previous closing ranks by speciality and college, then compare seat availability, fees, bond and stipend. Campus Bull\'s PG tools and counsellors help you build a ranked choice list.' },
      { q: 'Does Campus Bull have NEET PG practice tests?', a: 'Yes. NEET PG previous year papers are available as timed computer-based tests. See the NEET PG mock test page.' },
    ],
    related: ['neet-pg-mock-test', 'neet-ug-counselling', 'neet-cbt-mock-test'],
  },
  {
    slug: 'neet-ug-mock-test',
    title: 'NEET UG Mock Test Online: PYQ Papers 2021-2025 in CBT Mode',
    description: 'Attempt NEET UG previous year papers 2021 to 2025 as timed computer-based (CBT) mock tests with question palette, mark for review, auto-grading and analysis.',
    h1: 'NEET UG Mock Test: Previous Year Papers in CBT Mode',
    intro: 'Practise with real NEET UG question papers in a computer-based test interface: countdown timer, subject-wise sections, question palette and mark for review, followed by automatic grading.',
    sections: [
      { h2: 'NEET UG papers available as CBT tests', points: [
        'NEET UG 2021, 2022, 2023, 2024 and 2025 question papers.',
        'Physics, Chemistry and Biology (Botany and Zoology) in the exam order.',
        'Marking scheme of +4 for a correct answer and -1 for a wrong one, with your score and answers reviewed after you submit.',
        'Most questions are typed text so they are easy to read on a phone; questions with chemical structures, tables or diagrams are shown as images.',
      ] },
      { h2: 'Why practise in CBT mode', points: [
        'NEET UG is a timed exam, so practising against a countdown builds pacing.',
        'The question palette shows what you have answered, skipped and marked for review.',
        'Auto-grading and subject-wise results show where you are losing marks.',
        'Works on mobile and desktop.',
      ] },
    ],
    faqs: [
      { q: 'Are these real NEET UG question papers?', a: 'Yes, they are previous year NEET UG papers with the answer key as published. A few questions with a disputed or missing key are left ungraded and marked as such.' },
      { q: 'How do I start a NEET UG mock test?', a: 'Create a free Campus Bull account, open Mock Tests from the dashboard and pick a year. The test opens in a computer-based interface with a timer.' },
      { q: 'Do I get the NEET UG paper as a PDF too?', a: 'The question papers page also links the original PDF for each year.' },
    ],
    related: ['neet-cbt-mock-test', 'neet-pg-mock-test', 'neet-rank-predictor', 'neet-ug-counselling'],
  },
  {
    slug: 'neet-pg-mock-test',
    title: 'NEET PG Mock Test Online: Previous Year Papers in CBT Mode',
    description: 'Practise NEET PG previous year papers 2018 to 2024 as timed computer-based (CBT) mock tests with question palette, auto-grading and subject analysis.',
    h1: 'NEET PG Mock Test: Previous Year Papers in CBT Mode',
    intro: 'Take NEET PG previous year papers as timed, computer-based tests with a question palette, mark for review and automatic grading, so exam day feels familiar.',
    sections: [
      { h2: 'NEET PG papers available as CBT tests', points: [
        'NEET PG 2018, 2019, 2020, 2021, 2022, 2023 and 2024 papers.',
        'Multiple-choice questions across all PG subjects, graded against the answer key where one is available.',
        'Images, clinical photographs and figures are included with the questions that use them.',
        'These papers are memory-based or unofficial compilations because the exam is not published officially, so a few answers may differ from other sources.',
      ] },
      { h2: 'What you get in each test', points: [
        'Countdown timer, question palette and mark for review in a computer-based interface.',
        'Instant score, correct and wrong answers, and a review of every question.',
        'Mobile friendly, so you can practise anywhere.',
      ] },
    ],
    faqs: [
      { q: 'Which NEET PG papers can I practise?', a: 'NEET PG 2018 to 2024 are available as timed tests. The 2025 paper is listed for reference without an answer key.' },
      { q: 'Are the NEET PG papers official?', a: 'NEET PG papers are not officially released, so these are memory-based compilations. Treat the answer key as a practice guide.' },
      { q: 'Is it free?', a: 'The papers are available with a free account: sign up and choose NEET PG as your course level. Premium counselling services are separate.' },
    ],
    related: ['neet-cbt-mock-test', 'neet-ug-mock-test', 'neet-pg-counselling'],
  },
  {
    slug: 'neet-cbt-mock-test',
    title: 'NEET CBT Mode Mock Test: UG & PG Computer-Based Practice',
    description: 'NEET CBT mock tests for UG and PG: timed computer-based interface, question palette, mark for review, auto-grading and previous year papers on mobile and desktop.',
    h1: 'NEET CBT Mode Mock Tests for UG and PG',
    intro: 'Computer-based testing (CBT) is how competitive medical exams are delivered, and practising on the same kind of interface helps you manage time and avoid silly mistakes. Campus Bull offers NEET UG and NEET PG previous year papers in a CBT-style test window.',
    sections: [
      { h2: 'CBT features', points: [
        'Countdown timer for the whole paper.',
        'Question palette showing answered, not answered and marked-for-review questions.',
        'Subject-wise sections and quick navigation between questions.',
        'Automatic grading with a result you can review question by question.',
      ] },
      { h2: 'Choose your test', points: [
        'NEET UG mock tests: previous year papers 2021 to 2025.',
        'NEET PG mock tests: previous year papers 2018 to 2024.',
      ] },
    ],
    faqs: [
      { q: 'What is a CBT mock test?', a: 'A computer-based test is an exam taken on a screen with an on-screen timer and question palette, as opposed to pen and paper. A CBT mock test lets you practise in that format.' },
      { q: 'Can I take the CBT test on my phone?', a: 'Yes. The interface is responsive and works on phones, tablets and desktops.' },
    ],
    related: ['neet-ug-mock-test', 'neet-pg-mock-test', 'neet-rank-predictor'],
  },
  {
    slug: 'neet-rank-predictor',
    title: 'NEET Rank Predictor 2026: Marks to AIR Estimate | Campus Bull',
    description: 'Free NEET UG rank predictor: enter your score and category to estimate your All India Rank, then see which MBBS and BDS colleges your rank can get.',
    h1: 'NEET Rank Predictor: Estimate Your All India Rank from Marks',
    intro: 'Enter your NEET UG score and category and get an estimated rank range, based on previous years\' data. It is an estimate, not an official result, but it gives you a starting point for planning counselling.',
    sections: [
      { h2: 'How to use it', points: [
        'Sign up for a free account and open Rank Predictor from the dashboard.',
        'Enter your NEET UG score out of 720 and your category.',
        'Use the estimated rank in the college predictor to see matching colleges.',
      ] },
    ],
    faqs: [
      { q: 'How accurate is a NEET rank predictor?', a: 'It is an estimate based on earlier years\' marks-versus-rank data. Real ranks depend on the paper\'s difficulty and the number of candidates, so use the result as a guide.' },
    ],
    related: ['neet-college-predictor', 'neet-ug-counselling', 'neet-ug-mock-test'],
  },
  {
    slug: 'neet-college-predictor',
    title: 'NEET College Predictor 2026: MBBS, BDS & PG Colleges by Rank',
    description: 'NEET college predictor for UG and PG: match your rank, category and state to MBBS, BDS and MD/MS colleges using previous years\' counselling cut-offs.',
    h1: 'NEET College Predictor: Find Colleges for Your Rank',
    intro: 'Enter your rank, category and state to see which colleges were realistic in earlier counselling rounds. UG and PG each have a predictor with the relevant quotas and branches.',
    sections: [
      { h2: 'What the predictor covers', points: [
        'UG: MBBS and BDS colleges across MCC AIQ and state quota counselling.',
        'PG: speciality-wise closing ranks for MD, MS and DNB seats, included with the PG packages.',
        'Filter by category, quota and state, and see the previous round cut-offs.',
        'Use it alongside the counselling guide to build a ranked choice list.',
      ] },
    ],
    faqs: [
      { q: 'Is the college predictor based on real cut-offs?', a: 'It uses previous years\' counselling closing ranks. Cut-offs change every year, so treat results as likely, not guaranteed.' },
    ],
    related: ['neet-rank-predictor', 'neet-ug-counselling', 'neet-pg-counselling'],
  },
]

export const seoPageBySlug = Object.fromEntries(SEO_PAGES.map(p => [p.slug, p]))

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Static HTML for the page body, written into <div id="root"> by the prerender script. React replaces it on load.
export const renderSeoBodyHtml = (page) => `
<main style="max-width:860px;margin:0 auto;padding:32px 20px;font-family:Inter,system-ui,sans-serif;line-height:1.6">
<nav><a href="/">Campus Bull</a></nav>
<h1>${esc(page.h1)}</h1>
<p>${esc(page.intro)}</p>
${page.sections.map(s => `<h2>${esc(s.h2)}</h2><ul>${s.points.map(p => `<li>${esc(p)}</li>`).join('')}</ul>`).join('\n')}
<h2>Frequently asked questions</h2>
${page.faqs.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join('\n')}
<h2>Explore more</h2>
<ul>${page.related.map(r => `<li><a href="/${r}">${esc(seoPageBySlug[r].h1)}</a></li>`).join('')}</ul>
<p><a href="/login">Create a free account to get started</a></p>
</main>`

export const faqJsonLd = (page) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: page.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
})

export const breadcrumbJsonLd = (page) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Campus Bull', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: page.h1, item: `${SITE}/${page.slug}` },
  ],
})
