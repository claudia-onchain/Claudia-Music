import { one, query, tx } from '../db/index.js'
import { PLANS } from './pricing.js'

export const period = (d = new Date()) => d.toISOString().slice(0, 7)

export async function balance(userId, t = null) {
  const q = t ? t.one : one
  const row = await q('SELECT COALESCE(SUM(delta), 0)::int AS balance FROM credit_ledger WHERE user_id = $1', [userId])
  return row.balance
}

// Idempotent when `ref` is provided (e.g. a payment id): the same ref is only ever credited once.
export async function grantCredits(userId, amount, reason, ref = null) {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('grant amount must be a positive integer')
  const row = await one(
    `INSERT INTO credit_ledger (user_id, delta, reason, ref) VALUES ($1, $2, $3, $4)
     ON CONFLICT (ref) DO NOTHING RETURNING id`,
    [userId, amount, reason, ref],
  )
  return Boolean(row)
}

export class InsufficientCredits extends Error {
  constructor(needed, have) {
    super(`Not enough credits: needs ${needed}, you have ${have}`)
    this.status = 402
    this.needed = needed
    this.have = have
  }
}

// Spend inside a transaction; locks the user row so concurrent spends serialize.
export async function spendCredits(t, userId, amount, reason, ref = null) {
  if (!Number.isInteger(amount) || amount < 0) throw new Error('spend amount must be a non-negative integer')
  if (amount === 0) return
  await t.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId])
  const have = await balance(userId, t)
  if (have < amount) throw new InsufficientCredits(amount, have)
  await t.query('INSERT INTO credit_ledger (user_id, delta, reason, ref) VALUES ($1, $2, $3, $4)', [userId, -amount, reason, ref])
}

export async function grantMonthlyPlanCredits(user) {
  const plan = PLANS[user.plan]
  if (!plan?.monthlyCredits) return
  if (user.plan_renews_at && new Date(user.plan_renews_at) < new Date()) return
  await grantCredits(user.id, plan.monthlyCredits, `${plan.name} monthly credits`, `plan:${user.id}:${period()}`)
}

export async function ledger(userId, limit = 100) {
  return query('SELECT id, delta, reason, created_at FROM credit_ledger WHERE user_id = $1 ORDER BY id DESC LIMIT $2', [userId, limit])
}

export async function bumpUsage(userId, metric, by = 1) {
  const row = await one(
    `INSERT INTO usage_counters (user_id, period, metric, count) VALUES ($1, $2, $3, $4)
     ON CONFLICT (user_id, period, metric) DO UPDATE SET count = usage_counters.count + $4
     RETURNING count`,
    [userId, period(), metric, by],
  )
  return row.count
}

export async function usage(userId, metric) {
  const row = await one('SELECT count FROM usage_counters WHERE user_id = $1 AND period = $2 AND metric = $3', [userId, period(), metric])
  return row?.count ?? 0
}

export { tx }
