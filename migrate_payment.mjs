/**
 * Idempotent migration: create the Payment table (UPI payments reported by students,
 * verified by an admin). Safe to run multiple times.
 *
 *   node migrate_payment.mjs
 */
import 'dotenv/config'
import pg from 'pg'
const { Pool } = pg

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  console.error('DATABASE_URL is not set. Add it to .env first.')
  process.exit(1)
}

const pool = new Pool({ connectionString, ssl: { rejectUnauthorized: true } })

const SQL = `
CREATE TABLE IF NOT EXISTS "Payment" (
  "id"         TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "userId"     TEXT,
  "name"       TEXT NOT NULL,
  "email"      TEXT NOT NULL,
  "phone"      TEXT,
  "service"    TEXT NOT NULL,
  "amount"     DOUBLE PRECISION,
  "utr"        TEXT NOT NULL,
  "notes"      TEXT,
  "status"     TEXT NOT NULL DEFAULT 'PENDING',
  "adminNote"  TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewedBy" TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "Payment_utr_key"       ON "Payment" ("utr");
CREATE INDEX        IF NOT EXISTS "Payment_status_idx"    ON "Payment" ("status");
CREATE INDEX        IF NOT EXISTS "Payment_userId_idx"    ON "Payment" ("userId");
CREATE INDEX        IF NOT EXISTS "Payment_createdAt_idx" ON "Payment" ("createdAt");
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "proDays"      INTEGER;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "proFrom"      TIMESTAMP(3);
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "proUntil"     TIMESTAMP(3);
ALTER TABLE "User"    ADD COLUMN IF NOT EXISTS "proExpiresAt" TIMESTAMP(3);
SELECT 'Payment ready' as status;
`

const client = await pool.connect()
try {
  const result = await client.query(SQL)
  const last = Array.isArray(result) ? result[result.length - 1] : result
  console.log('Migration complete:', last.rows?.[0] ?? 'ok')
} catch (err) {
  console.error('Migration failed:', err.message)
  process.exitCode = 1
} finally {
  client.release()
  await pool.end()
}
