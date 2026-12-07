import express from 'express'
import { prisma } from '../utils/db.js'
import { verifyToken, requireAdmin } from '../middleware/auth.js'

const router = express.Router()

// All routes in this file require both authentication and ADMIN role
router.use(verifyToken)
router.use(requireAdmin)

// Get all users
router.get('/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      select: { id: true, name: true, email: true, phone: true, role: true, isPro: true, proExpiresAt: true, ugOrPg: true, createdAt: true, bestRank: true, rankUpdates: true },
      orderBy: { createdAt: 'desc' }
    })
    res.json(users)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' })
  }
})

// Update user details (e.g., promote to Admin, make Pro)
router.patch('/users/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { role, isPro, rankUpdates } = req.body

    const data = {}
    if (role !== undefined) data.role = role
    if (isPro !== undefined) {
      data.isPro = isPro
      data.proExpiresAt = null // a manual toggle is open-ended; payment-granted PRO is the only kind with an end date
    }
    // Admin can reset a student's rank-update counter (e.g. to 0) to grant more changes.
    if (rankUpdates !== undefined) data.rankUpdates = Number(rankUpdates)

    const updatedUser = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, isPro: true, proExpiresAt: true, bestRank: true, rankUpdates: true }
    })
    res.json(updatedUser)
  } catch (err) {
    if (err.code === 'P2025') {
       return res.status(404).json({ error: 'User not found' })
    }
    res.status(500).json({ error: 'Failed to update user' })
  }
})

// Delete user
router.delete('/users/:id', async (req, res) => {
  try {
    const { id } = req.params

    // Prevent admin from deleting themselves (basic safety)
    if (id === req.user.userId) {
      return res.status(400).json({ error: 'Cannot delete your own admin account' })
    }

    await prisma.user.delete({ where: { id } })
    res.json({ message: 'User deleted successfully' })
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' })
  }
})

// ─── Payments (UPI payments reported by students) ─────────────────────────────
const DAY_MS = 86_400_000
const DEFAULT_PRO_DAYS = 365 // validity of a premium plan unless the admin enters another number when verifying
const PRO_SERVICE = /premium plan/i // 'Premium Plan' / 'PG Premium Plan' unlock PRO; e.g. 'Expert Counselling' is a one-off session
// List every submission, newest first, plus totals. Only VERIFIED payments count as revenue.
router.get('/payments', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({ orderBy: { createdAt: 'desc' } })
    // The student's current PRO state, so the admin sees what verifying will extend.
    const ids = [...new Set(payments.map(p => p.userId).filter(Boolean))]
    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, isPro: true, proExpiresAt: true } })
    const proOf = new Map(users.map(u => [u.id, { isPro: u.isPro, proExpiresAt: u.proExpiresAt }]))
    const sum = (list) => list.reduce((a, p) => a + (p.amount || 0), 0)
    const by = (s) => payments.filter(p => p.status === s)
    res.json({
      summary: {
        total: payments.length,
        pending: by('PENDING').length,
        verified: by('VERIFIED').length,
        rejected: by('REJECTED').length,
        verifiedAmount: sum(by('VERIFIED')),
        pendingAmount: sum(by('PENDING')),
      },
      payments: payments.map(p => ({ ...p, grantsPro: PRO_SERVICE.test(p.service), userPro: proOf.get(p.userId) || null })),
    })
  } catch (err) {
    console.error('Admin payments error:', err)
    res.status(500).json({ error: 'Failed to fetch payments' })
  }
})

