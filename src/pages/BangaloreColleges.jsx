import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../utils/api'
import { isPg } from '../utils/level'
import CollegeProfile from '../components/CollegeProfile'
import './BangaloreColleges.css'

const KINDS = [
  { id: 'all', label: 'All' },
  { id: 'medical-college', label: 'Medical colleges' },
  { id: 'university', label: 'Universities' },
  { id: 'institute', label: 'Institutes' },
]

export default function BangaloreColleges() {
  const { user } = useAuth()
  const pg = isPg(user)
  const [params, setParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [q, setQ] = useState('')
  const [kind, setKind] = useState('all')
  const [ownership, setOwnership] = useState('all')

  useEffect(() => {
    apiFetch('/colleges/bangalore')
      .then(setData)
      .catch(e => setError(e.message || 'Failed to load colleges'))
  }, [])

  const openSlug = params.get('c')
  const open = (slug) => setParams(slug ? { c: slug } : {}, { replace: false })

  const ownerships = useMemo(
    () => [...new Set((data?.colleges || []).map(c => c.ownership).filter(Boolean))].sort(),
    [data]
  )

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return (data?.colleges || []).filter(c =>
      (kind === 'all' || c.kind === kind) &&
      (ownership === 'all' || c.ownership === ownership) &&
      (!needle || `${c.name} ${c.shortName} ${c.affiliation} ${c.ugCourses.join(' ')}`.toLowerCase().includes(needle))
    )
  }, [data, q, kind, ownership])

  return (
    <div className="page-container">
      <div className="bc-head">
        <p className="section-label">Top Recommendations</p>
        <h1 className="bc-title">Bangalore medical colleges &amp; universities</h1>
        <p className="bc-sub">
          {data ? `${data.count} institutions` : 'Loading institutions'} with courses, seat intake and fees collected from official sources.
          {data?.verifiedOn && ` Last checked ${data.verifiedOn}.`}
        </p>
      </div>

      <div className="bc-filters card">
        <div className="bc-search">
          <span className="material-icons">search</span>
          <input
            type="search" placeholder="Search college, course or university" value={q}
            onChange={e => setQ(e.target.value)} aria-label="Search colleges"
          />
        </div>
        <div className="bc-chips">
          {KINDS.map(k => (
            <button key={k.id} type="button" className={`bc-chip ${kind === k.id ? 'active' : ''}`} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <select className="bc-select" value={ownership} onChange={e => setOwnership(e.target.value)} aria-label="Ownership">
          <option value="all">All ownership types</option>
          {ownerships.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      </div>

      {error && <p className="bc-empty">{error}</p>}
      {!data && !error && <p className="bc-empty">Loading…</p>}
      {data && list.length === 0 && <p className="bc-empty">No colleges match your filters.</p>}

      <div className="bc-grid">
        {list.map(c => (
          <button key={c.slug} type="button" className="bc-card card" onClick={() => open(c.slug)}>
            <div className="bc-card-top">
              <span className={`bc-tag ${c.ownership === 'Government' || c.ownership === 'ESIC' || c.ownership === 'Central / Autonomous' ? 'gov' : ''}`}>{c.ownership}</span>
              {c.established && <span className="bc-est">Est. {c.established}</span>}
            </div>
            <h2 className="bc-name">{c.name}</h2>
            <p className="bc-loc"><span className="material-icons">location_on</span>{c.city}, {c.state}</p>
            <div className="bc-facts">
              {!pg && c.mbbsIntake !== null && <div><b>{c.mbbsIntake}</b><span>MBBS seats</span></div>}
              {c.pgIntake !== null && <div><b>{c.pgIntake}</b><span>PG seats</span></div>}
              {c.pgCount > 0 && c.pgIntake === null && <div><b>{c.pgCount}</b><span>PG programmes</span></div>}
              {c.ssCount > 0 && <div><b>{c.ssCount}</b><span>Super-spec.</span></div>}
              {c.hospitalBeds !== null && <div><b>{c.hospitalBeds.toLocaleString('en-IN')}</b><span>Beds</span></div>}
            </div>
            <span className="bc-more">View full details<span className="material-icons">arrow_forward</span></span>
          </button>
        ))}
      </div>

      {openSlug && <CollegeProfile slug={openSlug} startTab={pg ? 'pg' : 'ug'} onClose={() => open(null)} />}
    </div>
  )
}
