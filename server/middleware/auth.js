import jwt from 'jsonwebtoken'
import { sweepProExpiry } from '../utils/proExpiry.js'

export const verifyToken = async (req, res, next) => {
  const token = req.header('Authorization')?.split(' ')[1] // Bearer token

  if (!token) {
    return res.status(401).json({ error: 'Access Denied: No token provided' })
  }

  let verified
  try {
    verified = jwt.verify(token, process.env.JWT_SECRET)
  } catch (error) {
    return res.status(400).json({ error: 'Invalid Token' })
  }

  req.user = verified // { userId, role }
  await sweepProExpiry() // switch lapsed PRO users back to free before the route reads isPro (never throws)
  next()
}

export const requireAdmin = (req, res, next) => {
  if (req.user && req.user.role === 'ADMIN') {
    next()
  } else {
    res.status(403).json({ error: 'Access Denied: Requires Admin role' })
  }
}
