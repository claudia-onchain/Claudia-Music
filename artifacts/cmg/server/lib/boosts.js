import { config } from '../config.js'
import { one, query, tx, audit } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { BOOSTS, boostPrice } from './pricing.js'
import { spendCredits } from './credits.js'
import { loadRelease } from './releases.js'

export function boostCatalogFor(user) {
  return BOOSTS.map((b) => ({ ...b, price: boostPrice(b, user.plan) }))
}

export async function purchaseBoost(user, { boostId, releaseId = null }) {
  const boost = BOOSTS.find((b) => b.id === boostId)
  if (!boost) throw new HttpError(404, 'Unknown boost')
  if (boost.fulfillment === 'agent' && !config.ai.enabled) throw new HttpError(503, 'This boost is made by CMG agents, which are not configured yet.')
  let release = null
  if (boost.scope === 'release') {
    release = releaseId ? await loadRelease(user, releaseId) : null
    if (!release) throw new HttpError(400, 'Pick the release this boost is for')
    if (boost.id === 'fast-track' && release.fast_track) throw new HttpError(409, 'Fast-track is already on for this release')
  }
  const price = boostPrice(boost, user.plan)
  const order = await tx(async (t) => {
    const o = await t.one(
      `INSERT INTO boost_orders (user_id, boost_id, release_id, credits, status) VALUES ($1, $2, $3, $4, 'queued') RETURNING *`,
      [user.id, boost.id, release?.id ?? null, price],
    )
    await spendCredits(t, user.id, price, `Boost: ${boost.name}${release ? ` · ${release.title || 'Untitled'}` : ''}`, `boost:${o.id}`)
    if (boost.id === 'fast-track') {
      await t.query('UPDATE releases SET fast_track = true WHERE id = $1', [release.id])
      await t.query(`UPDATE boost_orders SET status = 'done', output = $2 WHERE id = $1`, [o.id, { note: 'Release moved to the priority review queue.' }])
    }
    if (boost.id === 'smartlink-pro') {
      await t.query(`UPDATE boost_orders SET status = 'done', output = $2 WHERE id = $1`, [o.id, { note: 'Smart link Pro features enabled.' }])
    }
    return o
  })
  await audit(user.id, 'boost.purchased', { boostId: boost.id, releaseId: release?.id, credits: price })
  if (boost.fulfillment === 'agent') {
    const { fulfillAgentBoost } = await import('../agents/fulfill.js')
    fulfillAgentBoost(order.id).catch((err) => console.error('boost fulfillment failed', err))
  }
  return one('SELECT * FROM boost_orders WHERE id = $1', [order.id])
}

export async function refundBoost(orderId, reason) {
  await tx(async (t) => {
    const o = await t.one(`UPDATE boost_orders SET status = 'refunded', output = $2 WHERE id = $1 AND status <> 'refunded' RETURNING *`, [orderId, { error: reason }])
    if (o) await t.query('INSERT INTO credit_ledger (user_id, delta, reason, ref) VALUES ($1, $2, $3, $4)', [o.user_id, o.credits, `Refund: ${reason}`, `refund:${o.id}`])
  })
}

export async function listOrders(userId) {
  return query('SELECT * FROM boost_orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [userId])
}
