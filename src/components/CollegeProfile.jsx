import { useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../utils/api'
import './CollegeProfile.css'

const has = (v) => Array.isArray(v) ? v.length > 0 : v !== null && v !== undefined && v !== ''
const num = (n) => (Number.isFinite(n) ? n.toLocaleString('en-IN') : '—')

function Table({ head, rows }) {
  return (
    <div className="cp-table-wrap">
      <table className="cp-table">
        <thead><tr>{head.map(h => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{has(c) ? c : '—'}</td>)}</tr>)}
        </tbody>
      </table>
    </div>
  )
}

function Block({ title, children }) {
  return (
    <section className="cp-block">
      <h3 className="cp-block-title">{title}</h3>
      {children}
    </section>
  )
}

function Bullets({ items }) {
  return (
    <ul className="cp-bullets">
      {items.map((t, i) => (
        <li key={i}><span className="material-icons">check_circle</span><span>{t}</span></li>
      ))}
    </ul>
  )
}

export default function CollegeProfile({ slug, onClose, startTab }) {
  const [c, setC] = useState(null)
  const [error, setError] = useState('')
  const [tab, setTab] = useState(null)

  useEffect(() => {
    let live = true
    setC(null); setError('')
    apiFetch(`/colleges/bangalore/${slug}`)
      .then(d => { if (live) setC(d) })
      .catch(e => { if (live) setError(e.message || 'Failed to load college') })
    return () => { live = false }
  }, [slug])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  const tabs = useMemo(() => {
    if (!c) return []
    const t = [{ id: 'overview', label: 'Overview' }]
    if (has(c.ug?.courses) || has(c.fees)) t.push({ id: 'ug', label: 'UG & Fees' })
    if (has(c.pg?.programmes) || has(c.superSpecialty?.programmes)) t.push({ id: 'pg', label: 'PG & Super-speciality' })
    if (has(c.otherCourses)) t.push({ id: 'other', label: 'Other courses' })
    t.push({ id: 'sources', label: 'Sources' })
    return t
  }, [c])

  const active = tabs.find(t => t.id === (tab || startTab))?.id || 'overview'

  // Prefer the published total; otherwise sum only if every programme has a published intake.
  const pgSeats = (() => {
    const list = c?.pg?.programmes || []
    if (Number.isFinite(c?.pg?.totalIntake)) return c.pg.totalIntake
    return list.length && list.every(p => Number.isFinite(p.intake)) ? list.reduce((s, p) => s + p.intake, 0) : null
  })()

  return (
    <div className="cp-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="cp-modal" onClick={e => e.stopPropagation()}>
        <button type="button" className="cp-close" onClick={onClose} aria-label="Close">
          <span className="material-icons">close</span>
        </button>

        {!c && !error && <div className="cp-state">Loading…</div>}
        {error && <div className="cp-state cp-error">{error}</div>}

        {c && (
          <>
            <header className="cp-head">
              <div className="cp-badges">
                {c.ownership && <span className="cp-badge cp-badge-accent">{c.ownership}</span>}
                <span className="cp-badge">{c.kind === 'university' ? 'University' : c.kind === 'institute' ? 'Institute' : 'Medical College'}</span>
                {c.established && <span className="cp-badge">Est. {c.established}</span>}
              </div>
              <h2 className="cp-title">{c.name}</h2>
              <p className="cp-loc">
                <span className="material-icons">location_on</span>
                {[c.address, c.city, c.state, c.pincode].filter(Boolean).join(', ') || `${c.city}, ${c.state}`}
              </p>
              <div className="cp-links">
                {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer"><span className="material-icons">language</span>Website</a>}
                {c.admissionsUrl && <a href={c.admissionsUrl} target="_blank" rel="noopener noreferrer"><span className="material-icons">how_to_reg</span>Admissions</a>}
                {/* Several numbers / emails in one field can't be a single tel:/mailto: link — show as text. */}
                {c.phone && (/[;,/]|\s{2,}|\(/.test(c.phone)
                  ? <span className="cp-plain"><span className="material-icons">call</span>{c.phone}</span>
                  : <a href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}><span className="material-icons">call</span>{c.phone}</a>)}
                {c.email && (/[;,\s]/.test(c.email.trim())
                  ? <span className="cp-plain"><span className="material-icons">mail</span>{c.email}</span>
                  : <a href={`mailto:${c.email.trim()}`}><span className="material-icons">mail</span>{c.email}</a>)}
              </div>
            </header>

            <nav className="cp-tabs" role="tablist">
              {tabs.map(t => (
                <button
                  key={t.id} type="button" role="tab" aria-selected={active === t.id}
                  className={`cp-tab ${active === t.id ? 'active' : ''}`}
                  onClick={() => setTab(t.id)}
                >{t.label}</button>
              ))}
            </nav>

            <div className="cp-body">
              {active === 'overview' && (
                <>
                  <div className="cp-stats">
                    {has(c.ug?.courses) && <div className="cp-stat"><b>{num(c.ug.courses.find(x => /^mbbs/i.test(x.course || ''))?.intake)}</b><span>MBBS seats</span></div>}
                    {pgSeats !== null && <div className="cp-stat"><b>{num(pgSeats)}</b><span>PG seats</span></div>}
                    {has(c.pg?.programmes) && <div className="cp-stat"><b>{c.pg.programmes.length}</b><span>PG programmes</span></div>}
                    {c.hospital?.beds && <div className="cp-stat"><b>{num(c.hospital.beds)}</b><span>Hospital beds</span></div>}
                  </div>
                  {c.about && <p className="cp-about">{c.about}</p>}
                  {has(c.highlights) && <Block title="Highlights"><Bullets items={c.highlights} /></Block>}
                  <Block title="Affiliation & recognition">
                    <dl className="cp-dl">
                      {c.affiliation && <><dt>Affiliated to</dt><dd>{c.affiliation}</dd></>}
                      {c.nirf && <><dt>NIRF</dt><dd>{c.nirf}</dd></>}
                      {c.ug?.admission && <><dt>UG admission</dt><dd>{c.ug.admission}{c.ug.counselling ? ` · ${c.ug.counselling}` : ''}</dd></>}
                      {c.pg?.admission && has(c.pg?.programmes) && <><dt>PG admission</dt><dd>{c.pg.admission}{c.pg.counselling ? ` · ${c.pg.counselling}` : ''}</dd></>}
                    </dl>
                    {has(c.recognition) && <Bullets items={c.recognition} />}
                  </Block>
                  {c.hospital && (
                    <Block title="Teaching hospital">
                      <p className="cp-text">{[c.hospital.name, c.hospital.beds ? `${num(c.hospital.beds)} beds` : null, c.hospital.notes].filter(Boolean).join(' · ')}</p>
                    </Block>
                  )}
                  {has(c.eligibility) && <Block title="Eligibility"><Bullets items={c.eligibility} /></Block>}
                  {has(c.facilities) && <Block title="Facilities"><Bullets items={c.facilities} /></Block>}
                </>
              )}

              {active === 'ug' && (
                <>
                  {has(c.ug?.courses) && (
                    <Block title="UG courses">
                      <Table
                        head={['Course', 'Duration', 'Intake', 'Notes']}
                        rows={c.ug.courses.map(x => [x.course, x.duration, Number.isFinite(x.intake) ? x.intake : null, x.notes])}
                      />
                    </Block>
                  )}
                  {has(c.fees) && (
                    <Block title="Fees">
                      <Table
                        head={['Programme', 'Category', 'Year', 'Fee', 'Notes']}
                        rows={c.fees.map(f => [f.program, f.category, f.academicYear, f.amount, f.notes])}
                      />
                      <p className="cp-caveat">Fees change every year and differ by quota. Confirm against the official KEA / college notification before paying.</p>
                    </Block>
                  )}
                  {!has(c.fees) && <p className="cp-caveat">No fee figures could be verified from official sources for this institution. Check its admissions page.</p>}
                </>
              )}

              {active === 'pg' && (
                <>
                  {has(c.pg?.programmes) && (
                    <Block title={`MD / MS / PG programmes${c.pg.totalIntake ? ` · ${c.pg.totalIntake} seats` : ''}`}>
                      <p className="cp-text">{[c.pg.admission, c.pg.counselling].filter(Boolean).join(' · ')}</p>
                      <Table
                        head={['Course', 'Specialization', 'Duration', 'Intake']}
                        rows={c.pg.programmes.map(p => [p.course, p.specialization, p.duration, Number.isFinite(p.intake) ? p.intake : null])}
                      />
                    </Block>
                  )}
                  {has(c.superSpecialty?.programmes) && (
                    <Block title="Super-speciality (DM / MCh)">
                      <p className="cp-text">{[c.superSpecialty.admission, c.superSpecialty.counselling].filter(Boolean).join(' · ')}</p>
                      <Table
                        head={['Course', 'Specialization', 'Duration', 'Intake']}
                        rows={c.superSpecialty.programmes.map(p => [p.course, p.specialization, p.duration, Number.isFinite(p.intake) ? p.intake : null])}
                      />
                    </Block>
                  )}
                  {has(c.fees) && c.fees.some(f => /^(md|ms|dm|mch|dnb|diploma|pg)/i.test(f.program || '')) && (
                    <Block title="PG fees">
                      <Table
                        head={['Programme', 'Category', 'Year', 'Fee', 'Notes']}
                        rows={c.fees.filter(f => /^(md|ms|dm|mch|dnb|diploma|pg)/i.test(f.program || '')).map(f => [f.program, f.category, f.academicYear, f.amount, f.notes])}
                      />
                    </Block>
                  )}
                </>
              )}

              {active === 'other' && c.otherCourses.map((o, i) => (
                <Block key={i} title={o.faculty}>
                  {has(o.ug) && <><p className="cp-sub">UG</p><Bullets items={o.ug} /></>}
                  {has(o.pg) && <><p className="cp-sub">PG</p><Bullets items={o.pg} /></>}
                </Block>
              ))}

              {active === 'sources' && (
                <>
                  <Block title="Where this data comes from">
                    <ul className="cp-sources">
                      {(c.sources || []).map((s, i) => (
                        <li key={i}>
                          <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label || s.url}</a>
                          {s.supports && <span> — {s.supports}</span>}
                        </li>
                      ))}
                      {!has(c.sources) && <li>No sources recorded.</li>}
                    </ul>
                  </Block>
                  {c.dataQuality && (
                    <Block title="Data notes">
                      <p className="cp-text">{c.dataQuality}</p>
                    </Block>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
