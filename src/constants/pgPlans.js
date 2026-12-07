// NEET PG packages. Set `price` (a display string such as '₹20,000') when pricing is final.
// While `price` is null the page shows "Price coming soon" and routes buyers to a WhatsApp enquiry.
export const PG_PLANS = [
  {
    key: 'pg-pro',
    shortName: 'PG Pro',
    name: 'PG Pro Subscription',
    price: null,
    gst: '+ GST',
    tagline: 'Complete guidance for NEET PG counselling through MCC and state quotas — predictor, cut-offs, alerts and choice-filling support.',
    accent: 'var(--secondary)',
    badge: 'Most Popular',
    highlights: [
      'PG College Predictor — MCC AIQ, state quota, DNB and AFMS cut-offs by speciality',
      'Branch-wise closing ranks, seat matrix, fees and bond details',
      'Instant MCC, NBEMS and state counselling alerts — Email, WhatsApp, SMS & Calls',
      '1-on-1 counselling to shortlist colleges and specialities',
      'Choice-filling support across all rounds (R1, R2, Mop-Up, Stray)',
    ],
    sections: [
      { title: 'PG Predictor & Analysis', items: ['PG College Predictor access', 'Speciality-wise closing-rank analysis for 2023–24', 'Percentile and rank estimation support', 'Seat matrix, fee and bond information'] },
      { title: 'Exam & Counselling Updates', items: ['NBEMS result and scorecard updates', 'MCC schedule and round notifications', 'State PG counselling schedules', 'Alerts via Email, WhatsApp, SMS and Calls'] },
      { title: 'Personalized Counselling', items: ['One-on-one counselling with an expert', 'Speciality and college shortlisting based on rank, category and budget', 'Guidance on bond, stipend and fee trade-offs'] },
      { title: 'Counselling Round Assistance', items: ['Choice-filling support for Round 1', 'Choice-filling support for Round 2', 'Mop-Up Round guidance', 'Stray Vacancy Round updates and guidance'] },
      { title: 'Student Assistance', items: ['Dedicated chat support', 'Document checklist and verification guidance'] },
    ],
  },
  {
    key: 'pg-elite',
    shortName: 'PG Elite',
    name: 'PG Elite Subscription',
    price: null,
    gst: '+ GST',
    tagline: 'End-to-end admission management for PG seats in the management, NRI and deemed-university quotas.',
    accent: 'var(--primary)',
    badge: 'White-Glove',
    highlights: [
      'Everything in PG Pro, plus full end-to-end admission management',
      'Real-time tracking of management, NRI and deemed-university PG seats',
      'Direct coordination with authorized college admission teams',
      'A dedicated personal admission consultant',
      'Strategic seat-securing assistance for your preferred specialities',
    ],
    sections: [
      { note: 'Everything included in the PG Pro Subscription, plus:' },
      { title: 'End-to-End Admission Execution', items: ['Complete admission management from counselling to final seat confirmation', 'Personalized strategy based on your rank, category and speciality preference', 'Continuous monitoring of seat availability across target colleges'] },
      { title: 'Management, NRI & Deemed Seat Support', items: ['Real-time tracking of management quota PG seats', 'Real-time tracking of NRI quota PG seats', 'Deemed-university counselling guidance', 'Stray Vacancy and extended round monitoring'] },
      { title: 'Direct College Coordination', items: ['Connection with authorized college admission teams', 'Assistance with follow-ups with colleges', 'Guidance on fee structures, documentation and timelines'] },
      { title: 'Dedicated Admission Consultant', items: ['Personal advisor throughout the counselling cycle', 'Fast-track support via call, WhatsApp and email', 'Priority response and counselling sessions'] },
    ],
  },
]
