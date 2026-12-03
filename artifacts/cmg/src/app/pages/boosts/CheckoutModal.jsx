import React, { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, CheckCircle2, Clock, Coins, Copy, CreditCard, Wallet } from 'lucide-react'
import { api } from '../../../lib/api.js'
import { useSession } from '../../../lib/session.jsx'
import { Badge, Button, Callout, Modal, Segmented, Spinner, useToast } from '../../../components/index.js'

const short = (a) => (a ? `${a.slice(0, 4)}…${a.slice(-4)}` : '')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function Countdown({ until }) {
  const [left, setLeft] = useState(() => new Date(until) - Date.now())
  useEffect(() => {
    const t = setInterval(() => setLeft(new Date(until) - Date.now()), 1000)
    return () => clearInterval(t)
  }, [until])
  if (left <= 0) return <Badge tone="danger">Quote expired</Badge>
  const m = Math.floor(left / 60000)
  const s = Math.floor((left % 60000) / 1000)
  return <Badge tone="warning" icon={<Clock />}>{m}:{String(s).padStart(2, '0')} left</Badge>
}

// product = { id, label, usd, credits?, kind: 'credits' | 'membership' }
export default function CheckoutModal({ open, onClose, product, onPaid }) {
  const { config, refresh } = useSession()
  const toast = useToast()
  const [method, setMethod] = useState('card')
  const [currency, setCurrency] = useState('USDC')
  const [stage, setStage] = useState('choose') // choose | quote | wallet | confirming | done
  const [quote, setQuote] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [signature, setSignature] = useState(null)
  const alive = useRef(true)

  const stripeOn = Boolean(config?.payments?.stripe)
  const solanaOn = Boolean(config?.payments?.solana)
  const bonus = Math.round((config?.pricing?.cryptoBonus ?? 0.1) * 100)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])
  useEffect(() => {
    if (open) {
      setStage('choose')
      setQuote(null)
      setError(null)
      setSignature(null)
      setMethod(stripeOn || !solanaOn ? 'card' : 'crypto')
    }
  }, [open, stripeOn, solanaOn])

  if (!product) return null
  const cryptoCredits = product.kind === 'credits' ? Math.round(product.credits * (1 + bonus / 100)) : 0

  const payCard = async () => {
    setBusy(true)
    setError(null)
    try {
      const { url } = await api.post('/api/payments/stripe/checkout', { productId: product.id })
      window.location.assign(url)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const getQuote = async () => {
    setBusy(true)
    setError(null)
    try {
      setQuote(await api.post('/api/payments/solana/intent', { productId: product.id, currency }))
      setStage('quote')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const confirm = async (sig) => {
    setStage('confirming')
    setError(null)
    for (let i = 0; i < 30 && alive.current; i++) {
      try {
        const r = await api.post('/api/payments/solana/confirm', { intentId: quote.intentId, ...(sig ? { signature: sig } : {}) })
        if (r.status === 'paid') {
          setStage('done')
          await refresh().catch(() => {})
          onPaid?.()
          return
        }
      } catch (err) {
        if (err.status && err.status !== 404 && err.status < 500) {
          setError(err.message)
          setStage('quote')
          return
        }
      }
      await sleep(2000)
    }
    if (alive.current) {
      setError('We have not seen the payment on-chain yet. If your wallet shows it as sent, press “Check again” in a minute.')
      setStage('quote')
    }
  }

  const payWallet = async () => {
    setBusy(true)
    setError(null)
    setStage('wallet')
    try {
      const [{ connectWalletProvider, walletErrorMessage }, pay] = await Promise.all([import('../../../lib/wallet.js'), import('../../../lib/solanaPay.js')])
      let conn
      try {
        conn = await connectWalletProvider(config)
      } catch (err) {
        const m = walletErrorMessage(err)
        throw new Error(`${m.title}. ${m.body}`)
      }
      let sig
      try {
        sig = await pay.payWithWallet(quote, conn)
      } catch (err) {
        throw new Error(pay.paymentErrorMessage(err))
      }
      setSignature(sig)
      setBusy(false)
      await confirm(sig)
    } catch (err) {
      setError(err.message)
      setStage('quote')
      setBusy(false)
    }
  }

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success('Copied')
    } catch {}
  }

  const close = () => {
    if (stage === 'wallet' || stage === 'confirming') return
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={close}
      dismissable={stage !== 'wallet' && stage !== 'confirming'}
      title={stage === 'done' ? 'Payment received' : `Buy ${product.label}`}
      description={stage === 'done' ? null : product.kind === 'credits'
        ? `$${product.usd.toFixed(2)} · ${product.credits} credits (${cryptoCredits} with crypto)`
        : `$${product.usd.toFixed(2)} · ${product.label}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {stage === 'choose' && (
          <motion.div key="choose" className="ui-stack" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
            <div className="bst-methods" role="radiogroup" aria-label="Payment method">
              <button type="button" role="radio" aria-checked={method === 'card'} className="ui-choice" onClick={() => setMethod('card')} disabled={!stripeOn}>
                <CreditCard className="bst-methods__icon" aria-hidden="true" />
                <b>Card</b>
                <span className="ui-hint">{stripeOn ? 'Visa, Mastercard, Apple Pay via Stripe' : 'Card payments aren’t switched on yet'}</span>
              </button>
              <button type="button" role="radio" aria-checked={method === 'crypto'} className="ui-choice" onClick={() => setMethod('crypto')} disabled={!solanaOn}>
                <Wallet className="bst-methods__icon" aria-hidden="true" />
                <b>Crypto {product.kind === 'credits' && <Badge tone="lime">+{bonus}% credits</Badge>}</b>
                <span className="ui-hint">{solanaOn ? 'SOL or USDC on Solana, from your own wallet' : 'Crypto payments aren’t switched on yet'}</span>
              </button>
            </div>
            {method === 'crypto' && solanaOn && (
              <div className="ui-row" style={{ justifyContent: 'space-between' }}>
                <span className="ui-muted ui-small">Pay with</span>
                <Segmented value={currency} onChange={setCurrency} aria-label="Currency" options={[{ value: 'USDC', label: 'USDC' }, { value: 'SOL', label: 'SOL' }]} />
              </div>
            )}
            {!stripeOn && !solanaOn && (
              <Callout tone="warning" title="Payments aren’t set up yet.">The site owner needs to add Stripe or a Solana treasury before credits can be bought.</Callout>
            )}
            {error && <Callout tone="danger">{error}</Callout>}
            <div className="ui-modal__foot" style={{ marginTop: 8 }}>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              {method === 'card'
                ? <Button onClick={payCard} loading={busy} disabled={!stripeOn} iconRight={<ArrowUpRight />}>Continue to checkout</Button>
                : <Button onClick={getQuote} loading={busy} disabled={!solanaOn} icon={<Coins />}>Get {currency} quote</Button>}
            </div>
          </motion.div>
        )}

        {(stage === 'quote' || stage === 'wallet' || stage === 'confirming') && quote && (
          <motion.div key="quote" className="ui-stack" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }}>
            <div className="bst-quote">
              <div className="bst-quote__amount">
                <span className="ui-eyebrow">You send</span>
                <strong>{Number(quote.amount).toLocaleString(undefined, { maximumFractionDigits: quote.currency === 'SOL' ? 6 : 2 })} {quote.currency}</strong>
                <Countdown until={quote.expiresAt} />
              </div>
              <dl className="bst-quote__rows">
                <div><dt>To</dt><dd><button type="button" className="bst-copy" onClick={() => copy(quote.recipient)}>{short(quote.recipient)} <Copy size={13} aria-hidden="true" /></button></dd></div>
                <div><dt>Network</dt><dd>Solana {quote.cluster === 'mainnet' ? 'mainnet' : 'devnet'}</dd></div>
                <div><dt>You get</dt><dd>{quote.credits ? `${quote.credits} credits` : quote.label}</dd></div>
              </dl>
            </div>
            <p className="ui-hint" style={{ margin: 0 }}>
              Your wallet sends the payment directly to CMG’s treasury with a unique reference. We verify it on-chain. CMG never holds your funds or keys.
            </p>
            {stage === 'wallet' && <Callout tone="info" icon={<Spinner size={16} />}>Approve the payment in your wallet…</Callout>}
            {stage === 'confirming' && <Callout tone="info" icon={<Spinner size={16} />}>Waiting for the network to confirm{signature ? ` (${short(signature)})` : ''}…</Callout>}
            {error && <Callout tone="danger">{error}</Callout>}
            <div className="ui-modal__foot" style={{ marginTop: 8 }}>
              {stage === 'quote' && <Button variant="ghost" onClick={() => setStage('choose')}>Back</Button>}
              {stage === 'quote' && error && <Button variant="secondary" onClick={() => confirm(signature)}>Check again</Button>}
              <Button onClick={payWallet} loading={stage !== 'quote'} disabled={new Date(quote.expiresAt) < new Date()} icon={<Wallet />}>
                {stage === 'quote' ? 'Pay with wallet' : 'Working…'}
              </Button>
            </div>
          </motion.div>
        )}

        {stage === 'done' && (
          <motion.div key="done" className="bst-done" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}>
            <motion.div className="bst-done__icon" initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 14 }}>
              <CheckCircle2 />
            </motion.div>
            <h3 className="ui-h3">{product.kind === 'credits' ? `${quote?.credits ?? product.credits} credits added` : `${product.label} is active`}</h3>
            <p className="ui-muted">Thanks for supporting CMG. Your balance is updated.</p>
            <Button onClick={onClose}>Done</Button>
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  )
}
