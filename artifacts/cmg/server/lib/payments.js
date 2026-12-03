import crypto from 'node:crypto'
import bs58 from 'bs58'
import { config } from '../config.js'
import { one, query, tx, audit } from '../db/index.js'
import { HttpError } from '../auth/middleware.js'
import { CREDIT_PACKS, CRYPTO_BONUS, MEMBERSHIP_PRODUCTS } from './pricing.js'

export function product(id) {
  const pack = CREDIT_PACKS.find((p) => p.id === id)
  if (pack) return { id, kind: 'credits', usd: pack.usd, credits: pack.credits, label: `${pack.credits} credits` }
  const m = MEMBERSHIP_PRODUCTS[id]
  if (m) return { id, kind: 'membership', usd: m.usd, plan: m.plan, days: m.days, credits: 0, label: m.label }
  throw new HttpError(400, 'Unknown product')
}

// Marks an intent paid exactly once and delivers what was bought.
export async function fulfillIntent(intentId, { signature = null } = {}) {
  return tx(async (t) => {
    const intent = await t.one(
      `UPDATE payment_intents SET status = 'paid', paid_at = now(), signature = COALESCE($2, signature)
       WHERE id = $1 AND status = 'open' RETURNING *`, [intentId, signature])
    if (!intent) return null
    const p = product(intent.product)
    if (p.kind === 'credits') {
      await t.query(`INSERT INTO credit_ledger (user_id, delta, reason, ref) VALUES ($1, $2, $3, $4) ON CONFLICT (ref) DO NOTHING`,
        [intent.user_id, intent.credits, `Bought ${p.label}${intent.provider === 'solana' ? ` (+${Math.round(CRYPTO_BONUS * 100)}% crypto bonus)` : ''}`, `pay:${intent.id}`])
    } else {
      await t.query(
        `UPDATE users SET plan = $2,
           plan_renews_at = GREATEST(COALESCE(CASE WHEN plan = $2 THEN plan_renews_at END, now()), now()) + ($3 || ' days')::interval
         WHERE id = $1`, [intent.user_id, p.plan, String(p.days)])
    }
    await t.query('INSERT INTO audit_log (user_id, action, detail) VALUES ($1, $2, $3)', [intent.user_id, 'payment.paid', { intentId: intent.id, product: intent.product, provider: intent.provider }])
    return intent
  })
}

// ---------------- Stripe (cards) ----------------
let stripeClient = null
async function stripe() {
  if (!config.stripe.secretKey) throw new HttpError(503, 'Card payments are not configured yet (STRIPE_SECRET_KEY).')
  if (!stripeClient) {
    const { default: Stripe } = await import('stripe')
    stripeClient = new Stripe(config.stripe.secretKey)
  }
  return stripeClient
}

export async function stripeCheckout(user, productId, origin) {
  const p = product(productId)
  const s = await stripe()
  const intent = await one(
    `INSERT INTO payment_intents (user_id, provider, product, currency, amount, credits) VALUES ($1, 'stripe', $2, 'usd', $3, $4) RETURNING *`,
    [user.id, p.id, p.usd.toFixed(2), p.credits])
  const session = await s.checkout.sessions.create({
    mode: 'payment',
    line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: Math.round(p.usd * 100), product_data: { name: `CMG · ${p.label}` } } }],
    client_reference_id: intent.id,
    metadata: { intentId: intent.id, userId: user.id },
    success_url: `${origin}/app/boosts?paid=1`,
    cancel_url: `${origin}/app/boosts?canceled=1`,
  })
  await query('UPDATE payment_intents SET reference = $2 WHERE id = $1', [intent.id, session.id])
  return { url: session.url }
}

export async function stripeWebhook(rawBody, signatureHeader) {
  const s = await stripe()
  if (!config.stripe.webhookSecret) throw new HttpError(503, 'STRIPE_WEBHOOK_SECRET not set')
  const event = s.webhooks.constructEvent(rawBody, signatureHeader, config.stripe.webhookSecret)
  if (event.type === 'checkout.session.completed' && event.data.object.payment_status === 'paid') {
    const intentId = event.data.object.metadata?.intentId
    if (intentId) await fulfillIntent(intentId)
  }
  return { received: true }
}

// ---------------- Solana Pay (SOL / USDC) ----------------
const USDC_DECIMALS = 6

async function solUsdPrice() {
  const r = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd', { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new HttpError(503, 'Could not fetch the SOL price. Try USDC instead.')
  const j = await r.json()
  const price = Number(j?.solana?.usd)
  if (!price || price <= 0) throw new HttpError(503, 'Could not fetch the SOL price. Try USDC instead.')
  return price
}

