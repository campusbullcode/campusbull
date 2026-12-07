import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'
import AnnouncementBanner from '../components/AnnouncementBanner'
import { isPg } from '../utils/level'
import './Dashboard.css'

// Removed static QA_LIST

const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
// Calendar always reflects the real current month (Monday-first grid).
const NOW = new Date()
const MONTH_LONG = NOW.toLocaleString('en-US', { month: 'long' })
const MONTH_NAME = `${MONTH_LONG} ${NOW.getFullYear()}`
const TOTAL_DAYS = new Date(NOW.getFullYear(), NOW.getMonth() + 1, 0).getDate()
const START_DAY = (new Date(NOW.getFullYear(), NOW.getMonth(), 1).getDay() + 6) % 7
const TODAY = NOW.getDate()

const PG_BRANCH_RE = /^(NEET PG|NEET MDS|INI-CET)/

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState(null)
  const [recentAttempts, setRecentAttempts] = useState([])
  const [tooltip, setTooltip] = useState(null)
  const [hoveredDay, setHoveredDay] = useState(null)
  const [loadingStats, setLoadingStats] = useState(true)
  const [qaPosts, setQaPosts] = useState([])
  const [newQuestion, setNewQuestion] = useState('')
  const [posting, setPosting] = useState(false)
  const [replyInputs, setReplyInputs] = useState({})
  const [replyingTo, setReplyingTo] = useState(null)
  const [postingReply, setPostingReply] = useState(false)
  const [bangalore, setBangalore] = useState([])
  const [curatedLoaded, setCuratedLoaded] = useState(false)   // admin-curated list came back non-empty
  const [recommendations, setRecommendations] = useState([
    { id: '1', name: 'SDU University Kolar',   location: 'Karnataka' },
    { id: '2', name: 'Aakash Medical College',  location: 'Rajasthan' },
    { id: '3', name: 'Saptagiri University',    location: 'Karnataka' },
  ])

  const pg = isPg(user) && user?.role !== 'ADMIN'
  const [pgReco, setPgReco] = useState({ loading: true, needsRank: false, items: [] })

  useEffect(() => {
    if (!user) { setLoadingStats(false); return }
    Promise.all([
      apiFetch('/user/stats').catch(() => null),
      pg ? Promise.resolve([]) : apiFetch('/user/attempts').catch(() => []),   // attempts are NEET UG mock tests
      apiFetch('/qa').catch(() => []),
      pg
        ? apiFetch('/predict/recommendations').catch(() => null)
        : fetch(`${import.meta.env.VITE_API_URL || ''}/api/recommendations`).then(r => r.json()).catch(() => null),
      apiFetch('/colleges/bangalore').catch(() => null),
    ]).then(([s, a, q, reco, blr]) => {
      setStats(s)
      setRecentAttempts(a || [])
      setQaPosts(q || [])
      setBangalore(blr?.colleges || [])
      if (pg) {
        setPgReco({ loading: false, needsRank: !!reco?.needsRank, items: reco?.items || [] })
      } else if (Array.isArray(reco) && reco.length > 0) {
        setRecommendations(reco.map(c => ({ id: c.id, name: c.name, location: c.state || '' })))
        setCuratedLoaded(true)
      }
    }).finally(() => setLoadingStats(false))
  }, [user, pg])

  const handlePostQuestion = async (e) => {
    e.preventDefault()
    if (!newQuestion.trim()) return
    setPosting(true)
    try {
      await apiFetch('/qa/question', {
        method: 'POST',
        body: JSON.stringify({ content: newQuestion })
      })
      setNewQuestion('')
      const q = await apiFetch('/qa').catch(() => [])
      setQaPosts(q || [])
    } catch (err) {
      alert(err.message || 'Failed to post question')
    } finally {
      setPosting(false)
    }
  }

  const handlePostReply = async (questionId) => {
    const content = replyInputs[questionId]?.trim()
    if (!content) return
    setPostingReply(true)
    try {
      await apiFetch(`/qa/question/${questionId}/answer`, {
        method: 'POST',
        body: JSON.stringify({ content })
      })
      setReplyInputs(prev => ({ ...prev, [questionId]: '' }))
      setReplyingTo(null)
      const q = await apiFetch('/qa').catch(() => [])
      setQaPosts(q || [])
    } catch (err) {
      alert(err.message || 'Failed to post reply')
    } finally {
      setPostingReply(false)
    }
  }

  const streakCount = stats?.streak ?? user?.streak ?? 0

  // Build streak days by highlighting consecutive days ending today
  const STREAK_DAYS = new Set()
  for (let i = 0; i < streakCount; i++) {
    const d = TODAY - i
    if (d > 0) STREAK_DAYS.add(d)
  }

  const UG_STAT_CARDS = [
    {
      label: 'Mock Tests Taken',
      value: loadingStats ? '—' : (stats?.testsTaken ?? user?.testsTaken ?? 0).toString(),
      icon: 'quiz',
      delta: stats?.weeklyAttempts ? `+${stats.weeklyAttempts} this week` : 'Start testing!',
      color: 'var(--primary)'
    },
    {
      label: 'Avg Score',
      value: loadingStats ? '—' : `${Math.round(stats?.avgScore ?? user?.avgScore ?? 0)}%`,
      icon: 'analytics',
      delta: stats?.avgScore > 70 ? '🔥 Above average!' : 'Keep improving',
      color: 'var(--secondary)'
    },
    {
      label: pg ? 'NEET PG Rank' : 'Best Rank',
      value: loadingStats ? '—' : (stats?.bestRank ? `#${stats.bestRank.toLocaleString()}` : 'TBD'),
      icon: 'insights',
      delta: pg ? (stats?.bestRank ? 'Find your seats' : 'Add rank in Profile') : 'Use Rank Predictor',
      color: 'var(--info)'
    },
    {
      label: 'Study Streak',
      value: loadingStats ? '—' : `${stats?.streak ?? user?.streak ?? streakCount}d`,
      icon: 'local_fire_department',
      delta: streakCount > 5 ? 'Personal best! 🎉' : 'Build your streak!',
      color: 'var(--success)'
    },
  ]


  const PG_STAT_CARDS = [
    {
      label: 'NEET PG Rank',
      value: loadingStats ? '—' : (stats?.bestRank ? `#${stats.bestRank.toLocaleString()}` : 'TBD'),
      icon: 'insights',
      delta: loadingStats ? ' ' : (stats?.bestRank ? 'From your profile' : 'Add rank in Profile'),
      color: 'var(--primary)'
    },
    {
      label: 'Category',
      value: user?.category || '—',
      icon: 'groups',
      delta: user?.category ? 'Used for seat matching' : 'Set in Profile',
      color: 'var(--secondary)'
    },
    {
      label: 'Home State',
      value: user?.domicile || '—',
      icon: 'location_on',
      delta: user?.domicile ? 'For state quota' : 'Set in Profile',
      color: 'var(--info)'
    },
    {
      label: 'Study Streak',
      value: loadingStats ? '—' : `${stats?.streak ?? user?.streak ?? streakCount}d`,
      icon: 'local_fire_department',
      delta: streakCount > 5 ? 'Personal best! 🎉' : 'Build your streak!',
      color: 'var(--success)'
    },
  ]
  const STAT_CARDS = pg ? PG_STAT_CARDS : UG_STAT_CARDS

  // PG: real AIQ seats from the cutoff data. UG: the admin-curated list first, then the Bangalore
  // directory (every medical college / health university there), each opening its full profile.
  const RECO_PREVIEW = 4
  const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  const directoryCards = bangalore.map(c => ({
    id: `blr-${c.slug}`, slug: c.slug, name: c.name, location: `${c.city}, ${c.state}`,
    sub: [c.ownership, c.mbbsIntake !== null && !pg ? `${c.mbbsIntake} MBBS seats` : null].filter(Boolean).join(' · '),
  }))
  const recoCards = pg
    ? pgReco.items.map((c, i) => ({
        id: `pg-${i}`, name: c.name, location: c.state,
        sub: `${c.course} · AIQ closing rank ${c.cutoff.toLocaleString()}`,
      }))
    : (() => {
        // Placeholder cards only while there is nothing real to show.
        const curated = curatedLoaded || bangalore.length === 0 ? recommendations : []
        return [...curated, ...directoryCards.filter(d => !curated.some(r => norm(r.name) === norm(d.name)))]
      })()
  const visibleCards = recoCards.slice(0, RECO_PREVIEW)

  // Calendar
  const blanks = Array(START_DAY).fill(null)
  const dayCells = [...blanks, ...Array.from({ length: TOTAL_DAYS }, (_, i) => i + 1)]

  const handleDayEnter = (e, day) => {
    if (!day) return
    const rect = e.currentTarget.getBoundingClientRect()
    setTooltip({ day, top: rect.top - 8, left: rect.left + rect.width / 2 })
    setHoveredDay(day)
  }
  const handleDayLeave = () => { setTooltip(null); setHoveredDay(null) }

  const firstName = user?.name?.split(' ')[0] || 'Student'

  return (
    <div className="page-container">

      {/* Announcement Banner */}
      <AnnouncementBanner />

      {/* Welcome header */}
      <div className="dash-header animate-in">
        <div>
          <p className="welcome-sub">{getGreeting()},</p>
          <h1 className="welcome-name">{firstName} <span className="wave">👋</span></h1>
          <p className="welcome-meta">
            {pg
              ? (PG_BRANCH_RE.test(user?.branch || '') ? user.branch : 'NEET PG Aspirant')
              : (user?.branch && !PG_BRANCH_RE.test(user.branch) ? user.branch : 'NEET Aspirant')}&nbsp;·&nbsp;
            {user?.targetYear ? `Target ${user.targetYear}` : 'Campus Bull'}&nbsp;·&nbsp;
            <span style={{ color: user?.isPro ? 'var(--primary)' : 'var(--on-surface-variant)' }}>
              {user?.isPro
                ? `⭐ PRO Member${user.proExpiresAt ? ` · till ${new Date(user.proExpiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : ''}`
                : user ? 'Free Plan' : 'Guest'}
            </span>
          </p>
        </div>
        <div className="dash-actions">
          {pg ? (
            <>
              <Link to="/dashboard/college-predictor" className="btn-primary">
                <span className="material-icons">account_balance</span>
                Find PG Seats
              </Link>
              <Link to="/dashboard/profile" className="btn-secondary">
                <span className="material-icons">manage_accounts</span>
                Update Profile
              </Link>
            </>
          ) : (
            <>
              <Link to="/dashboard/mock-tests" className="btn-primary">
                <span className="material-icons">play_arrow</span>
                Start Mock Test
              </Link>
              <Link to="/dashboard/rank-predictor" className="btn-secondary">
                <span className="material-icons">insights</span>
                Predict Rank
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid-4" style={{ marginBottom: '2rem' }}>
        {STAT_CARDS.map((s, i) => (
          <div key={i} className="stat-card animate-in" style={{ '--stat-color': s.color }}>
            <div className="stat-icon-row">
              <span className="material-icons stat-icon" style={{ color: s.color }}>{s.icon}</span>
              <span className="stat-delta">{s.delta}</span>
            </div>
            <div className="stat-number">{s.value}</div>
            <div className="stat-card-label">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Main 2-col grid */}
      <div className="dash-main-grid">
        {/* Left: Recent Attempts */}
        <div className="dash-col-left">
          {/* Recent Attempts */}
          {recentAttempts.length > 0 && (
            <section className="animate-in" style={{ marginTop: '1.75rem' }}>
              <p className="section-label">Recent Test Results</p>
              <div className="card" style={{ padding: '1rem' }}>
                {recentAttempts.slice(0, 4).map((a, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.7rem 0', borderBottom: i < 3 ? '1px solid color-mix(in srgb, var(--on-surface) 5%, transparent)' : 'none' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{a.test?.title}</div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--on-surface-variant)', marginTop: '0.2rem' }}>{new Date(a.createdAt).toLocaleDateString()}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: a.score / a.totalMarks >= 0.7 ? 'var(--success)' : 'var(--secondary)', fontSize: '1rem' }}>
                        {Math.round((a.score / a.totalMarks) * 100)}%
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--on-surface-variant)' }}>{a.score}/{a.totalMarks}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

        </div>

        {/* Right: Recommendations + CTA */}
        <div className="dash-col-right">
          <section className="animate-in">
            <p className="section-label">{pg ? 'Top PG Matches' : 'Top Recommendations'}</p>
            <div className="reco-list">
              {pg && !pgReco.loading && recoCards.length === 0 && (
                <div className="reco-card card">
                  <p style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
                    {pgReco.needsRank
                      ? 'Add your NEET PG rank in your profile to see the seats you can reach.'
                      : 'No AIQ seats found for your rank and category yet. Try the College Predictor with other quotas.'}
                  </p>
                  <button
                    className="btn-primary"
                    style={{ marginTop: '0.75rem', width: '100%', justifyContent: 'center', padding: '0.5rem' }}
                    onClick={() => navigate(pgReco.needsRank ? '/dashboard/profile' : '/dashboard/college-predictor')}
                  >
                    {pgReco.needsRank ? 'Add my rank' : 'Open College Predictor'}
                  </button>
                </div>
              )}
              {visibleCards.map(r => (
                <div key={r.name} className="reco-card card">
                  <div className="reco-top">
                    <div>
                      <div className="reco-name">{r.name}</div>
                      <div className="reco-rank">
                        <span className="material-icons" style={{ fontSize: '0.8rem', color: 'var(--on-surface-variant)' }}>location_on</span>
                        {r.location}
                      </div>
                      {r.sub && <div className="reco-rank" style={{ marginTop: '0.2rem' }}>{r.sub}</div>}
                    </div>
                  </div>
                  <button
                    className="btn-primary"
                    style={{ marginTop: '0.75rem', width: '100%', justifyContent: 'center', padding: '0.5rem' }}
                    onClick={() => navigate(r.slug ? `/dashboard/bangalore-colleges?c=${r.slug}` : '/dashboard/personalized-guide')}
                  >
                    {r.slug ? 'View details' : 'Apply'}
                  </button>
                </div>
              ))}
              {bangalore.length > 0 && (
                <Link
                  to="/dashboard/bangalore-colleges"
                  className="btn-secondary"
                  style={{ justifyContent: 'center' }}
                >
                  <span className="material-icons">location_city</span>
                  {pg ? 'Browse' : `View all ${bangalore.length}`} Bangalore colleges
                </Link>
              )}
            </div>
          </section>

          {/* Monthly Tracker */}
          <section className="animate-in">
            <p className="section-label">Monthly Tracker</p>
            <div className="card cal-card">
              <div className="cal-header">
                <div className="cal-month-row">
                  <span className="material-icons cal-icon">calendar_month</span>
                  <span className="cal-month">{MONTH_NAME}</span>
                </div>
                <span className="badge badge-red">
                  <span className="material-icons" style={{ fontSize: '0.75rem' }}>local_fire_department</span>
                  {streakCount} day streak
                </span>
              </div>
              <div className="cal-grid">
                {DAYS.map(d => (
                  <div key={d} className="cal-day-label">{d}</div>
                ))}
                {dayCells.map((day, idx) => {
                  if (!day) return <div key={`blank-${idx}`} className="cal-cell blank" />
                  const isActive = STREAK_DAYS.has(day)
                  const isToday = day === TODAY
                  const isFuture = day > TODAY
                  const isHovered = hoveredDay === day
                  return (
                    <div
                      key={day}
                      className={`cal-cell ${isActive ? 'active' : ''} ${isToday ? 'today' : ''} ${isFuture ? 'future' : ''} ${isHovered ? 'hovered' : ''}`}
                      onMouseEnter={e => handleDayEnter(e, day)}
                      onMouseLeave={handleDayLeave}
                    >
                      <span className="cal-day-num">{day}</span>
                      {isActive && !isFuture && <span className="cal-pip" />}
                    </div>
                  )
                })}
              </div>
              <p className="cal-foot">
                <span className="material-icons" style={{ fontSize: '0.85rem' }}>check_circle</span>
                {STREAK_DAYS.size} days studied&nbsp;·&nbsp;{Math.round((STREAK_DAYS.size / TOTAL_DAYS) * 100)}% completion
              </p>
            </div>
          </section>

          {/* Quick Links */}
          <div className="quick-links animate-in">
            <p className="section-label" style={{ marginBottom: '0.75rem' }}>Quick Access</p>
            <div className="quick-grid">
              {(pg ? [
                { to: '/dashboard/college-predictor',  icon: 'account_balance',   label: 'PG College Finder', color: 'var(--success)' },
                { to: '/dashboard/percentile',         icon: 'percent',           label: 'Percentile Generator', color: 'var(--primary)' },
                { to: '/dashboard/pg-papers',          icon: 'library_books',     label: 'PG Papers',         color: 'var(--info)' },
                { to: '/dashboard/personalized-guide', icon: 'workspace_premium', label: 'PG Packages',       color: 'var(--secondary)' },
                { to: '/dashboard/profile',            icon: 'manage_accounts',   label: 'My Profile',        color: 'var(--violet)' },
              ] : [
                { to: '/dashboard/rank-predictor',    icon: 'insights',         label: 'Rank Predictor', color: 'var(--primary)' },
                { to: '/dashboard/mock-tests',        icon: 'quiz',             label: 'Mock Tests',     color: 'var(--secondary)' },
                { to: '/dashboard/college-predictor', icon: 'account_balance',  label: 'College Finder', color: 'var(--success)' },
                { to: '/dashboard/profile',           icon: 'manage_accounts',  label: 'My Profile',     color: 'var(--violet)' },
              ]).map(q => (
                <Link key={q.to} to={q.to} className="quick-item">
                  <span className="material-icons" style={{ color: q.color, fontSize: '1.5rem' }}>{q.icon}</span>
                  <span>{q.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Q/A Forum — left column on desktop, last on mobile */}
        <div className="dash-col-qa">
        <section className="animate-in">
        <p className="section-label">Q/A Forum</p>

        <form onSubmit={handlePostQuestion} style={{ marginBottom: '1.25rem' }}>
          <textarea
            style={{
              width: '100%', minHeight: '72px', background: 'var(--surface-container-low)',
              border: '1px solid var(--outline-variant)', borderRadius: '0.75rem',
              padding: '0.75rem 1rem', color: 'var(--on-surface)', fontSize: '0.9rem',
              outline: 'none', resize: 'vertical', boxSizing: 'border-box', display: 'block'
            }}
            placeholder={pg
              ? 'Ask a PG counselling question — e.g. With NEET PG rank 18,000 OBC, which MD/MS branches can I get in AIQ round 1?'
              : 'Ask a counselling question — e.g. With rank 45,000 OBC, which state counselling should I prefer?'}
            value={newQuestion}
            onChange={e => setNewQuestion(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
            <button type="submit" className="btn-primary" disabled={posting || !newQuestion.trim()} style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}>
              <span className="material-icons" style={{ fontSize: '1rem' }}>send</span>
              {posting ? 'Posting...' : 'Submit Question'}
            </button>
          </div>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {qaPosts.length === 0 ? (
            <p style={{ fontSize: '0.85rem', color: 'var(--on-surface-variant)', padding: '1rem 0' }}>No questions yet. Be the first to ask!</p>
          ) : qaPosts.map(qa => (
            <div key={qa.id} className="card animate-in" style={{ padding: '1rem', background: 'var(--surface-container-low)', borderRadius: '0.875rem' }}>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', background: 'var(--primary)22', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <span className="material-icons" style={{ fontSize: '1rem', color: 'var(--primary)' }}>help_outline</span>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', marginBottom: '0.25rem' }}>
                    {qa.user?.name || 'Student'} · {new Date(qa.createdAt).toLocaleDateString()}
                    {qa.status === 'PENDING' && <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', color: 'var(--secondary)', background: 'color-mix(in srgb, var(--secondary) 15%, transparent)', padding: '0.1rem 0.4rem', borderRadius: '1rem' }}>Pending</span>}
                  </div>
                  <p style={{ fontSize: '0.92rem', fontWeight: 600, lineHeight: 1.45, color: 'var(--on-surface)' }}>{qa.content}</p>
                </div>
              </div>

              {qa.answers && qa.answers.length > 0 && (
                <div style={{ marginTop: '0.75rem', marginLeft: '2.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {qa.answers.map(ans => (
                    <div key={ans.id} style={{ display: 'flex', gap: '0.6rem', alignItems: 'flex-start' }}>
                      <div style={{ width: 26, height: 26, borderRadius: '50%', background: ans.user?.role === 'ADMIN' ? 'color-mix(in srgb, var(--success) 13%, transparent)' : 'var(--surface-container)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <span className="material-icons" style={{ fontSize: '0.85rem', color: ans.user?.role === 'ADMIN' ? 'var(--success)' : 'var(--on-surface-variant)' }}>
                          {ans.user?.role === 'ADMIN' ? 'verified' : 'person'}
                        </span>
                      </div>
                      <div style={{ flex: 1, background: ans.user?.role === 'ADMIN' ? 'color-mix(in srgb, var(--success) 6%, transparent)' : 'var(--surface-container-highest)', borderRadius: '0.5rem', padding: '0.6rem 0.75rem', borderLeft: ans.user?.role === 'ADMIN' ? '3px solid var(--success)' : '3px solid var(--outline-variant)' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 700, color: ans.user?.role === 'ADMIN' ? 'var(--success)' : 'var(--on-surface-variant)', marginBottom: '0.2rem' }}>
                          {ans.user?.name || 'User'}{ans.user?.role === 'ADMIN' ? ' · Expert' : ''}
                        </div>
                        <p style={{ fontSize: '0.85rem', color: 'var(--on-surface)', lineHeight: 1.5 }}>{ans.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ marginTop: '0.75rem', marginLeft: '2.75rem' }}>
                {replyingTo === qa.id ? (
                  <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-end' }}>
                    <textarea
                      style={{
                        flex: 1, minHeight: '56px', background: 'var(--surface-container-highest)',
                        border: '1px solid var(--outline-variant)', borderRadius: '0.5rem',
                        padding: '0.5rem 0.75rem', color: 'var(--on-surface)', fontSize: '0.85rem',
                        outline: 'none', resize: 'none', boxSizing: 'border-box'
                      }}
                      placeholder="Write your answer..."
                      value={replyInputs[qa.id] || ''}
                      onChange={e => setReplyInputs(prev => ({ ...prev, [qa.id]: e.target.value }))}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                      <button className="btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
                        onClick={() => handlePostReply(qa.id)} disabled={postingReply || !replyInputs[qa.id]?.trim()}>
                        {postingReply ? '...' : 'Post'}
                      </button>
                      <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.75rem', color: 'var(--on-surface-variant)' }}
                        onClick={() => setReplyingTo(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <button style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.78rem', color: 'var(--on-surface-variant)', display: 'flex', alignItems: 'center', gap: '0.3rem', padding: 0 }}
                    onClick={() => setReplyingTo(qa.id)}>
                    <span className="material-icons" style={{ fontSize: '0.9rem' }}>reply</span>
                    Reply
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      </div>
      </div>

      {/* Calendar Tooltip */}
      {tooltip && (
        <div className="cal-tooltip" style={{ position: 'fixed', top: tooltip.top - 52, left: tooltip.left, transform: 'translateX(-50%)', zIndex: 999, pointerEvents: 'none' }}>
          <div className="cal-tooltip-title">{MONTH_LONG} {tooltip.day}, {NOW.getFullYear()}</div>
          {STREAK_DAYS.has(tooltip.day) && tooltip.day <= TODAY ? (
            <div className="cal-tooltip-streak">
              <span className="material-icons" style={{ fontSize: '0.85rem', color: 'var(--orange)' }}>local_fire_department</span>
              Day {[...STREAK_DAYS].filter(d => d <= tooltip.day).length} of streak!
            </div>
          ) : tooltip.day > TODAY ? (
            <div className="cal-tooltip-future">Upcoming 📅</div>
          ) : (
            <div className="cal-tooltip-missed">Missed day</div>
          )}
        </div>
      )}
    </div>
  )
}
