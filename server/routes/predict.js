import express from 'express'
import { verifyToken } from '../middleware/auth.js'

const router = express.Router()

// ── Predictor tier access ───────────────────────────────────────────────────
// Per-account run counts ("Pro: rank x2 / college x1", "Free: rank x1 / college locked")
// are enforced on the client (no DB column needed). The SERVER enforces feature
// access by tier: UG/MBBS College Predictor searches are free, while PG College
// Predictor searches are PRO/ADMIN only. The Rank Predictor is available to any
// logged-in user. Tier comes from existing role/isPro columns.
const tierOf = (u) => (u && u.role === 'ADMIN' ? 'ADMIN' : (u && u.isPro ? 'PRO' : 'FREE'))

// A student's data level always comes from their profile (UG unless they chose PG).
// The client never gets to pick it: a UG student only sees UG data, a PG student only PG.
// Admins may browse either level via `requestedType`.
const studentLevel = (u) => (u && u.ugOrPg === 'PG' ? 'PG' : 'UG')

// Returns { ok, status?, error?, tier, level }. `gatePg` blocks FREE users on PG data.
async function checkAccess(userId, { requestedType, gatePg = false } = {}) {
  const u = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, isPro: true, ugOrPg: true, bestRank: true, category: true },
  })
  if (!u) return { ok: false, status: 404, error: 'User not found' }
  const tier = tierOf(u)
  const asked = normCourseType(requestedType)
  const level = tier === 'ADMIN' && asked ? asked.toUpperCase() : studentLevel(u)
  if (gatePg && level === 'PG' && tier === 'FREE') {
    return { ok: false, status: 403, limitReached: true, tier, level,
      error: 'PG College Predictor is a PRO feature. Get a PG package to unlock it.' }
  }
  return { ok: true, tier, level, user: u }
}

// NEET rank bracket table (score → rank range)
// Based on official NEET 2024 statistics
const RANK_BRACKETS = [
  { minScore: 700, maxScore: 720, minRank: 1,     maxRank: 100   },
  { minScore: 680, maxScore: 699, minRank: 101,   maxRank: 500   },
  { minScore: 660, maxScore: 679, minRank: 501,   maxRank: 1500  },
  { minScore: 640, maxScore: 659, minRank: 1501,  maxRank: 3000  },
  { minScore: 620, maxScore: 639, minRank: 3001,  maxRank: 5000  },
  { minScore: 600, maxScore: 619, minRank: 5001,  maxRank: 8000  },
  { minScore: 580, maxScore: 599, minRank: 8001,  maxRank: 12000 },
  { minScore: 560, maxScore: 579, minRank: 12001, maxRank: 18000 },
  { minScore: 540, maxScore: 559, minRank: 18001, maxRank: 25000 },
  { minScore: 520, maxScore: 539, minRank: 25001, maxRank: 35000 },
  { minScore: 500, maxScore: 519, minRank: 35001, maxRank: 50000 },
  { minScore: 480, maxScore: 499, minRank: 50001, maxRank: 70000 },
  { minScore: 460, maxScore: 479, minRank: 70001, maxRank: 95000 },
  { minScore: 440, maxScore: 459, minRank: 95001, maxRank: 130000},
  { minScore: 420, maxScore: 439, minRank: 130001,maxRank: 170000},
  { minScore: 400, maxScore: 419, minRank: 170001,maxRank: 220000},
  { minScore: 360, maxScore: 399, minRank: 220001,maxRank: 350000},
  { minScore: 300, maxScore: 359, minRank: 350001,maxRank: 550000},
  { minScore: 0,   maxScore: 299, minRank: 550001,maxRank: 900000},
]

// College eligibility brackets
import { prisma } from '../utils/db.js'

