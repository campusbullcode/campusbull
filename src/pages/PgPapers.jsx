import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { NBEMS_URL } from '../constants/pgData'
import './QuestionPapers.css'

// NEET PG previous-year papers. Papers come from the same static index the UG papers use
// (/papers/index.json); an entry belongs here when it has "level": "PG" (slug "neet-pg-<year>").
export default function PgPapers() {
  const navigate = useNavigate()
  const [papers, setPapers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    fetch('/papers/index.json')
      .then(r => { if (!r.ok) throw new Error('Could not load papers'); return r.json() })
      .then(list => setPapers(list.filter(p => p.level === 'PG').sort((a, b) => String(b.year).localeCompare(String(a.year)))))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="page-container">
      <div className="qp-header">
        <p className="section-label">NEET PG</p>
        <h1 className="page-title">PG Previous Year Papers</h1>
        <p className="qp-sub">Practise with NEET PG papers — read the full PDF or attempt it as a timed test.</p>
      </div>

      <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.25rem', display: 'flex', gap: '0.9rem', alignItems: 'flex-start' }}>
        <span className="material-icons" style={{ color: 'var(--secondary)' }}>info</span>
        <div style={{ fontSize: '0.85rem', lineHeight: 1.55, color: 'var(--on-surface-variant)' }}>
          <strong style={{ color: 'var(--on-surface)' }}>About NEET PG papers.</strong> NBEMS does not release NEET PG question papers (they are under a non-disclosure agreement), so any paper you see online is a memory-based reconstruction and may contain errors. Papers listed here are labelled accordingly. Pattern (2022–2025): 200 MCQs, 800 marks, computer-based test. Official notices: <a href={NBEMS_URL} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)' }}>natboard.edu.in</a>.
        </div>
      </div>

      {loading && <div className="qp-empty">Loading papers…</div>}
      {error && <div className="qp-empty">Could not load papers: {error}</div>}
      {!loading && !error && papers.length === 0 && (
        <div className="qp-empty card" style={{ padding: '2rem 1.5rem' }}>
          <span className="material-icons" style={{ fontSize: '2.2rem', color: 'var(--primary)', display: 'block', marginBottom: '0.5rem' }}>library_books</span>
          <p style={{ fontWeight: 600, marginBottom: '0.35rem' }}>NEET PG papers are being added</p>
          <p style={{ fontSize: '0.85rem' }}>We only list papers we have verified. Check back soon, and use the Percentile Generator in the meantime.</p>
        </div>
      )}

      <div className="qp-grid">
        {papers.map(p => (
          <div key={p.slug} className="qp-card card">
            <div className="qp-card-top">
              <span className="material-icons qp-icon">description</span>
              {p.year && <span className="chip">{p.year}</span>}
            </div>
            <h3 className="qp-title">{p.title}</h3>
            {p.note && <p style={{ fontSize: '0.75rem', color: 'var(--on-surface-variant)', margin: '0 0 0.5rem' }}>{p.note}</p>}
            <div className="qp-meta">
              {p.questionCount > 0
                ? <span><span className="material-icons">quiz</span>{p.questionCount} questions</span>
                : <span><span className="material-icons">picture_as_pdf</span>PDF only</span>}
              {p.gradedCount > 0 && <span className="qp-graded"><span className="material-icons">verified</span>{p.gradedCount} graded</span>}
            </div>
            <div className="qp-actions">
              {p.pdfUrl && (
                <a className="btn-secondary" href={p.pdfUrl} target="_blank" rel="noopener noreferrer">
                  <span className="material-icons">open_in_new</span> View PDF
                </a>
              )}
              {p.questionCount > 0 && (
                <button className="btn-primary" onClick={() => navigate(`/dashboard/paper-test/${p.slug}`)}>
                  <span className="material-icons">play_arrow</span> Take Test
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
