import { Router } from 'express'
import { z } from 'zod'
import { config } from '../config.js'
import { asyncRoute } from '../auth/middleware.js'
import { balance, ledger } from '../lib/credits.js'
import { boostCatalogFor, listOrders, purchaseBoost } from '../lib/boosts.js'
import { stripeCheckout, solanaIntent, solanaConfirm } from '../lib/payments.js'
import { lifetimeEarnings } from '../lib/analytics.js'
import { query } from '../db/index.js'

export const moneyRouter = Router()

moneyRouter.get('/boosts', asyncRoute(async (req, res) => {
  const orders = await listOrders(req.user.id)
  res.json({ credits: await balance(req.user.id), boosts: boostCatalogFor(req.user), orders: orders.map((o) => ({ id: o.id, boostId: o.boost_id, releaseId: o.release_id, credits: o.credits, status: o.status, output: o.output, createdAt: o.created_at })) })
}))

moneyRouter.post('/boosts/purchase', asyncRoute(async (req, res) => {
  const b = z.object({ boostId: z.string().max(40), releaseId: z.string().uuid().nullable().optional() }).parse(req.body)
  const o = await purchaseBoost(req.user, b)
  res.status(201).json({ order: { id: o.id, boostId: o.boost_id, status: o.status, credits: o.credits }, credits: await balance(req.user.id) })
}))

moneyRouter.get('/credits/ledger', asyncRoute(async (req, res) => {
  res.json({ credits: await balance(req.user.id), entries: await ledger(req.user.id) })
}))

moneyRouter.get('/earnings', asyncRoute(async (req, res) => {
  const payments = await query(`SELECT id, provider, product, currency, amount, status, created_at AS "createdAt" FROM payment_intents WHERE user_id = $1 AND status = 'paid' ORDER BY created_at DESC LIMIT 50`, [req.user.id])
  res.json({ royalties: await lifetimeEarnings(req.user.id), payments, royaltyShare: 100 })
}))

const Product = z.object({ productId: z.string().max(40) })

moneyRouter.post('/payments/stripe/checkout', asyncRoute(async (req, res) => {
  const { productId } = Product.parse(req.body)
  const origin = req.get('origin') || config.publicOrigin
  res.json(await stripeCheckout(req.user, productId, origin))
}))

moneyRouter.post('/payments/solana/intent', asyncRoute(async (req, res) => {
  const b = Product.extend({ currency: z.enum(['SOL', 'USDC']) }).parse(req.body)
  res.json(await solanaIntent(req.user, b.productId, b.currency))
}))

moneyRouter.post('/payments/solana/confirm', asyncRoute(async (req, res) => {
  const b = z.object({ intentId: z.string().uuid(), signature: z.string().max(100).optional() }).parse(req.body)
  res.json(await solanaConfirm(req.user, b.intentId, b.signature))
}))
