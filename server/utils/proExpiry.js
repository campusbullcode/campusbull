import { prisma } from './db.js'

// PRO granted from a verified payment has an end date (User.proExpiresAt). Once it passes, the student
// goes back to the free plan. isPro = true with proExpiresAt = null is permanent PRO (admin toggle).
export const expireLapsedPro = () =>
  prisma.user.updateMany({
    where: { isPro: true, proExpiresAt: { lt: new Date() } },
    data: { isPro: false, proExpiresAt: null },
  })

// Called from the auth middleware: at most one sweep a minute per server instance, so expiry takes
// effect on the next request even on hosts that sleep and never run timers.
let lastSweep = 0
export const sweepProExpiry = async () => {
  const now = Date.now()
  if (now - lastSweep < 60_000) return
  lastSweep = now
  try {
    const { count } = await expireLapsedPro()
    if (count) console.log(`[pro-expiry] switched ${count} user(s) back to the free plan`)
  } catch (err) {
    lastSweep = 0 // retry on the next request
    console.error('[pro-expiry] sweep failed:', err.message)
  }
}

// Background sweep for quiet periods with no requests.
export const startProExpiryTimer = () => {
  sweepProExpiry()
  setInterval(sweepProExpiry, 10 * 60 * 1000).unref()
}
