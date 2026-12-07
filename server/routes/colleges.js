import express from 'express'
import fs from 'node:fs'

// Curated, sourced profiles of medical colleges / health-science universities in Bengaluru.
// The data is a versioned file (server/data/bangaloreColleges.json) rather than DB rows so it can be
// reviewed in git and shipped with the code. Public info only — no auth required.
const FILE = new URL('../data/bangaloreColleges.json', import.meta.url)

let cache = null
const load = () => {
  if (cache) return cache
  const raw = JSON.parse(fs.readFileSync(FILE, 'utf8'))
  cache = {
    verifiedOn: raw.verifiedOn || null,
    colleges: Array.isArray(raw.colleges) ? raw.colleges : [],
  }
  return cache
}

// Only sum when every programme has a published intake — a partial sum would understate the total.
const sumIntake = (list) => {
  const items = list || []
  return items.length && items.every(x => Number.isFinite(x?.intake))
    ? items.reduce((a, x) => a + x.intake, 0)
    : null
}

const summarize = (c) => {
  const ugCourses = c.ug?.courses || []
  const mbbs = ugCourses.find(x => /^mbbs/i.test(x.course || ''))
  const pgProgrammes = c.pg?.programmes || []
  return {
    slug: c.slug,
    name: c.name,
    shortName: c.shortName || '',
    kind: c.kind,
    ownership: c.ownership,
    city: c.city,
    state: c.state,
    established: c.established ?? null,
    affiliation: c.affiliation || '',
    website: c.website || '',
    about: c.about || '',
    mbbsIntake: mbbs?.intake ?? null,
    ugCourses: ugCourses.map(x => x.course).filter(Boolean),
    pgIntake: c.pg?.totalIntake ?? sumIntake(pgProgrammes),
    pgCount: pgProgrammes.length,
    ssCount: (c.superSpecialty?.programmes || []).length,
    hospitalBeds: c.hospital?.beds ?? null,
    feeCount: (c.fees || []).length,
  }
}

// Most useful first for a NEET student: MBBS colleges (government before private), then institutes,
// then universities; ties alphabetical. The dashboard preview takes the head of this list.
const GOVERNMENT = new Set(['Government', 'ESIC', 'Central / Autonomous'])
const tier = (c) => {
  // "Runs MBBS": a medical college listing MBBS, or a university with a published MBBS intake
  // (a body like RGUHS that only affiliates and awards degrees doesn't count).
  const runsMbbs = c.mbbsIntake !== null || (c.kind === 'medical-college' && c.ugCourses.some(x => /^mbbs/i.test(x)))
  const base = runsMbbs ? 0 : c.kind === 'university' ? 4 : 2
  return base + (GOVERNMENT.has(c.ownership) ? 0 : 1)
}
const byRelevance = (a, b) => tier(a) - tier(b) || a.name.localeCompare(b.name)

const router = express.Router()

// GET /api/colleges/bangalore — directory (summaries)
router.get('/bangalore', (req, res) => {
  try {
    const { colleges, verifiedOn } = load()
    res.set('Cache-Control', 'public, max-age=300')
    res.json({ verifiedOn, count: colleges.length, colleges: colleges.map(summarize).sort(byRelevance) })
  } catch (err) {
    console.error('Bangalore colleges load error:', err)
    res.status(500).json({ error: 'Failed to load colleges' })
  }
})

// GET /api/colleges/bangalore/:slug — full profile
router.get('/bangalore/:slug', (req, res) => {
  try {
    const college = load().colleges.find(c => c.slug === req.params.slug)
    if (!college) return res.status(404).json({ error: 'College not found' })
    res.set('Cache-Control', 'public, max-age=300')
    res.json(college)
  } catch (err) {
    console.error('Bangalore college load error:', err)
    res.status(500).json({ error: 'Failed to load college' })
  }
})

export default router