// Category group label → actual DB values per state table
const CATEGORY_MAPPING = {
  "Central": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"],
    "PwD": ["GEN0PwD", "OBC0PwD", "SC0PwD", "ST0PwD", "EWS0PwD"],
    "AFMS": ["AFMS0Priority III", "AFMS0Priority IV"]
  },
  "open_states": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"],
    "PwD": ["GEN0PwD", "OBC0PwD", "SC0PwD", "ST0PwD", "EWS0PwD"]
  },
  // Each state list = Central codes UNION state-specific codes
  // so rows using central coding (e.g. DNB seats) and state coding (govt seats) are both found
  "karnatakas": {
    "GEN": ["GEN", "OPEN", "UR", "GM", "GMH", "GMK", "GMKH", "GMR", "GMRH", "OPEN-GEN", "OPEN-FEM", "OPN"],
    "OBC": ["OBC", "1G", "1H", "1K", "1KH", "1R", "1RH", "2AG", "2AH", "2AK", "2AKH", "2AR", "2ARH", "2BG", "2BH", "2BK", "2BKH", "2BR", "2BRH", "3AG", "3AH", "3AK", "3AKH", "3AR", "3ARH", "3BG", "3BH", "3BK", "3BKH", "3BR", "3BRH"],
    "SC": ["SC", "SCG", "SCH", "SCK", "SCKH", "SCR", "SCRH"],
    "ST": ["ST", "STG", "STH", "STK", "STKH", "STR", "STRH"],
    "EWS": ["EWS"],
    "MANAGEMENT/NRI": ["GMP", "GMPH", "NRI"]
  },
  "andhra_pradeshes": {
    "GEN": ["GEN", "OPEN", "UR", "OC", "OC Open", "OC Serv", "OPEN-GEN", "OPEN-FEM", "OP", "Open"],
    "OBC/BC": ["OBC", "BC", "BC Open", "BC Serv", "BC Service", "BCA-GEN", "BCB-GEN", "BCC-GEN", "BCD-GEN", "BCE-GEN", "BCM"],
    "SC": ["SC", "SC Open", "SC Serv", "SC Service", "SC-OP", "SC-PH"],
    "ST": ["ST", "ST Open", "ST Serv", "ST Service", "ST-OP", "ST-PH"],
    "EWS": ["EWS", "EWS Open", "EWS Service", "EWS-PH"],
    "MINORITY": ["Christian Minority", "Malayalam Minority", "Telugu Minority", "BCM"],
    "MANAGEMENT/NRI": ["CAT B1", "CAT B2", "CAT C(NRI)", "CA NRI", "MNG", "MQ", "MQ1", "MQ2", "MQ3", "NQ-NRI", "NRI"]
  },
  "telanganas": {
    "GEN": ["GEN", "OPEN", "UR", "OC", "OC Open", "OC Serv", "OPEN-GEN", "OPEN-FEM", "OP", "Open"],
    "OBC/BC": ["OBC", "BC", "BC Open", "BC Serv", "BC Service", "BCA-GEN", "BCB-GEN", "BCC-GEN", "BCD-GEN", "BCE-GEN", "BCM"],
    "SC": ["SC", "SC Open", "SC Serv", "SC Service", "SC-OP", "SC-PH"],
    "ST": ["ST", "ST Open", "ST Serv", "ST Service", "ST-OP", "ST-PH"],
    "EWS": ["EWS", "EWS Open", "EWS Service", "EWS-PH"],
    "MINORITY": ["Christian Minority", "Malayalam Minority", "Telugu Minority", "BCM"],
    "MANAGEMENT/NRI": ["CAT B1", "CAT B2", "CAT C(NRI)", "CA NRI", "MNG", "MQ", "MQ1", "MQ2", "MQ3", "NQ-NRI", "NRI"]
  },
  "tamil_nadus": {
    "GEN": ["GEN", "OPEN", "UR", "OC", "BC", "BCM", "MBC"],
    "SC": ["SC", "SCA"],
    "ST": ["ST"],
    "EWS": ["EWS"],
    "MINORITY": ["Christian Minority", "Malayalam Minority", "Telugu Minority", "Minority"],
    "MANAGEMENT/NRI": ["NRI", "Management", "MGT", "NRI Lapsed"]
  },
  "maharashtras": {
    "GEN": ["GEN", "OPEN", "UR", "UR Open"],
    "OBC/SEBC": ["OBC", "SEBC", "NT1", "NT2", "NT3", "VJ", "VJA"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"],
    "SPECIAL": ["DEF1", "DEF2", "DEF3", "PH", "CAP"]
  },
  "gujarats": {
    "GEN": ["GEN", "OPEN", "UR", "OP", "GQ-OP", "IQ-OP", "UQ-OP"],
    "SC": ["SC", "GQ-SC", "IQ-SC", "UQ-SC"],
    "ST": ["ST", "GQ-ST", "IQ-ST", "UQ-ST"],
    "EWS": ["EWS", "GQ-EW", "IQ-EW", "UQ-EW"],
    "SEBC/OBC": ["OBC", "GQ-SE", "IQ-SE", "UQ-SE", "SE", "SEBC"]
  },
  "kerlas": {
    "GEN": ["GEN", "OPEN", "UR", "SM"],
    "OBC": ["OBC", "EZ", "MU", "LC", "BH", "BX", "OEC", "SEBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "west_bengals": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "OBC-A", "OBC-B"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "uttar_pradeshes": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "OBC-NCL"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "madhya_pradeshes": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "OBC-NCL"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "bihars": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "BC", "EBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "rajasthans": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "SBC", "MBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "delhis": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "OBC-NCL"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "odishas": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "SEBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "haryanas": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "BC-A", "BC-B"],
    "SC": ["SC"],
    "EWS": ["EWS"]
  },
  "punjabs": {
    "GEN": ["GEN", "OPEN", "UR"],
    "SC": ["SC", "SC (1st Priority)", "SC (2nd Priority)"],
    "BC": ["BC"],
    "EWS": ["EWS"]
  },
  "himachal_pradeshes": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "jammu_and_kashmirs": {
    "GEN": ["GEN", "OPEN", "UR", "OM"],
    "OBC": ["OBC", "ALC/IB", "RBA"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "uttarakhands": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "OBC-NCL"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "jharkhands": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "BC1", "BC2"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "chhattisgarhs": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "assams": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC", "MOBC"],
    "SC": ["SC"],
    "ST": ["ST", "STP", "STH"],
    "EWS": ["EWS"]
  },
  "manipurs": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "tripuras": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "sikkims": {
    "GEN": ["GEN", "OPEN", "UR", "SL"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "pondicherries": {
    "GEN": ["GEN", "OPEN", "UR", "OC"],
    "OBC": ["OBC", "BC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "arunachal_pradeshes": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "goas": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  },
  "chandigarhs": {
    "GEN": ["GEN", "OPEN", "UR"],
    "OBC": ["OBC"],
    "SC": ["SC"],
    "ST": ["ST"],
    "EWS": ["EWS"]
  }
}

// Expand a category group label (e.g., "GEN") to the actual DB values for that state.
// Returns an array if expansion found, null if category is already a specific DB value.
function expandCategory(category, tableKey) {
  if (!category || category === 'All') return null
  const stateCats = CATEGORY_MAPPING[tableKey]
  if (stateCats && stateCats[category]) return stateCats[category]
  const centralCats = CATEGORY_MAPPING["Central"]
  if (centralCats && centralCats[category]) return centralCats[category]
  return null
}

// POST /api/predict/rank — predict rank and matching colleges (auth + usage-limited)
router.post('/rank', verifyToken, async (req, res) => {
  try {
    const { score, category = 'General' } = req.body

    // The score→rank model is NEET UG (720 marks, UG brackets). Not valid for PG students.
    const who = await checkAccess(req.user.userId)
    if (!who.ok) return res.status(who.status).json(who)
    if (who.level === 'PG' && who.tier !== 'ADMIN') {
      return res.status(403).json({
        error: 'The Rank Predictor is for NEET UG. NEET PG ranks come from your NBEMS scorecard — enter your rank in My Profile and use the College Predictor.',
      })
    }

    if (score === undefined || score < 0 || score > 720) {
      return res.status(400).json({ error: 'Score must be between 0 and 720' })
    }

    // Find rank bracket
    const bracket = RANK_BRACKETS.find(b => score >= b.minScore && score <= b.maxScore)
      || RANK_BRACKETS[RANK_BRACKETS.length - 1]

    // Estimate rank midpoint
    const estimatedRank = Math.round((bracket.minRank + bracket.maxRank) / 2)

    // Apply category adjustment (OBC -5%, SC/ST -15% rank improvement)
    let adjustedRank = estimatedRank
    if (category === 'OBC') adjustedRank = Math.round(estimatedRank * 0.85)
    if (category === 'SC' || category === 'ST') adjustedRank = Math.round(estimatedRank * 0.60)

    // Find eligible colleges directly from Neon PostgreSQL!
    // We look for allotments where the closing rank (aiRank) is greater than or equal to the student's adjustedRank
    // The College table mixes UG and PG colleges: this is the NEET UG predictor, so UG only.
    const ugOnly = { college: { type: { equals: 'ug', mode: 'insensitive' } } }
    const candidates = await prisma.collegeAllotment.findMany({
      where: {
        ...ugOnly,
        aiRank: { gte: adjustedRank },
        category: category !== 'General' ? { contains: category } : undefined
      },
      include: { college: true },
      orderBy: { aiRank: 'asc' },
      take: 60
    })
    // One row per college (their closest cutoff), top 8.
    const seenColleges = new Set()
    const dbAllotments = candidates.filter(a => {
      if (seenColleges.has(a.college.name)) return false
      seenColleges.add(a.college.name)
      return true
    }).slice(0, 8)

    const eligibleColleges = dbAllotments.map(a => ({
      name: a.college.name,
      state: a.college.state || 'All India',
      type: a.college.type || 'Government',
      minRank: Math.max(1, a.aiRank - 1500),
      maxRank: a.aiRank
    }))

    // Approximate total eligibility based on a count query
    const totalEligibleCount = await prisma.collegeAllotment.count({
      where: { ...ugOnly, aiRank: { gte: adjustedRank } }
    })

    // Percentile (approximate with 200 total marks)
    const percentile = Math.max(0, Math.min(100, Math.round((1 - adjustedRank / 1000000) * 100 * 10) / 10))

    res.json({
      score,
      category,
      estimatedRank: adjustedRank,
      rankRange: { min: bracket.minRank, max: bracket.maxRank },
      percentile,
      eligibleColleges: eligibleColleges,
      totalEligible: Math.max(eligibleColleges.length, totalEligibleCount),
    })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Prediction failed' })
  }
})

// Helper to get table name from closing_ranks safely
// UG/PG normaliser: the DB stores `type` as lowercase 'ug' / 'pg'.
function normCourseType(courseType) {
  const t = String(courseType || '').toLowerCase()
  return t === 'ug' || t === 'pg' ? t : null
}

async function getTableName(state, counsellingType, courseType) {
  // PG all-India (MCC/AIQ) cutoffs live in `all_indias` (AIQ, DNB Post MBBS, NBE Diploma, ...).
  // `open_states` only holds state-quota seats, so it is the wrong source for PG MCC.
  const isPg = normCourseType(courseType) === 'pg'
  if (counsellingType === 'MCC' || state === 'All India' || state === 'open_states' || !state || state === 'All') {
    return isPg ? 'all_indias' : 'open_states'
  }
  
  // Direct match to closing_ranks table
  const records = await prisma.$queryRawUnsafe(`SELECT table_name FROM closing_ranks WHERE state_name = $1 OR table_name = $1 LIMIT 1`, state)
  if (records && records.length > 0 && records[0].table_name) {
    return records[0].table_name
  }
  
  // Fallback map for common ones
  const map = {
    'karnatakas': 'karnatakas', 'andhra_pradeshes': 'andhra_pradeshes', 'delhis': 'delhis',
    'maharashtras': 'maharashtras', 'uttar_pradeshes': 'uttar_pradeshes', 'telanganas': 'telanganas',
    'tamil_nadus': 'tamil_nadus', 'west_bengals': 'west_bengals', 'gujarats': 'gujarats'
  }
  return map[state] || 'open_states'
}

// GET /api/predict/categories — get distinct categories for a state
router.get('/categories', verifyToken, async (req, res) => {
  try {
    const { state, counsellingType } = req.query;
    const who = await checkAccess(req.user.userId, { requestedType: req.query.courseType })
    if (!who.ok) return res.status(who.status).json([])
    const tableName = await getTableName(state, counsellingType, who.level)
    const ct = normCourseType(who.level)

    // Sanitize table name to prevent SQL injection
    if (!/^[a-zA-Z_]+$/.test(tableName)) return res.json([])

    const rows = await prisma.$queryRawUnsafe(`
      SELECT DISTINCT "category" AS cat
      FROM "${tableName}"
      WHERE "category" IS NOT NULL ${ct ? 'AND LOWER(type) = $1' : ''}
      ORDER BY "category" ASC
    `, ...(ct ? [ct] : []))
    res.json(rows.map(r => r.cat))
  } catch (err) {
    console.error('Failed to fetch categories:', err)
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
})

// GET /api/predict/quotas — get distinct quotas for a state
router.get('/quotas', verifyToken, async (req, res) => {
  try {
    const { state, counsellingType } = req.query;
    const who = await checkAccess(req.user.userId, { requestedType: req.query.courseType })
    if (!who.ok) return res.status(who.status).json([])
    const tableName = await getTableName(state, counsellingType, who.level)
    const ct = normCourseType(who.level)

    if (!/^[a-zA-Z_]+$/.test(tableName)) return res.json([])

    const rows = await prisma.$queryRawUnsafe(`
      SELECT DISTINCT "quota" AS qt
      FROM "${tableName}"
      WHERE "quota" IS NOT NULL ${ct ? 'AND LOWER(type) = $1' : ''}
      ORDER BY "quota" ASC
    `, ...(ct ? [ct] : []))
    res.json(rows.map(r => r.qt))
  } catch (err) {
    console.error('Failed to fetch quotas:', err)
    res.status(500).json({ error: 'Failed to fetch quotas' });
  }
})

// GET /api/predict/colleges — get list of college names
router.get('/colleges', verifyToken, async (req, res) => {
  try {
    const { state, counsellingType } = req.query;
    const who = await checkAccess(req.user.userId, { requestedType: req.query.courseType })
    if (!who.ok) return res.status(who.status).json([])
    const tableName = await getTableName(state, counsellingType, who.level)
    const ct = normCourseType(who.level)
    if (!/^[a-zA-Z_]+$/.test(tableName)) return res.json([])

    const rows = await prisma.$queryRawUnsafe(`
      SELECT DISTINCT college AS name
      FROM "${tableName}"
      WHERE college IS NOT NULL ${ct ? 'AND LOWER(type) = $1' : ''}
      ORDER BY college ASC
    `, ...(ct ? [ct] : []))
    res.json(rows.map(c => c.name));
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to fetch colleges' });
  }
})

// GET /api/predict/recommendations — PG dashboard "Top Recommendations", from real cutoff data.
// Best AIQ seats (latest year) the student's rank + category can still reach, i.e. the most
// competitive closing ranks that are still >= their rank. UG keeps the admin-curated list.
router.get('/recommendations', verifyToken, async (req, res) => {
  try {
    const who = await checkAccess(req.user.userId)
    if (!who.ok) return res.status(who.status).json(who)
    if (who.level !== 'PG') return res.json({ level: who.level, items: [] })

    const rank = Number(who.user.bestRank)
    if (!rank || rank < 1) return res.json({ level: 'PG', needsRank: true, items: [] })

    const cats = expandCategory(who.user.category || 'GEN', 'all_indias') || ['GEN', 'OPEN', 'UR']
    const rounds = Array.from({ length: 10 }, (_, i) =>
      `CAST(NULLIF(regexp_replace(r${i + 1}, '\\D.*', ''), '') AS INTEGER)`).join(', ')

    const rows = await prisma.$queryRawUnsafe(`
      SELECT college, state, course, cutoff FROM (
        SELECT college, state, course, GREATEST(${rounds}) AS cutoff
        FROM all_indias
        WHERE LOWER(type) = 'pg'
          AND quota = 'AIQ'
          AND year = (SELECT MAX(year) FROM all_indias WHERE LOWER(type) = 'pg')
          AND category IN (${cats.map((_, i) => `$${i + 2}`).join(', ')})
      ) t
      WHERE cutoff >= $1
      ORDER BY cutoff ASC
      LIMIT 40
    `, rank, ...cats)

    // One row per college (their most competitive branch), top 3 colleges.
    const seen = new Set()
    const items = []
    for (const r of rows) {
      if (seen.has(r.college)) continue
      seen.add(r.college)
      items.push({ name: r.college, state: r.state || '', course: r.course, cutoff: Number(r.cutoff) })
      if (items.length === 3) break
    }
    res.json({ level: 'PG', items })
  } catch (err) {
    console.error('PG recommendations error:', err)
    res.json({ level: 'PG', items: [] })
  }
})

// GET /api/predict/courses — distinct branches (MBBS/BDS for UG; MD/MS/DNB specialities for PG)
router.get('/courses', verifyToken, async (req, res) => {
  try {
    const { state, counsellingType } = req.query;
    const who = await checkAccess(req.user.userId, { requestedType: req.query.courseType })
    if (!who.ok) return res.status(who.status).json([])
    const tableName = await getTableName(state, counsellingType, who.level)
    const ct = normCourseType(who.level)
    if (!/^[a-zA-Z_]+$/.test(tableName)) return res.json([])

    const rows = await prisma.$queryRawUnsafe(`
      SELECT DISTINCT course AS name
      FROM "${tableName}"
      WHERE course IS NOT NULL ${ct ? 'AND LOWER(type) = $1' : ''}
      ORDER BY course ASC
    `, ...(ct ? [ct] : []))
    res.json(rows.map(c => c.name))
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to fetch courses' })
  }
})

// POST /api/predict/college — detailed college search
router.post('/college', verifyToken, async (req, res) => {
  try {
    const { rank, state, courseType, counsellingType, category, quota, collegeName, budget, instType, course, limit } = req.body

    if (!rank || rank < 0) {
      return res.status(400).json({ error: 'Valid rank is required' })
    }

    // Level is enforced from the student's profile, whatever the client sent.
    const gate = await checkAccess(req.user.userId, { requestedType: courseType, gatePg: true })
    if (!gate.ok) return res.status(gate.status).json(gate)
    const lockedType = gate.level   // 'UG' | 'PG'

    const tableName = await getTableName(state, counsellingType, lockedType)
    if (!/^[a-zA-Z_]+$/.test(tableName)) return res.status(400).json({ error: 'Invalid state' })

    const dbLimit = parseInt(limit) || 20
    const catCol = 'category'
    const rankInt = parseInt(rank)

    // Build the WHERE clause dynamically
    let whereClauses = []
    let params = []
    let pIdx = 1

    // Category filter — expand group labels (e.g. "GEN" → ["GM","GMH",...] for Karnataka)
    if (category && category !== 'All') {
      const expanded = expandCategory(category, tableName)
      const cats = expanded || category.split(',').map(c => c.trim())
      if (cats.length > 1) {
        const placeholders = cats.map(() => `$${pIdx++}`).join(', ')
        whereClauses.push(`"${catCol}" IN (${placeholders})`)
        params.push(...cats)
      } else {
        whereClauses.push(`"${catCol}" ILIKE $${pIdx++}`)
        params.push(`%${cats[0]}%`)
      }
    }

    // Quota filter — exact case-insensitive match (values come from DB dropdown, no wildcards)
    if (quota && quota !== 'All') {
      whereClauses.push(`"quota" ILIKE $${pIdx++}`)
      params.push(quota)
    }

    // UG/PG filter: every cutoff table (open_states, all_indias and each state table)
    // stores `type` as 'ug' / 'pg', so filter on it everywhere.
    const ct = normCourseType(lockedType)
    if (ct) {
      whereClauses.push(`LOWER(type) = $${pIdx++}`)
      params.push(ct)
    }

    // Branch filter (e.g. MBBS, BDS, GENERAL MEDICINE, RADIO DIAGNOSIS) — exact match from DB dropdown
    if (course && course !== 'All') {
      whereClauses.push(`course ILIKE $${pIdx++}`)
      params.push(course)
    }

    // College Name filter
    if (collegeName && collegeName.trim() && collegeName !== 'All') {
      whereClauses.push(`college ILIKE $${pIdx++}`)
      params.push(`%${collegeName.trim()}%`)
    }

    // Budget filter
    if (budget && Number(budget) > 0) {
      whereClauses.push(`CAST(NULLIF(regexp_replace(course_fee::text, '\\D', '', 'g'), '') AS INTEGER) <= $${pIdx++}`)
      params.push(Number(budget))
    }

    // Rank logic: Check if ANY round cutoff is >= the user's rank
    // For r1 to r10, extract digits and cast to integer.
    const rankChecks = []
    for (let i = 1; i <= 10; i++) {
      rankChecks.push(`CAST(NULLIF(regexp_replace(r${i}, '\\D.*', ''), '') AS INTEGER) >= $${pIdx}`)
    }
    whereClauses.push(`(${rankChecks.join(' OR ')})`)
    params.push(rankInt)

    const whereStr = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : ''

    const query = `
      SELECT id, college, state, type, course, beds, course_fee, quota, "${catCol}" as category, year, round, r1, r2, r3, r4, r5, r6, r7, r8, r9, r10
      FROM "${tableName}"
      ${whereStr}
      ORDER BY college ASC, course ASC, year DESC
      LIMIT ${dbLimit}
    `
    const dbAllotments = await prisma.$queryRawUnsafe(query, ...params)

    const colleges = dbAllotments.map(a => {
      // Find the best valid rank from rounds
      let maxR = 0
      for (let i = 1; i <= 10; i++) {
        if (a[`r${i}`]) {
          const val = parseInt(a[`r${i}`].replace(/\D.*$/, ''), 10)
          if (!isNaN(val) && val >= rankInt && val > maxR) {
            maxR = val
          }
        }
      }
      return {
        name: a.college,
        state: a.state || state || 'All India',
        type: a.type || 'ug',
        course: a.course || null,
        beds: a.beds ?? null,
        category: a.category,
        quota: a.quota,
        year: a.year || '2023',
        course_fee: a.course_fee,
        maxRank: maxR || null,
        rounds: {
          r1: a.r1, r2: a.r2, r3: a.r3, r4: a.r4, 
          r5: a.r5, r6: a.r6, r7: a.r7, r8: a.r8, r9: a.r9, r10: a.r10
        }
      }
    })

    // Count total matches
    const countQuery = `SELECT COUNT(*) as cnt FROM "${tableName}" ${whereStr}`
    const countRes = await prisma.$queryRawUnsafe(countQuery, ...params)
    const total = countRes[0]?.cnt ? parseInt(countRes[0].cnt.toString()) : 0

    res.json({ rank, colleges, total })
  } catch (err) {
    console.error('College prediction error:', err)
    res.status(500).json({ error: 'College prediction failed' })
  }
})

export default router
