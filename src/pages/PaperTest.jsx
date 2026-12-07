import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { apiFetch } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import AmbientBackground from '../components/AmbientBackground'
import ThemeToggle from '../components/ThemeToggle'
import './Cbt.css'

// ─────────────────────────────────────────────────────────────────────────────
// CBT-mode paper test: full screen, one section at a time, typed questions.
// Papers are static manifests (/questions/<slug>/manifest.json). A question has typed
// `question` + `options` (and optionally a `table`, or an `image` for a figure). Questions
// that are still image-only fall back to the image with letter-only answer buttons.
// ─────────────────────────────────────────────────────────────────────────────

const STYLES = { ABCD: ['A', 'B', 'C', 'D'], '1234': ['1', '2', '3', '4'] }
// Canonical NEET subject order; anything else (e.g. "Other") is appended after these.
const SUBJECT_ORDER = ['Physics', 'Chemistry', 'Botany', 'Zoology', 'Biology']

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Group by subject (canonical order) and shuffle WITHIN each subject.
function arrange(questions) {
  const bySubject = new Map()
  for (const q of questions) {
    const key = q.subject || 'Other'
    if (!bySubject.has(key)) bySubject.set(key, [])
    bySubject.get(key).push(q)
  }
  const keys = [
    ...SUBJECT_ORDER.filter(s => bySubject.has(s)),
    ...[...bySubject.keys()].filter(s => !SUBJECT_ORDER.includes(s)),
  ]
  return keys.flatMap(k => shuffle(bySubject.get(k)))
}

// Contiguous runs of the same subject become sections: [{ subject, start, count }]
function buildSections(ordered) {
  const sections = []
  ordered.forEach((q, i) => {
    const subject = q.subject || 'Other'
    const last = sections[sections.length - 1]
    if (last && last.subject === subject) last.count++
    else sections.push({ subject, start: i, count: 1 })
  })
  return sections
}

