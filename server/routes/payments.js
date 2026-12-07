import express from 'express'
import { prisma } from '../utils/db.js'
import { verifyToken } from '../middleware/auth.js'

// Students report a UPI payment here (service, amount, UTR). It is stored as PENDING and an admin
// verifies it from the admin dashboard — see the /payments routes in admin.js.
const router = express.Router()
router.use(verifyToken)

const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

// "₹ 25,000", "25000", "25000.50" -> number; anything else -> null
const parseAmount = (v) => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(String(v).replace(/[₹,\s]|rs\.?|inr/gi, ''))
  return Number.isFinite(n) && n > 0 && n <= 10_000_000 ? Math.round(n * 100) / 100 : null
}

// POST /api/payments — record a payment the logged-in student says they made
router.post('/', async (req, res) => {
  try {
    const name = clean(req.body.name, 120)
    const email = clean(req.body.email, 200)
    const phone = clean(req.body.phone, 30) || null
    const service = clean(req.body.service, 120)
    const notes = clean(req.body.notes, 1000) || null
    const utr = clean(req.body.utr, 40).toUpperCase()
    const rawAmount = clean(String(req.body.amount ?? ''), 30)
    const amount = parseAmount(rawAmount)

    if (!name || !email || !service) return res.status(400).json({ error: 'Name, email and service are required' })
    if (!/^[A-Z0-9]{6,40}$/.test(utr)) return res.status(400).json({ error: 'Enter a valid UTR / Transaction ID (letters and digits only)' })
    if (rawAmount && amount === null) return res.status(400).json({ error: 'Enter the amount as a number, e.g. 25000' })

    // Same student re-submitting the same UTR (e.g. WhatsApp did not open the first time) is not an error.
    const existing = await prisma.payment.findUnique({ where: { utr } })
    if (existing) {
      if (existing.userId === req.user.userId) return res.json({ id: existing.id, status: existing.status, duplicate: true })
      return res.status(409).json({ error: 'This UTR has already been submitted. Contact support if you think this is a mistake.' })
    }

    const payment = await prisma.payment.create({
      data: { userId: req.user.userId, name, email, phone, service, amount, utr, notes },
    })
    res.status(201).json({ id: payment.id, status: payment.status })
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'This UTR has already been submitted.' })
    console.error('Payment record error:', err)
    res.status(500).json({ error: 'Failed to record payment' })
  }
})

// GET /api/payments/mine — the logged-in student's own submissions and their status
router.get('/mine', async (req, res) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { userId: req.user.userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, service: true, amount: true, utr: true, status: true, createdAt: true },
    })
    res.json(payments)
  } catch (err) {
    res.status(500).json({ error: 'Failed to load payments' })
  }
})

export default router
