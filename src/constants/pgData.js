// NEET PG reference data used by the Percentile Generator and the PYQ page.
// Figures are the published ones as reported by public sources (see notes in the UI);
// the official percentile always comes from the NBEMS scorecard at natboard.edu.in.

export const NEET_PG_MAX_MARKS = 800
export const NBEMS_URL = 'https://natboard.edu.in'

// ── Marks → rank bands (NEET PG 2023, third-party published rank bands) ──────────────────
// [score, rank] anchor points, highest score first. Ranks between anchors are linearly interpolated.
export const SCORE_RANK_ANCHORS = [
  [705, 1], [695, 4], [693, 5], [655, 104], [654, 105], [600, 1214], [599, 1248],
  [550, 4790], [549, 4867], [500, 12008], [499, 12158], [450, 22855], [449, 23044],
  [400, 37173], [399, 37432], [351, 54477], [350, 54477], [301, 77922], [300, 77922],
  [251, 105559], [250, 106570], [151, 163314], [150, 163989], [101, 177500], [100, 177501], [1, 182352],
]

// Effective number of candidates the percentile is computed over. The published rank list ends at
// 182,352, but the published 50th-percentile cut-off (291) sits at about rank 83,000 in these bands,
// which implies ~166,000 candidates. We use the value that reproduces the published cut-off.
export const N_EFFECTIVE = 166000

// ── Qualifying cut-offs (scores out of 800) ──────────────────────────────────────────────
export const CUTOFFS = [
  { year: 2022, stage: 'Original', rows: { general: { pct: 50, score: 275 }, pwd: { pct: 45, score: 260 }, reserved: { pct: 40, score: 245 } } },
  { year: 2022, stage: 'Revised (Oct 2022)', rows: { general: { pct: 25, score: 201 }, pwd: { pct: 20, score: 186 }, reserved: { pct: 15, score: 169 } } },
  { year: 2023, stage: 'Original', rows: { general: { pct: 50, score: 291 }, pwd: { pct: 45, score: 274 }, reserved: { pct: 40, score: 257 } } },
  { year: 2025, stage: 'Original', rows: { general: { pct: 50, score: 276 }, pwd: { pct: 45, score: 255 }, reserved: { pct: 40, score: 235 } } },
  { year: 2025, stage: 'Revised for Round 3 (Jan 2026)', rows: { general: { pct: 7, score: 103 }, pwd: { pct: 5, score: 90 }, reserved: { pct: 0, score: -40 } } },
]
export const CATEGORY_LABELS = {
  general: 'General / EWS',
  pwd: 'General-PwBD',
  reserved: 'SC / ST / OBC (incl. PwBD)',
}

// ── Estimation helpers ───────────────────────────────────────────────────────────────────
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

// Linear interpolation of y over x for a sorted anchor list [[x, y], ...] (x strictly monotone either way).
function interpolate(points, x) {
  const desc = points[0][0] > points[points.length - 1][0]
  const first = points[0], last = points[points.length - 1]
  if (desc ? x >= first[0] : x <= first[0]) return first[1]
  if (desc ? x <= last[0] : x >= last[0]) return last[1]
  for (let i = 0; i < points.length - 1; i++) {
    const [x1, y1] = points[i], [x2, y2] = points[i + 1]
    const inside = desc ? (x <= x1 && x >= x2) : (x >= x1 && x <= x2)
    if (inside) return x1 === x2 ? y1 : y1 + ((x - x1) / (x2 - x1)) * (y2 - y1)
  }
  return last[1]
}

const RANK_SCORE_ANCHORS = SCORE_RANK_ANCHORS.map(([s, r]) => [r, s]).filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0])

export function rankFromScore(score) {
  return Math.round(interpolate(SCORE_RANK_ANCHORS, clamp(score, 1, 705)))
}
export function scoreFromRank(rank) {
  return Math.round(interpolate(RANK_SCORE_ANCHORS, clamp(rank, 1, 182352)))
}
export function percentileFromRank(rank) {
  return clamp(((N_EFFECTIVE - rank) / N_EFFECTIVE) * 100, 0, 100)
}
export function estimateFromScore(score) {
  if (score <= 0) return { score, rank: null, percentile: 0 }
  const rank = rankFromScore(score)
  return { score, rank, percentile: percentileFromRank(rank) }
}
export function estimateFromRank(rank) {
  const score = scoreFromRank(rank)
  return { score, rank, percentile: percentileFromRank(rank) }
}
