import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import PaymentScanner from '../components/PaymentScanner'
import WhatsAppIcon from '../components/WhatsAppIcon'
import { openWhatsApp } from '../utils/whatsapp'
import { PG_PLANS } from '../constants/pgPlans'
import { isPg } from '../utils/level'
import './PersonalizedGuide.css'

const PLANS = [
  {
    key: 'pro',
    name: 'Pro Subscription',
    price: '₹25,000',
    gst: '+ GST',
    tagline: 'Comprehensive guidance & support for students seeking admission through merit-based counseling.',
    accent: 'var(--secondary)',
    badge: 'Most Popular',
    highlights: [
      'Instant exam, result & counseling alerts — Email, WhatsApp, SMS & Calls',
      'Mock tests for NEET, JEE, COMEDK, KCET, MAT & CAT',
      '1-on-1 student & parent counseling sessions',
      'College research, cut-offs, seat matrix & predictor tools',
      'Choice-filling support across all rounds (R1, R2, Mop-Up, Stray)',
    ],
    sections: [
      { title: 'Exam & Admission Updates', items: ['Exam date notifications', 'Result announcements and updates', 'Counseling schedule updates', 'Instant alerts via Email, WhatsApp, SMS, and Calls'] },
      { title: 'Mock Test Access', items: ['NEET', 'JEE', 'COMEDK', 'KCET', 'MAT', 'CAT'] },
      { title: 'Personalized Counseling', items: ['One-on-one student counseling', 'Parent counseling sessions', 'Career and college guidance'] },
      { title: 'College Research & Analysis', items: ['Detailed college profiles', 'Cut-off analysis', 'Seat matrix information', 'College predictor and rank predictor tools'] },
      { title: 'Admission Support', items: ['Admission procedure guidance', 'Application filling support (My Guide)', 'Document verification and submission support (My Guide)', 'Minority category admission support'] },
      { title: 'Counseling Round Assistance', items: ['Choice filling support for Round 1', 'Choice filling support for Round 2', 'Mop-Up Round guidance', 'Stray Vacancy Round updates and guidance'] },
      { title: 'Premium Resources', items: ['NRI admission process guidance', 'Management quota admission process guidance', 'List of available Management Quota seats', 'List of available NRI seats'] },
      { title: 'Student Assistance', items: ['Dedicated chat support', 'Personalized admission guidance throughout the counseling process'] },
    ],
  },
  {
    key: 'elite',
    name: 'Elite Subscription',
    price: '₹2,00,000',
    gst: '+ GST',
    tagline: 'Premium end-to-end admission management for students seeking admission through Management Quota or NRI Quota.',
    accent: 'var(--primary)',
    badge: 'White-Glove',
    highlights: [
      'Everything in Pro, plus full end-to-end admission management',
      'Real-time Management & NRI seat tracking',
      'Direct coordination with authorized college admission teams',
      'A dedicated personal admission consultant',
      'Strategic seat-securing assistance for your preferred colleges',
    ],
    sections: [
      { note: 'Everything included in the Pro Subscription, plus:' },
      { title: 'End-to-End Admission Execution', items: ['Complete admission management from counseling to final seat confirmation', 'Personalized admission strategy based on student profile and preferences', 'Continuous monitoring of seat availability across target colleges'] },
      { title: 'Management & NRI Seat Acquisition Support', items: ['Real-time tracking of Management Quota seat availability', 'Real-time tracking of NRI Quota seat availability', 'Stray Vacancy and Extended Mop-Up Round monitoring', 'Priority support during critical admission rounds'] },
      { title: 'Direct College Coordination', items: ['Direct connection with authorized college admission teams', 'Assistance in communication and follow-ups with colleges', 'Guidance on fee structures, documentation, and admission timelines'] },
      { title: 'Dedicated Admission Consultant', items: ['Personal admission advisor throughout the admission cycle', 'Fast-track support via call, WhatsApp, and email', 'Priority response and counseling sessions'] },
      { title: 'College Seat Securing Assistance', items: ['Strategic guidance to maximize chances of securing admission in preferred colleges', 'Personalized recommendations based on rank, budget, category, and seat availability'] },
      { title: 'Ideal For — students seeking admission through', items: ['Management Quota', 'NRI Quota', 'Stray Vacancy Rounds', 'Extended Mop-Up Rounds'] },
    ],
  },
]