// Verify / reject a payment (or put it back to pending), with an optional note.
// Verifying a premium-plan payment switches the student to PRO for `proDays` days (default 365),
// stacking on top of any PRO time they still have. Moving it off VERIFIED takes those days back.
router.patch('/payments/:id', async (req, res) => {
  try {
    const { status, adminNote } = req.body
    if (status !== undefined && !['PENDING', 'VERIFIED', 'REJECTED'].includes(status)) return res.status(400).json({ error: 'Invalid status' })

    let days = DEFAULT_PRO_DAYS
    if (req.body.proDays !== undefined && req.body.proDays !== null && req.body.proDays !== '') {
      days = Number(req.body.proDays)
      if (!Number.isInteger(days) || days < 1 || days > 3650) return res.status(400).json({ error: 'PRO duration must be a whole number of days between 1 and 3650' })
    }

    const out = await prisma.$transaction(async (tx) => {
      const cur = await tx.payment.findUnique({ where: { id: req.params.id } })
      if (!cur) return null

      const data = {}
      let proUntil = null
      if (status !== undefined) {
        data.status = status
        data.reviewedAt = status === 'PENDING' ? null : new Date()
        data.reviewedBy = status === 'PENDING' ? null : (req.user.userId || null)

        if (status === 'VERIFIED' && cur.status !== 'VERIFIED' && cur.userId && PRO_SERVICE.test(cur.service)) {
          const u = await tx.user.findUnique({ where: { id: cur.userId }, select: { isPro: true, proExpiresAt: true } })
          const permanent = u && u.isPro && !u.proExpiresAt // already PRO with no end date: nothing to extend
          if (u && !permanent) {
            const stillActive = u.isPro && u.proExpiresAt && u.proExpiresAt.getTime() > Date.now()
            const from = new Date(stillActive ? u.proExpiresAt.getTime() : Date.now())
            proUntil = new Date(from.getTime() + days * DAY_MS)
            await tx.user.update({ where: { id: cur.userId }, data: { isPro: true, proExpiresAt: proUntil } })
            data.proDays = days
            data.proFrom = from
            data.proUntil = proUntil
          }
        } else if (status !== 'VERIFIED' && cur.status === 'VERIFIED' && cur.proDays && cur.userId) {
          const u = await tx.user.findUnique({ where: { id: cur.userId }, select: { proExpiresAt: true } })
          if (u && u.proExpiresAt) {
            const left = new Date(u.proExpiresAt.getTime() - cur.proDays * DAY_MS)
            await tx.user.update({
              where: { id: cur.userId },
              data: left.getTime() > Date.now() ? { proExpiresAt: left } : { isPro: false, proExpiresAt: null },
            })
          }
          data.proDays = null
          data.proFrom = null
          data.proUntil = null
        }
      }
      if (adminNote !== undefined) data.adminNote = String(adminNote).trim().slice(0, 500) || null

      const payment = await tx.payment.update({ where: { id: cur.id }, data })
      return { payment, proUntil }
    })

    if (!out) return res.status(404).json({ error: 'Payment not found' })
    res.json({ ...out.payment, proUntil: out.proUntil })
  } catch (err) {
    console.error('Admin payment update error:', err)
    res.status(500).json({ error: 'Failed to update payment' })
  }
})

// Get Overview Stats
router.get('/overview-stats', async (req, res) => {
  try {
    const totalUsers = await prisma.user.count({ where: { role: 'STUDENT' } })
    
    // Calculate active users (last 24 hours)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const activeUsers = await prisma.user.count({
      where: { lastActiveAt: { gte: oneDayAgo } }
    })

    const totalTestsTaken = await prisma.testAttempt.count()
    
    const attempts = await prisma.testAttempt.findMany({ select: { score: true, totalMarks: true } })
    let avgScore = 0
    if (attempts.length > 0) {
      const sum = attempts.reduce((acc, att) => acc + (att.totalMarks > 0 ? (att.score / att.totalMarks) * 100 : 0), 0)
      avgScore = Math.round(sum / attempts.length)
    }

    const pendingQs = await prisma.question.count({ where: { status: 'PENDING' } })
    const pendingPayments = await prisma.payment.count({ where: { status: 'PENDING' } })

    // Simulate growth data based on total users for the UI graph (12 data points)
    // In production, this would be grouped by date from the database
    const growthData = [
      Math.max(10, Math.floor(totalUsers * 0.1)),
      Math.max(15, Math.floor(totalUsers * 0.2)),
      Math.max(20, Math.floor(totalUsers * 0.3)),
      Math.max(25, Math.floor(totalUsers * 0.4)),
      Math.max(40, Math.floor(totalUsers * 0.5)),
      Math.max(50, Math.floor(totalUsers * 0.6)),
      Math.max(60, Math.floor(totalUsers * 0.7)),
      Math.max(75, Math.floor(totalUsers * 0.8)),
      Math.max(85, Math.floor(totalUsers * 0.9)),
      Math.max(90, Math.floor(totalUsers * 0.95)),
      Math.max(95, Math.floor(totalUsers * 0.98)),
      Math.max(100, Math.floor(totalUsers))
    ].map(v => Math.min(100, Math.max(10, v % 100 + 10))); // Normalize to 10-100% for bar heights

    const todaySessions = []; // Empty array for production

    res.json({ totalUsers, activeUsers, totalTestsTaken, avgScore, pendingQs, pendingPayments, growthData, todaySessions })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: 'Failed to fetch overview stats' })
  }
})

// ─── Announcements ────────────────────────────────────────────────────────────

// GET all announcements (admin)
router.get('/announcements', async (req, res) => {
  try {
    const announcements = await prisma.announcement.findMany({
      orderBy: { createdAt: 'desc' }
    })
    res.json(announcements)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch announcements' })
  }
})

// POST create new announcement
router.post('/announcements', async (req, res) => {
  try {
    const { title, content, imageUrl, scheduledAt, expiresAt } = req.body
    if (!title?.trim() || !content?.trim()) {
      return res.status(400).json({ error: 'Title and content are required' })
    }
    const announcement = await prisma.announcement.create({
      data: {
        title: title.trim(),
        content: content.trim(),
        imageUrl: imageUrl?.trim() || null,
        scheduledAt: scheduledAt ? new Date(scheduledAt) : null,
        expiresAt: expiresAt ? new Date(expiresAt) : null,
      }
    })
    res.status(201).json(announcement)
  } catch (err) {
    res.status(500).json({ error: 'Failed to create announcement' })
  }
})

