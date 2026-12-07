import { useState, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import {
  NEET_PG_MAX_MARKS, NBEMS_URL, CUTOFFS, CATEGORY_LABELS,
  estimateFromScore, estimateFromRank,
} from '../constants/pgData'
import './PercentileGenerator.css'

const fmt = (n) => Number(n).toLocaleString('en-IN')

export default function PercentileGenerator() {
  const { user } = useAuth()
  const [mode, setMode] = useState('score')            // 'score' | 'rank'
  const [value, setValue] = useState('')
  const [submitted, setSubmitted] = useState(null)     // { mode, value }

  const result = useMemo(() => {
    if (!submitted) return null
    const n = Number(submitted.value)
    return submitted.mode === 'score' ? estimateFromScore(n) : estimateFromRank(n)
  }, [submitted])

  const error = (() => {
    if (value === '') return null
    const n = Number(value)
    if (!Number.isFinite(n)) return 'Enter a number'
    if (mode === 'score' && (n < -200 || n > NEET_PG_MAX_MARKS)) return `Score must be between -200 and ${NEET_PG_MAX_MARKS}`
    if (mode === 'rank' && (!Number.isInteger(n) || n < 1 || n > 200000)) return 'Rank must be a whole number between 1 and 2,00,000'
    return null
  })()

  const canSubmit = value !== '' && !error

  const submit = (e) => {
    e.preventDefault()
    if (canSubmit) setSubmitted({ mode, value })
  }

  const switchMode = (m) => { setMode(m); setValue(''); setSubmitted(null) }

  const topPct = result ? Math.max(0.01, 100 - result.percentile) : null

  return (
    <div className="page-container">
      <div className="page-header animate-in">
        <div>
          <p className="section-label">NEET PG Tools</p>
          <h1 className="page-title">Percentile Generator</h1>
          <p className="page-subtitle">
            Estimate your NEET PG percentile and all-India rank from your score (out of {NEET_PG_MAX_MARKS}), or the score a rank corresponds to — and see which qualifying cut-offs you clear.
          </p>
        </div>
      </div>

      <div className="pctl-layout">
        <form className="card pctl-form animate-in" onSubmit={submit}>
          <div className="pctl-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'score'} className={mode === 'score' ? 'active' : ''} onClick={() => switchMode('score')}>I have a score</button>
            <button type="button" role="tab" aria-selected={mode === 'rank'} className={mode === 'rank' ? 'active' : ''} onClick={() => switchMode('rank')}>I have a rank</button>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="pctl-input">
              {mode === 'score' ? `NEET PG score (out of ${NEET_PG_MAX_MARKS})` : 'NEET PG all-India rank'}
            </label>
            <input
              id="pctl-input"
              className="field-input"
              type="number"
              inputMode="numeric"
              placeholder={mode === 'score' ? 'e.g. 412' : (user?.bestRank ? `e.g. ${user.bestRank}` : 'e.g. 15000')}
              value={value}
              onChange={e => setValue(e.target.value)}
            />
            {error && <span className="pctl-error">{error}</span>}
          </div>

          <button type="submit" className="btn-primary pctl-submit" disabled={!canSubmit}>
            <span className="material-icons">percent</span>
            Generate
          </button>

          {mode === 'rank' && user?.bestRank && (
            <button type="button" className="btn-secondary pctl-submit" onClick={() => { setValue(String(user.bestRank)); setSubmitted({ mode: 'rank', value: String(user.bestRank) }) }}>
              Use my profile rank (#{fmt(user.bestRank)})
            </button>
          )}
        </form>

        <div className="pctl-result animate-in" aria-live="polite">
          {!result && (
            <div className="card pctl-empty">
              <span className="material-icons">percent</span>
              <p>Enter your score or rank to see your estimated percentile.</p>
            </div>
          )}

          {result && (
            <>
              <div className="pctl-stats">
                <div className="stat-card" style={{ '--stat-color': 'var(--primary)' }}>
                  <div className="stat-number" data-testid="pctl-percentile">{result.percentile.toFixed(1)}</div>
                  <div className="stat-card-label">Percentile</div>
                </div>
                <div className="stat-card" style={{ '--stat-color': 'var(--secondary)' }}>
                  <div className="stat-number" data-testid="pctl-rank">{result.rank ? `≈ ${fmt(result.rank)}` : '—'}</div>
                  <div className="stat-card-label">Estimated rank</div>
                </div>
                <div className="stat-card" style={{ '--stat-color': 'var(--info)' }}>
                  <div className="stat-number" data-testid="pctl-score">{result.score}</div>
                  <div className="stat-card-label">{submitted.mode === 'score' ? 'Your score' : 'Approx. score'}</div>
                </div>
              </div>
              <p className="pctl-line">
                You are in roughly the <strong>top {topPct < 1 ? topPct.toFixed(2) : topPct.toFixed(1)}%</strong> of NEET PG candidates.
              </p>

              {submitted.mode === 'score' && (
                <div className="card pctl-cutoffs">
                  <h3>Qualifying cut-offs at {result.score}</h3>
                  <div className="table-responsive">
                    <table className="colleges-table">
                      <thead>
                        <tr>
                          <th>Year</th>
                          {Object.values(CATEGORY_LABELS).map(l => <th key={l}>{l}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {CUTOFFS.map(c => (
                          <tr key={`${c.year}-${c.stage}`}>
                            <td>
                              <strong>{c.year}</strong>
                              <div className="pctl-stage">{c.stage}</div>
                            </td>
                            {Object.keys(CATEGORY_LABELS).map(cat => {
                              const { pct, score } = c.rows[cat]
                              const ok = result.score >= score
                              return (
                                <td key={cat} className={ok ? 'pctl-ok' : 'pctl-no'}>
                                  <span className="material-icons">{ok ? 'check_circle' : 'cancel'}</span>
                                  {ok ? 'Qualified' : 'Below'}
                                  <div className="pctl-stage">{pct}th pct · {score}</div>
                                </td>
                              )
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="card pctl-notes animate-in">
        <h3><span className="material-icons">info</span> How this estimate works</h3>
        <ul>
          <li>Percentile = share of candidates who scored at or below you. It is estimated from the NEET PG 2023 score-to-rank bands published by public sources, calibrated so that 291 comes out as the 50th percentile (the published 2023 General cut-off). Expect about ±2 percentile points.</li>
          <li>Every year's paper difficulty and candidate pool differ, so a given score can map to a different percentile in another year. The estimate is least reliable below 150 marks.</li>
          <li>Cut-offs shown are the published qualifying scores out of {NEET_PG_MAX_MARKS}, as reported by public sources. Your <strong>official percentile and rank are on your NBEMS scorecard</strong> — confirm at <a href={NBEMS_URL} target="_blank" rel="noopener noreferrer">natboard.edu.in</a>.</li>
        </ul>
      </div>
    </div>
  )
}