async function rpc(method, params) {
  const r = await fetch(config.solana.rpcUrl, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(15_000),
  })
  const j = await r.json()
  if (j.error) throw new Error(j.error.message)
  return j.result
}

export async function solanaIntent(user, productId, currency) {
  if (!config.solana.treasury) throw new HttpError(503, 'Crypto payments are not configured yet (SOLANA_TREASURY).')
  if (!['SOL', 'USDC'].includes(currency)) throw new HttpError(400, 'Currency must be SOL or USDC')
  const p = product(productId)
  const credits = p.kind === 'credits' ? Math.round(p.credits * (1 + CRYPTO_BONUS)) : 0
  let amount
  if (currency === 'USDC') amount = p.usd.toFixed(USDC_DECIMALS)
  else amount = (p.usd / (await solUsdPrice())).toFixed(9)
  const reference = bs58.encode(crypto.randomBytes(32))
  const intent = await one(
    `INSERT INTO payment_intents (user_id, provider, product, currency, amount, credits, reference) VALUES ($1, 'solana', $2, $3, $4, $5, $6) RETURNING *`,
    [user.id, p.id, currency, amount, credits, reference])
  return {
    intentId: intent.id,
    recipient: config.solana.treasury,
    currency,
    amount,
    mint: currency === 'USDC' ? config.solana.usdcMint : null,
    decimals: currency === 'USDC' ? USDC_DECIMALS : 9,
    reference,
    memo: `cmg:${intent.id}`,
    cluster: config.solana.cluster,
    label: p.label,
    credits,
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  }
}

function toUnits(amount, decimals) {
  const [w, f = ''] = String(amount).split('.')
  return BigInt(w) * 10n ** BigInt(decimals) + BigInt((f + '0'.repeat(decimals)).slice(0, decimals) || '0')
}

// Verifies on-chain that the transaction pays the treasury the quoted amount and carries the
// intent's unique reference key, then fulfils. Safe to call repeatedly.
export async function solanaConfirm(user, intentId, signature) {
  const intent = await one('SELECT * FROM payment_intents WHERE id = $1 AND user_id = $2 AND provider = $3', [intentId, user.id, 'solana'])
  if (!intent) throw new HttpError(404, 'Payment not found')
  if (intent.status === 'paid') return { status: 'paid' }
  if (Date.now() - new Date(intent.created_at).getTime() > 60 * 60_000) throw new HttpError(410, 'This quote expired. Start a new payment.')
  let sig = signature
  if (!sig) {
    const found = await rpc('getSignaturesForAddress', [intent.reference, { limit: 5, commitment: 'confirmed' }])
    sig = found?.find((s) => !s.err)?.signature
    if (!sig) return { status: 'pending' }
  }
  if (typeof sig !== 'string' || sig.length > 100) throw new HttpError(400, 'Bad signature')
  const used = await one('SELECT id FROM payment_intents WHERE signature = $1 AND id <> $2', [sig, intent.id])
  if (used) throw new HttpError(409, 'This transaction was already used for another payment')
  const txn = await rpc('getTransaction', [sig, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 0 }])
  if (!txn) return { status: 'pending' }
  if (txn.meta?.err) throw new HttpError(402, 'The transaction failed on-chain')
  const keys = txn.transaction.message.accountKeys.map((k) => (typeof k === 'string' ? k : k.pubkey))
  if (!keys.includes(intent.reference)) throw new HttpError(400, 'Transaction does not reference this payment')
  const want = toUnits(intent.amount, intent.currency === 'USDC' ? USDC_DECIMALS : 9)
  let paid = 0n
  if (intent.currency === 'SOL') {
    const idx = keys.indexOf(config.solana.treasury)
    if (idx >= 0) paid = BigInt(txn.meta.postBalances[idx]) - BigInt(txn.meta.preBalances[idx])
  } else {
    const bal = (arr) => (arr || []).filter((b) => b.owner === config.solana.treasury && b.mint === config.solana.usdcMint)
      .reduce((n, b) => n + BigInt(b.uiTokenAmount.amount), 0n)
    paid = bal(txn.meta.postTokenBalances) - bal(txn.meta.preTokenBalances)
  }
  // Allow 1% under quote for SOL price rounding; USDC must be exact or more.
  const min = intent.currency === 'SOL' ? (want * 99n) / 100n : want
  if (paid < min) throw new HttpError(402, 'The amount received is lower than the quote')
  await fulfillIntent(intent.id, { signature: sig })
  await audit(user.id, 'payment.solana.confirmed', { intentId: intent.id, signature: sig })
  return { status: 'paid' }
}