// PATCH toggle active status
router.patch('/announcements/:id', async (req, res) => {
  try {
    const { id } = req.params
    const { isActive } = req.body
    const updated = await prisma.announcement.update({
      where: { id },
      data: { isActive }
    })
    res.json(updated)
  } catch (err) {
    res.status(500).json({ error: 'Failed to update announcement' })
  }
})

// DELETE announcement
router.delete('/announcements/:id', async (req, res) => {
  try {
    const { id } = req.params
    await prisma.announcement.delete({ where: { id } })
    res.json({ message: 'Announcement deleted' })
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete announcement' })
  }
})

// ── Question Papers (admin) ─────────────────────────────────────────────────

// List papers with stats
router.get('/papers', async (req, res) => {
  try {
    const papers = await prisma.questionPaper.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { questions: true } } },
    })
    const data = await Promise.all(papers.map(async (p) => {
      const graded = await prisma.paperQuestion.count({
        where: { paperId: p.id, correctOption: { not: null } },
      })
      return { ...p, questionCount: p._count.questions, gradedCount: graded, _count: undefined }
    }))
    res.json(data)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch papers' })
  }
})

// Get one paper with all questions INCLUDING the answer key (admin only)
router.get('/papers/:slug', async (req, res) => {
  try {
    const paper = await prisma.questionPaper.findUnique({
      where: { slug: req.params.slug },
      include: { questions: { orderBy: { number: 'asc' } } },
    })
    if (!paper) return res.status(404).json({ error: 'Paper not found' })
    res.json(paper)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch paper' })
  }
})

// Update paper metadata (title, year, isActive, durationMin)
router.patch('/papers/:id', async (req, res) => {
  try {
    const { title, year, isActive, durationMin } = req.body
    const data = {}
    if (title !== undefined) data.title = title
    if (year !== undefined) data.year = year
    if (isActive !== undefined) data.isActive = isActive
    if (durationMin !== undefined) data.durationMin = parseInt(durationMin, 10)
    const updated = await prisma.questionPaper.update({ where: { id: req.params.id }, data })
    res.json(updated)
  } catch (err) {
    res.status(500).json({ error: 'Failed to update paper' })
  }
})

// Set the correct option (answer key) for a single question
router.patch('/papers/questions/:questionId', async (req, res) => {
  try {
    const { correctOption, subject } = req.body
    const data = {}
    if (correctOption !== undefined) data.correctOption = correctOption // 0-3 or null
    if (subject !== undefined) data.subject = subject
    const updated = await prisma.paperQuestion.update({
      where: { id: req.params.questionId },
      data,
    })
    res.json(updated)
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'Question not found' })
    res.status(500).json({ error: 'Failed to update question' })
  }
})

// Bulk-set answer key: body { answers: { "<number>": <optIdx> } }
router.patch('/papers/:id/answers', async (req, res) => {
  try {
    const { answers = {} } = req.body
    const entries = Object.entries(answers)
    await prisma.$transaction(
      entries.map(([number, opt]) =>
        prisma.paperQuestion.updateMany({
          where: { paperId: req.params.id, number: parseInt(number, 10) },
          data: { correctOption: opt === null ? null : parseInt(opt, 10) },
        })
      )
    )
    res.json({ updated: entries.length })
  } catch (err) {
    res.status(500).json({ error: 'Failed to save answer key' })
  }
})

// ── Recommendations ───────────────────────────────────────────────────────────

// GET list of recommendation colleges
router.get('/recommendations', async (req, res) => {
  try {
    const colleges = await prisma.college.findMany({
      where: { tier: 'recommendation' },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, state: true },
    })
    res.json(colleges)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch recommendations' })
  }
})

// POST add a recommendation college
router.post('/recommendations', async (req, res) => {
  try {
    const { name, state } = req.body
    if (!name?.trim()) return res.status(400).json({ error: 'College name is required' })
    const college = await prisma.college.upsert({
      where: { name_state: { name: name.trim(), state: (state || '').trim() } },
      update: { tier: 'recommendation' },
      create: { name: name.trim(), state: (state || '').trim() || null, tier: 'recommendation' },
    })
    res.status(201).json(college)
  } catch (err) {
    res.status(500).json({ error: 'Failed to add recommendation' })
  }
})

// DELETE remove a recommendation college
router.delete('/recommendations/:id', async (req, res) => {
  try {
    await prisma.college.update({
      where: { id: req.params.id },
      data: { tier: null },
    })
    res.json({ message: 'Removed from recommendations' })
  } catch (err) {
    if (err.code === 'P2025') return res.status(404).json({ error: 'College not found' })
    res.status(500).json({ error: 'Failed to remove recommendation' })
  }
})

export default router