export default function PersonalizedGuide() {
  const { user } = useAuth()
  const [detailPlan, setDetailPlan] = useState(null)
  const pg = isPg(user) && user?.role !== 'ADMIN'
  const plans = pg ? PG_PLANS : PLANS
  const priceOf = (plan) => plan.price || 'Price coming soon'
  const anyPriced = plans.some(p => p.price)

  // Opens a prefilled WhatsApp enquiry for a plan. (Named `enquire` so it does not shadow the imported openWhatsApp helper.)
  const enquire = (planKey) => {
    const name  = user?.name  || 'Not provided'
    const email = user?.email || 'Not provided'
    const course = user?.ugOrPg
      ? `${user.ugOrPg} (${user.ugOrPg === 'UG' ? 'MBBS/BDS' : 'MD/MS'})`
      : 'Not provided'

    const messages = {
      'pg-pro': `Hello,\n\nI am interested in the *PG Pro Subscription*. I would like guidance on NEET PG counselling — college and speciality selection, cut-off analysis, seat matrix, and choice filling across rounds.\n\n*My Details:*\nName: ${name}\nEmail: ${email}\nCourse: ${course}\n\nPlease share the pricing details and how I can get started.\n\nThank you.`,
      'pg-elite': `Hello,\n\nI am interested in the *PG Elite Subscription*. I would like end-to-end assistance for securing a PG seat through Management / NRI / Deemed quota, including seat availability, college coordination and admission support.\n\n*My Details:*\nName: ${name}\nEmail: ${email}\nCourse: ${course}\n\nPlease share the process, pricing and how I can proceed.\n\nThank you.`,
      pro: `Hello,\n\nI am interested in the *Pro Subscription*. I would like guidance regarding admissions, counseling, college selection, cut-off analysis, seat matrix, and the complete counseling process.\n\n*My Details:*\nName: ${name}\nEmail: ${email}\nCourse: ${course}\n\nPlease share the next steps, pricing details, and how I can get started.\n\nThank you.`,
      elite: `Hello,\n\nI am interested in the *Elite Subscription*. I would like complete end-to-end assistance for securing admission through Management Quota/NRI Quota, including seat availability, college coordination, and admission support.\n\n*My Details:*\nName: ${name}\nEmail: ${email}\nCourse: ${course}\n\nPlease share the process, eligibility requirements, and how I can proceed.\n\nThank you.`,
    }

    openWhatsApp(messages[planKey] || messages[pg ? 'pg-pro' : 'pro'])
  }

  return (
    <div className="page-container">
      <div className="page-header animate-in">
        <div>
          <p className="section-label">Premium</p>
          <h1 className="page-title">
            <span className="material-icons" style={{ verticalAlign: '-4px', color: 'var(--secondary)', marginRight: '0.4rem' }}>workspace_premium</span>
            {pg ? 'PG Packages' : 'Personalized Guide'}
          </h1>
          <p className="page-subtitle">
            A dedicated team that walks with you from exam updates to final seat confirmation —
            counseling, college research, choice-filling and admission support, end to end.
          </p>
        </div>
      </div>

      {/* Paywall notice */}
      <div className="pg-locked-banner card animate-in">
        <span className="material-icons">lock</span>
        <div>
          <p className="pg-locked-title">This is a premium service</p>
          <p className="pg-locked-sub">Choose a plan below to unlock personalized, one-on-one admission guidance.</p>
        </div>
      </div>

      <div className={`pg-purchase-layout ${anyPriced ? '' : 'pg-no-pay'}`}>
        <div className="pg-plans-wrap">
          {/* Plans side by side */}
          <div className="pg-plans animate-in">
            {plans.map(plan => (
              <div key={plan.key} className={`pg-plan card ${plan.key.endsWith('elite') ? 'pg-plan-elite' : ''}`} style={{ '--accent': plan.accent }}>
                <div className="pg-plan-head">
                  <span className="pg-plan-badge">{plan.badge}</span>
                  <h3 className="pg-plan-name">{plan.name}</h3>
                  <div className="pg-plan-price">
                    {priceOf(plan)} {plan.price && <span className="pg-plan-gst">{plan.gst}</span>}
                  </div>
                  <p className="pg-plan-tagline">{plan.tagline}</p>
                </div>

                <ul className="pg-highlights">
                  {plan.highlights.map((h, i) => (
                    <li key={i}>
                      <span className="material-icons">check_circle</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <div className="pg-plan-actions">
                  <button className="btn-primary" onClick={() => enquire(plan.key)}>
                    <WhatsAppIcon />
                    {plan.price ? `Get ${plan.shortName || (plan.key === 'pro' ? 'Pro' : 'Elite')}` : 'Enquire on WhatsApp'}
                  </button>
                  <button className="btn-secondary" onClick={() => setDetailPlan(plan)}>
                    See full details
                  </button>
                </div>
              </div>
            ))}
          </div>

          <p className="pg-foot-note">
            {anyPriced
              ? 'Prices are exclusive of GST. After payment, share the screenshot with our team on WhatsApp to confirm enrollment and next steps.'
              : 'Pricing for NEET PG packages is being finalised. Tap Enquire on WhatsApp and our team will share the details and enrol you.'}
          </p>
        </div>

        {anyPriced && (
          <aside className="pg-payment-section animate-in">
            <PaymentScanner service={pg ? 'PG Premium Plan' : 'Premium Plan'} note="Campus Bull premium plan payment" />
          </aside>
        )}
      </div>

      {/* Full details modal */}
      {detailPlan && (
        <div className="pg-modal-backdrop" onClick={() => setDetailPlan(null)}>
          <div className="pg-modal" onClick={e => e.stopPropagation()}>
            <button className="pg-modal-close" onClick={() => setDetailPlan(null)} aria-label="Close">
              <span className="material-icons">close</span>
            </button>
            <div className="pg-modal-head" style={{ '--accent': detailPlan.accent }}>
              <span className="pg-plan-badge">{detailPlan.badge}</span>
              <h3 className="pg-plan-name">{detailPlan.name}</h3>
              <div className="pg-plan-price">{priceOf(detailPlan)} {detailPlan.price && <span className="pg-plan-gst">{detailPlan.gst}</span>}</div>
              <p className="pg-plan-tagline">{detailPlan.tagline}</p>
            </div>

            <div className="pg-modal-body">
              {detailPlan.sections.map((sec, i) => (
                sec.note ? (
                  <p key={i} className="pg-section-note">{sec.note}</p>
                ) : (
                  <div key={i} className="pg-section">
                    <h4 className="pg-section-title">{sec.title}</h4>
                    <ul className="pg-section-list">
                      {sec.items.map((it, j) => (
                        <li key={j}><span className="material-icons">check</span>{it}</li>
                      ))}
                    </ul>
                  </div>
                )
              ))}
            </div>

            <div className="pg-modal-foot">
              <button className="btn-primary" onClick={() => enquire(detailPlan.key)}>
                <WhatsAppIcon />
                Talk to our team on WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