const fmtTime = (s) =>
  `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

const STATUS_LABEL = {
  'answered': 'Answered',
  'not-answered': 'Not Answered',
  'not-visited': 'Not Visited',
  'marked': 'Marked for Review',
  'answered-marked': 'Answered & Marked',
}
const STATUS_ORDER = ['answered', 'not-answered', 'not-visited', 'marked', 'answered-marked']

const fsSupported = () => typeof document !== 'undefined' && !!document.documentElement.requestFullscreen
const enterFullscreen = async () => {
  if (!fsSupported() || document.fullscreenElement) return !!document.fullscreenElement
  try { await document.documentElement.requestFullscreen(); return true } catch { return false }
}
const leaveFullscreen = () => {
  if (typeof document !== 'undefined' && document.fullscreenElement) document.exitFullscreen().catch(() => {})
}

// Renders the lightweight notation used in typed questions: _x / _(xyz) as subscript, ^(xyz) as superscript.
function Rich({ text }) {
  const s = String(text ?? '')
  const out = []
  const re = /([_^])(?:\(([^)]*)\)|([A-Za-z0-9]))/g
  let last = 0, m, k = 0
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index))
    const inner = m[2] ?? m[3]
    out.push(m[1] === '_' ? <sub key={k++}>{inner}</sub> : <sup key={k++}>{inner}</sup>)
    last = re.lastIndex
  }
  if (last < s.length) out.push(s.slice(last))
  return <>{out}</>
}

// ── A single question: typed stem, optional match table, optional figure, typed options ──
function QuestionBody({ q, letters, selected, onSelect, review = false }) {
  const lines = String(q.question || '').split('\n').filter(l => l.trim() !== '')
  // With a table, the lead-in goes above it and instruction lines ("Choose the correct…") below it.
  let pre = lines, post = []
  if (q.table) {
    const idx = lines.findIndex(l => /^(choose|select|in the light of)/i.test(l.trim()))
    if (idx >= 0) { pre = lines.slice(0, idx); post = lines.slice(idx) }
  }
  // A cropped figure (drawing only) wins; the full original crop is only a fallback for questions not typed yet.
  const figureSrc = q.figure || ((q.needsFigure || !q.question || !q.options) ? q.image : null)
  const head = q.table?.head || []
  const headVisible = head.some(h => String(h).trim() !== '')

  return (
    <>
      <div className="cbt-qtext">{pre.map((l, i) => <p key={i}><Rich text={l} /></p>)}</div>

      {q.table && (
        <div className="cbt-table-wrap">
          <table className="cbt-table">
            {headVisible && <thead><tr>{head.map((h, i) => <th key={i}><Rich text={h} /></th>)}</tr></thead>}
            <tbody>
              {q.table.rows.map((row, ri) => <tr key={ri}>{row.map((c, ci) => <td key={ci}><Rich text={c} /></td>)}</tr>)}
            </tbody>
          </table>
        </div>
      )}

      {post.length > 0 && <div className="cbt-qtext cbt-qtext-post">{post.map((l, i) => <p key={i}><Rich text={l} /></p>)}</div>}

      {figureSrc && <img className="cbt-figure" src={figureSrc} alt="Figure for this question" loading="lazy" />}

      {q.options ? (
        <ul className="cbt-options" role="radiogroup" aria-label="Answer options">
          {q.options.map((opt, oi) => (
            <li key={oi}>
              {review ? (
                <div className={`cbt-opt cbt-opt-static ${q.isGraded && q.correct === oi ? 'is-correct' : ''} ${q.your === oi && q.isGraded && q.your !== q.correct ? 'is-wrong' : ''} ${q.your === oi && !q.isGraded ? 'is-selected' : ''}`}>
                  <span className="cbt-opt-letter">{letters[oi]}</span>
                  <span className="cbt-opt-text"><Rich text={opt} /></span>
                </div>
              ) : (
                <button type="button" role="radio" aria-checked={selected === oi}
                  className={`cbt-opt ${selected === oi ? 'is-selected' : ''}`}
                  onClick={() => onSelect(oi)}>
                  <span className="cbt-opt-letter">{letters[oi]}</span>
                  <span className="cbt-opt-text"><Rich text={opt} /></span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        !review && (
          <div className="cbt-letter-row" role="radiogroup" aria-label="Answer options">
            {letters.map((L, oi) => (
              <button key={oi} type="button" role="radio" aria-checked={selected === oi}
                className={`cbt-opt cbt-opt-letteronly ${selected === oi ? 'is-selected' : ''}`}
                onClick={() => onSelect(oi)}>
                <span className="cbt-opt-letter">{L}</span>
              </button>
            ))}
          </div>
        )
      )}
    </>
  )
}

export default function PaperTest() {
  const { slug } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  // PG papers (slug "neet-pg-…") go back to the PG Papers page; UG papers to Mock Tests.
  const backPath = String(slug || '').toLowerCase().startsWith('neet-pg') ? '/dashboard/pg-papers' : '/dashboard/mock-tests'
  const STORE = `cbt:${slug}:v1`

  const [paper, setPaper] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [questions, setQuestions] = useState([])   // working order (section by section)
  const [started, setStarted] = useState(false)
  const [endAt, setEndAt] = useState(0)
  const [now, setNow] = useState(Date.now())
  const [currentQ, setCurrentQ] = useState(0)
  const [answers, setAnswers] = useState({})       // { number: optIdx }
  const [marked, setMarked] = useState({})         // { number: true }
  const [visited, setVisited] = useState({})       // { number: true }
  const [saved, setSaved] = useState(null)         // an unfinished attempt found in storage
  const [agreed, setAgreed] = useState(false)

  const [summaryOpen, setSummaryOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [result, setResult] = useState(null)
  const [resultFilter, setResultFilter] = useState('all')

  const [fsEnforced, setFsEnforced] = useState(false)
  const [fsLost, setFsLost] = useState(false)
  const [fsExits, setFsExits] = useState(0)

  const doneRef = useRef(false)
  const lastInSection = useRef({})

  const letters = STYLES[paper?.optionStyle] || STYLES.ABCD
  const markRight = paper?.markRight ?? 4
  const markWrong = paper?.markWrong ?? 1

  // ── Load manifest (+ any unfinished attempt) ──
  useEffect(() => {
    fetch(`/questions/${slug}/manifest.json`)
      .then(r => { if (!r.ok) throw new Error('Paper not found'); return r.json() })
      .then(m => {
        setPaper(m)
        try {
          const raw = sessionStorage.getItem(STORE)
          if (raw) {
            const s = JSON.parse(raw)
            const known = new Set((m.questions || []).map(q => q.number))
            if (s.endAt > Date.now() && Array.isArray(s.order) && s.order.length === known.size && s.order.every(n => known.has(n))) setSaved(s)
            else sessionStorage.removeItem(STORE)
          }
        } catch { /* ignore storage problems */ }
      })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [slug, STORE])

  const byNumber = useMemo(() => new Map((paper?.questions || []).map(q => [q.number, q])), [paper])
  const sections = useMemo(() => buildSections(questions), [questions])
  const timeLeft = started ? Math.max(0, Math.ceil((endAt - now) / 1000)) : 0
  const q = questions[currentQ]
  const secIdx = Math.max(0, sections.findIndex(s => currentQ >= s.start && currentQ < s.start + s.count))
  const sec = sections[secIdx]

  const statusOf = useCallback((num) => {
    const a = answers[num] !== undefined, m = !!marked[num], v = !!visited[num]
    if (a && m) return 'answered-marked'
    if (m) return 'marked'
    if (a) return 'answered'
    return v ? 'not-answered' : 'not-visited'
  }, [answers, marked, visited])

  // ── Begin / resume ──
  const begin = async (resume) => {
    const ok = await enterFullscreen()
    setFsEnforced(ok)
    if (resume) {
      const ordered = resume.order.map(n => byNumber.get(n))
      setQuestions(ordered)
      setAnswers(resume.answers || {})
      setMarked(resume.marked || {})
      setVisited(resume.visited || {})
      setFsExits(resume.fsExits || 0)
      setEndAt(resume.endAt)
      setCurrentQ(Math.min(resume.currentQ || 0, ordered.length - 1))
    } else {
      const ordered = arrange(paper.questions || [])
      setQuestions(ordered)
      setAnswers({}); setMarked({}); setVisited({}); setFsExits(0)
      setEndAt(Date.now() + (paper.durationMin || 180) * 60 * 1000)
      setCurrentQ(0)
    }
    doneRef.current = false
    setNow(Date.now())
    setStarted(true)
  }

  // ── Submit / grade ──
  const grade = useCallback(() => {
    if (doneRef.current) return
    doneRef.current = true
    let correct = 0, wrong = 0, attempted = 0, gradedCount = 0
    const perSection = {}
    const results = questions.map((qq, i) => {
      const your = answers[qq.number]
      const isGraded = qq.correctOption !== null && qq.correctOption !== undefined
      const subj = qq.subject || 'Other'
      const ps = (perSection[subj] = perSection[subj] || { subject: subj, total: 0, attempted: 0, correct: 0, wrong: 0, graded: 0 })
      ps.total++
      if (isGraded) { gradedCount++; ps.graded++ }
      if (your !== undefined && your !== null) {
        attempted++; ps.attempted++
        if (isGraded) {
          if (your === qq.correctOption) { correct++; ps.correct++ } else { wrong++; ps.wrong++ }
        }
      }
      return { seq: i + 1, ...qq, your: your ?? null, correct: isGraded ? qq.correctOption : null, isGraded }
    })
    const sectionStats = Object.values(perSection).map(s => ({ ...s, score: s.correct * markRight - s.wrong * markWrong, max: s.graded * markRight }))
    const score = correct * markRight - wrong * markWrong
    const maxScore = gradedCount * markRight
    setResult({ title: paper.title, totalQuestions: questions.length, gradedCount, attempted, correct, wrong, score, maxScore, results, sectionStats })
    setSummaryOpen(false)
    try { sessionStorage.removeItem(STORE) } catch { /* ignore */ }
    leaveFullscreen()
    setFsLost(false)
    // Every completion counts toward "Tests Taken"; a score is only recorded when the paper has an answer key.
    const graded = gradedCount > 0
    const scorePercent = graded && maxScore > 0 ? Math.max(0, (score / maxScore) * 100) : null
    apiFetch('/user/record-test', { method: 'POST', body: JSON.stringify({ slug, graded, scorePercent }) }).catch(() => {})
  }, [questions, answers, paper, slug, STORE, markRight, markWrong])

  // ── Clock (derived from the deadline, so a throttled tab cannot cheat or drift) ──
  useEffect(() => {
    if (!started || result) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [started, result])
  useEffect(() => {
    if (started && !result && timeLeft <= 0) grade()
  }, [started, result, timeLeft, grade])

  // ── Visit tracking + section memory ──
  useEffect(() => {
    if (!started || result || !q) return
    setVisited(v => (v[q.number] ? v : { ...v, [q.number]: true }))
    lastInSection.current[secIdx] = currentQ
  }, [started, result, q, currentQ, secIdx])

  // ── Persist progress so a refresh does not lose the attempt ──
  useEffect(() => {
    if (!started || result) return
    try {
      sessionStorage.setItem(STORE, JSON.stringify({
        order: questions.map(x => x.number), endAt, answers, marked, visited, fsExits, currentQ,
      }))
    } catch { /* ignore */ }
  }, [started, result, questions, endAt, answers, marked, visited, fsExits, currentQ, STORE])

  // ── Full-screen enforcement ──
  useEffect(() => {
    const onChange = () => {
      // doneRef flips synchronously when the test is submitted, so the exit we trigger ourselves is not counted.
      if (!started || result || doneRef.current || !fsEnforced) return
      if (!document.fullscreenElement) { setFsLost(true); setFsExits(n => n + 1) }
      else setFsLost(false)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [started, result, fsEnforced])
  useEffect(() => () => leaveFullscreen(), [])

  // ── Warn before leaving mid-test ──
  useEffect(() => {
    if (!started || result) return
    const h = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [started, result])

  // ── Actions ──
  const select = (oi) => q && setAnswers(a => ({ ...a, [q.number]: oi }))
  const clear = () => q && setAnswers(a => { const n = { ...a }; delete n[q.number]; return n })
  const toggleMark = () => q && setMarked(m => { const n = { ...m }; if (n[q.number]) delete n[q.number]; else n[q.number] = true; return n })
  const goNext = () => setCurrentQ(c => Math.min(questions.length - 1, c + 1))
  const goPrev = () => setCurrentQ(c => Math.max(0, c - 1))
  const markAndNext = () => { if (q) setMarked(m => ({ ...m, [q.number]: true })); goNext() }
  const gotoSection = (si) => { setCurrentQ(lastInSection.current[si] ?? sections[si].start); setPaletteOpen(false) }

  // ── Keyboard: ← → move, A–D / 1–4 answer, M mark ──
  useEffect(() => {
    if (!started || result || summaryOpen || fsLost) return
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const k = e.key.toLowerCase()
      if (k === 'arrowright') { goNext(); e.preventDefault() }
      else if (k === 'arrowleft') { goPrev(); e.preventDefault() }
      else if (k === 'm') toggleMark()
      else if (['a', 'b', 'c', 'd'].includes(k)) select('abcd'.indexOf(k))
      else if (['1', '2', '3', '4'].includes(k)) select(Number(k) - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // ── Per-section summary for the palette legend and the submit dialog ──
  const summarise = (from, count) => {
    const c = { 'answered': 0, 'not-answered': 0, 'not-visited': 0, 'marked': 0, 'answered-marked': 0 }
    for (let i = from; i < from + count; i++) c[statusOf(questions[i].number)]++
    return c
  }

  // ───────────────────────────── Screens ─────────────────────────────
  if (loading) return <Shell><div className="cbt-center"><div className="cbt-spinner" /><p>Loading test…</p></div></Shell>
  if (error && !result) return <Shell><div className="cbt-center"><p>Error: {error}</p><button className="cbt-btn cbt-btn-ghost" onClick={() => navigate(backPath)}>← Back</button></div></Shell>

  // Instructions / start
  if (!started && !result) {
    // Section list for the instructions screen (canonical subject order; the shuffle inside a section happens at Begin).
    const secs = buildSections([...(paper.questions || [])].sort((a, b) => {
      const rank = s => { const i = SUBJECT_ORDER.indexOf(s || 'Other'); return i < 0 ? SUBJECT_ORDER.length : i }
      return rank(a.subject) - rank(b.subject)
    }))
    const total = paper.questions?.length || 0
    return (
      <Shell>
        <div className="cbt-start">
          <p className="cbt-eyebrow">[ CBT MODE · FULL SCREEN ]</p>
          <h1 className="cbt-title">{paper.title}</h1>
          <div className="cbt-chips">
            <span className="cbt-chip"><i className="material-icons">quiz</i>{total} questions</span>
            <span className="cbt-chip"><i className="material-icons">schedule</i>{paper.durationMin} minutes</span>
            <span className="cbt-chip"><i className="material-icons">stars</i>+{markRight} / −{markWrong} marking</span>
          </div>

          <div className="cbt-start-grid">
            <section className="cbt-card">
              <h2 className="cbt-h2">Sections</h2>
              <ul className="cbt-seclist">
                {secs.map(s => <li key={s.subject}><span>{s.subject}</span><b>{s.count} Qs</b></li>)}
              </ul>
              <p className="cbt-note">You work on one section at a time. Switch sections with the tabs at the top; each section keeps its own question palette.</p>
            </section>

            <section className="cbt-card">
              <h2 className="cbt-h2">Instructions</h2>
              <ul className="cbt-rules">
                <li>The test opens in <b>full-screen</b>. If you leave full-screen it is flagged and the test asks you to return.</li>
                <li>The countdown timer is at the top right. The test <b>submits automatically</b> when it reaches zero.</li>
                <li>Click an option to answer. Use <b>Clear Response</b> to unselect it.</li>
                <li>The palette shows each question's status:</li>
              </ul>
              <div className="cbt-legend cbt-legend-inline">
                {STATUS_ORDER.map(s => <span key={s} className="cbt-legend-item"><i className={`cbt-dot s-${s}`} />{STATUS_LABEL[s]}</span>)}
              </div>
              <p className="cbt-note">Shortcuts: ← → move · A–D (or 1–4) answer · M mark for review.</p>
              {paper.gradedCount > 0
                ? <p className="cbt-note">Your score is calculated against the official answer key.</p>
                : <p className="cbt-note">This paper runs in practice mode (no answer key set), so no score is shown.</p>}
            </section>
          </div>

          <label className="cbt-agree">
            <input type="checkbox" checked={agreed} onChange={e => setAgreed(e.target.checked)} />
            <span>I have read the instructions and I am ready to begin.</span>
          </label>

          <div className="cbt-start-actions">
            {saved && (
              <button className="cbt-btn cbt-btn-orange" onClick={() => begin(saved)}>
                <i className="material-icons">play_circle</i> Resume your attempt · {fmtTime(Math.max(0, Math.ceil((saved.endAt - Date.now()) / 1000)))} left
              </button>
            )}
            <button className="cbt-btn cbt-btn-primary" disabled={!agreed} onClick={() => { try { sessionStorage.removeItem(STORE) } catch { /* ignore */ } setSaved(null); begin(null) }}>
              <i className="material-icons">fullscreen</i> {saved ? 'Start a new attempt' : 'Begin test in full screen'}
            </button>
            <button className="cbt-btn cbt-btn-ghost" onClick={() => navigate(backPath)}>← Back to tests</button>
          </div>
        </div>
      </Shell>
    )
  }

  // Result
  if (result) {
    const filtered = result.results.filter(r => {
      const st = !r.isGraded ? 'ungraded' : (r.your === r.correct ? 'correct' : (r.your != null ? 'wrong' : 'skipped'))
      return resultFilter === 'all' || st === resultFilter
    })
    return (
      <Shell scroll>
        <div className="cbt-result">
          <p className="cbt-eyebrow">[ TEST COMPLETED ]</p>
          <h1 className="cbt-title">{result.title}</h1>
          {result.gradedCount > 0 ? (
            <div className="cbt-score-row">
              <div className="cbt-score-main"><span>{result.score}</span><small>/ {result.maxScore}</small></div>
              <div className="cbt-score-grid">
                <div><b className="ok">{result.correct}</b><span>Correct</span></div>
                <div><b className="bad">{result.wrong}</b><span>Wrong</span></div>
                <div><b>{result.attempted}</b><span>Attempted</span></div>
                <div><b>{result.totalQuestions - result.attempted}</b><span>Unattempted</span></div>
              </div>
            </div>
          ) : (
            <p className="cbt-note cbt-center-text">You attempted <b>{result.attempted}</b> of {result.totalQuestions} questions. This paper has no answer key set, so it ran in practice mode (no score).</p>
          )}
          {fsExits > 0 && <p className="cbt-warn">You left full-screen mode {fsExits} time{fsExits !== 1 ? 's' : ''} during this attempt.</p>}

          {result.gradedCount > 0 && (
            <section className="cbt-card cbt-secscore">
              <h2 className="cbt-h2">Section-wise score</h2>
              <div className="cbt-tablewrap">
                <table className="cbt-summary">
                  <thead><tr><th>Section</th><th>Attempted</th><th>Correct</th><th>Wrong</th><th>Score</th></tr></thead>
                  <tbody>
                    {result.sectionStats.map(s => (
                      <tr key={s.subject}>
                        <td>{s.subject}</td><td>{s.attempted}/{s.total}</td><td className="ok">{s.correct}</td><td className="bad">{s.wrong}</td><td><b>{s.score}</b> / {s.max}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <div className="cbt-filters">
            {[['all', 'All'], ['correct', 'Correct'], ['wrong', 'Wrong'], ['skipped', 'Skipped']].map(([k, l]) => (
              <button key={k} className={`cbt-filter ${resultFilter === k ? 'on' : ''}`} onClick={() => setResultFilter(k)}>{l}</button>
            ))}
          </div>

          <div className="cbt-review">
            {filtered.map(r => {
              const st = !r.isGraded ? 'ungraded' : (r.your === r.correct ? 'correct' : (r.your != null ? 'wrong' : 'skipped'))
              return (
                <article key={r.number} className={`cbt-card cbt-rq rq-${st}`}>
                  <header className="cbt-rq-head">
                    <span>Q{r.seq}{r.subject ? ` · ${r.subject}` : ''}</span>
                    <span className={`cbt-tag t-${st}`}>{st === 'correct' ? 'Correct' : st === 'wrong' ? 'Wrong' : st === 'skipped' ? 'Skipped' : 'Practice'}</span>
                  </header>
                  <QuestionBody q={r} letters={letters} review />
                  <div className="cbt-answer-row">
                    <span>Your answer: <b>{r.your != null ? letters[r.your] : '—'}</b></span>
                    {r.isGraded && <span>Correct: <b className="ok">{letters[r.correct]}</b></span>}
                  </div>
                  {r.options && r.isGraded && (
                    <p className="cbt-correct-line"><b>{letters[r.correct]}.</b> {r.options[r.correct]}</p>
                  )}
                </article>
              )
            })}
            {filtered.length === 0 && <p className="cbt-note cbt-center-text">Nothing in this filter.</p>}
          </div>

          <div className="cbt-result-actions">
            <button className="cbt-btn cbt-btn-primary" onClick={() => navigate(backPath)}><i className="material-icons">arrow_back</i> Back to tests</button>
          </div>
        </div>
      </Shell>
    )
  }

  // ── Test interface ──
  const secCounts = summarise(sec.start, sec.count)
  const localNo = currentQ - sec.start + 1
  const isLast = currentQ === questions.length - 1
  const initials = (user?.name || 'Candidate').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase()
  const urgent = timeLeft <= 300

  return (
    <Shell toggle={false}>
      <div className="cbt-app">
        <header className="cbt-top">
          <div className="cbt-brand">
            <span className="cbt-logo">CB</span>
            <div>
              <p className="cbt-eyebrow">[ {paper.title.toUpperCase()} ]</p>
              <p className="cbt-top-sub">{answers && Object.keys(answers).length} of {questions.length} answered</p>
            </div>
          </div>
          <div className={`cbt-timer ${urgent ? 'urgent' : ''}`} role="timer" aria-label="Time left">
            <i className="material-icons">schedule</i><span>{fmtTime(timeLeft)}</span>
          </div>
          <div className="cbt-top-actions">
            <ThemeToggle />
            <button className="cbt-btn cbt-btn-ghost cbt-palette-btn" onClick={() => setPaletteOpen(true)}><i className="material-icons">grid_view</i> Palette</button>
            <button className="cbt-btn cbt-btn-orange" onClick={() => setSummaryOpen(true)}>Submit test</button>
          </div>
        </header>

        <nav className="cbt-tabs" aria-label="Sections">
          {sections.map((s, si) => {
            const c = summarise(s.start, s.count)
            const done = c['answered'] + c['answered-marked']
            return (
              <button key={s.subject} className={`cbt-tab ${si === secIdx ? 'on' : ''}`} onClick={() => gotoSection(si)} aria-current={si === secIdx}>
                <span>{s.subject}</span><small>{done}/{s.count}</small>
              </button>
            )
          })}
        </nav>

        <div className="cbt-main">
          <main className="cbt-qpanel">
            <article className="cbt-qcard" key={q.number}>
              <div className="cbt-qhead">
                <div>
                  <p className="cbt-eyebrow">[ SECTION · {sec.subject.toUpperCase()} ]</p>
                  <h2 className="cbt-qno">Question {localNo} <small>of {sec.count}</small></h2>
                </div>
                <div className="cbt-qhead-right">
                  <span className="cbt-marks">+{markRight} / −{markWrong}</span>
                  <button className={`cbt-markbtn ${marked[q.number] ? 'on' : ''}`} onClick={toggleMark} aria-pressed={!!marked[q.number]}>
                    <i className="material-icons">{marked[q.number] ? 'bookmark' : 'bookmark_border'}</i>
                    {marked[q.number] ? 'Marked for review' : 'Mark for review'}
                  </button>
                </div>
              </div>
              <div className="cbt-qbody">
                <QuestionBody q={q} letters={letters} selected={answers[q.number]} onSelect={select} />
              </div>
            </article>

            <div className="cbt-actions">
              <button className="cbt-btn cbt-btn-ghost" onClick={goPrev} disabled={currentQ === 0}><i className="material-icons">chevron_left</i> Previous</button>
              <button className="cbt-btn cbt-btn-ghost" onClick={clear} disabled={answers[q.number] === undefined}>Clear response</button>
              <button className="cbt-btn cbt-btn-purple" onClick={markAndNext} disabled={isLast && !!marked[q.number]}>Mark for review &amp; next</button>
              <button className="cbt-btn cbt-btn-primary" onClick={goNext} disabled={isLast}>Save &amp; next <i className="material-icons">chevron_right</i></button>
            </div>
          </main>

          <aside className={`cbt-side ${paletteOpen ? 'open' : ''}`}>
            <button className="cbt-side-close" onClick={() => setPaletteOpen(false)} aria-label="Close palette"><i className="material-icons">close</i></button>
            <div className="cbt-cand">
              <span className="cbt-avatar">{initials}</span>
              <div><b>{user?.name || 'Candidate'}</b><small>{paper.title}</small></div>
            </div>
            <div className="cbt-palette-head">
              <p className="cbt-eyebrow">[ {sec.subject.toUpperCase()} ]</p>
              <span>{sec.count} questions</span>
            </div>
            <div className="cbt-legend">
              {STATUS_ORDER.map(s => (
                <span key={s} className="cbt-legend-item"><i className={`cbt-dot s-${s}`} /><b>{secCounts[s]}</b>{STATUS_LABEL[s]}</span>
              ))}
            </div>
            <div className="cbt-gridwrap">
              <div className="cbt-grid">
                {questions.slice(sec.start, sec.start + sec.count).map((qq, idx) => {
                  const i = sec.start + idx
                  return (
                    <button key={qq.number} className={`cbt-qbtn s-${statusOf(qq.number)} ${i === currentQ ? 'current' : ''}`}
                      onClick={() => { setCurrentQ(i); setPaletteOpen(false) }} aria-label={`Question ${idx + 1}: ${STATUS_LABEL[statusOf(qq.number)]}`}>
                      {idx + 1}
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>
          {paletteOpen && <div className="cbt-backdrop" onClick={() => setPaletteOpen(false)} />}
        </div>
      </div>

      {/* Submit summary */}
      {summaryOpen && (
        <div className="cbt-modal-wrap" role="dialog" aria-modal="true" aria-label="Submit test">
          <div className="cbt-modal">
            <p className="cbt-eyebrow">[ REVIEW BEFORE SUBMITTING ]</p>
            <h2 className="cbt-h2">Submit this test?</h2>
            <div className="cbt-tablewrap">
              <table className="cbt-summary">
                <thead>
                  <tr><th>Section</th><th>Total</th><th>Answered</th><th>Not answered</th><th>Marked</th><th>Answered &amp; marked</th><th>Not visited</th></tr>
                </thead>
                <tbody>
                  {sections.map(s => {
                    const c = summarise(s.start, s.count)
                    return (
                      <tr key={s.subject}>
                        <td>{s.subject}</td><td>{s.count}</td><td>{c['answered']}</td><td>{c['not-answered']}</td><td>{c['marked']}</td><td>{c['answered-marked']}</td><td>{c['not-visited']}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <p className="cbt-note">Time left: <b>{fmtTime(timeLeft)}</b>. You cannot change your answers after submitting.</p>
            <div className="cbt-modal-actions">
              <button className="cbt-btn cbt-btn-ghost" onClick={() => setSummaryOpen(false)}>Back to test</button>
              <button className="cbt-btn cbt-btn-orange" onClick={grade}>Yes, submit</button>
            </div>
          </div>
        </div>
      )}

      {/* Left full screen */}
      {fsLost && !result && (
        <div className="cbt-modal-wrap cbt-fs-wrap" role="alertdialog" aria-modal="true" aria-label="Return to full screen">
          <div className="cbt-modal cbt-fs">
            <i className="material-icons">fullscreen_exit</i>
            <h2 className="cbt-h2">You left full-screen mode</h2>
            <p className="cbt-note">The timer is still running. Return to full screen to continue your test.</p>
            <button className="cbt-btn cbt-btn-primary" onClick={async () => { const ok = await enterFullscreen(); if (ok) setFsLost(false) }}>
              <i className="material-icons">fullscreen</i> Return to full screen
            </button>
          </div>
        </div>
      )}
    </Shell>
  )
}

// Full-viewport light "paper" layer that sits above the app chrome.
function Shell({ children, scroll = false, toggle = true }) {
  return (
    <div className={`cbt-root ${scroll ? 'cbt-scroll' : ''}`}>
      <AmbientBackground />
      {toggle && <div className="cbt-corner"><ThemeToggle /></div>}
      {children}
    </div>
  )
}
