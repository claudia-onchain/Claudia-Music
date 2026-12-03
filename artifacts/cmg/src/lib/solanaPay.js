// Solana Pay-style transfers for credit/membership purchases.
// The server quotes { recipient, amount, currency, mint, decimals, reference, memo, cluster } and later
// verifies on-chain that the treasury received the amount in a transaction carrying `reference`.
// This module is lazy-loaded so @solana/web3.js stays out of the main bundle.
import { Buffer } from 'buffer'

// @solana/spl-token references a global Buffer; install it before the libraries load.
if (!globalThis.Buffer) globalThis.Buffer = Buffer

let libsPromise = null
function libs() {
  libsPromise ||= Promise.all([import('@solana/web3.js'), import('@solana/spl-token')]).then(([web3, spl]) => ({ web3, spl }))
  return libsPromise
}
const MEMO_PROGRAM_ID = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'

// "1.234" with 9 decimals → 1234000000n (exact, no floating point)
export function toUnits(amount, decimals) {
  const [w, f = ''] = String(amount).trim().split('.')
  if (!/^\d+$/.test(w || '0') || !/^\d*$/.test(f)) throw new Error('Bad amount')
  return BigInt(w || '0') * 10n ** BigInt(decimals) + BigInt((f + '0'.repeat(decimals)).slice(0, decimals) || '0')
}

export async function connectionFor(cluster) {
  const { web3 } = await libs()
  return new web3.Connection(web3.clusterApiUrl(cluster === 'mainnet' ? 'mainnet-beta' : 'devnet'), 'confirmed')
}

export async function buildPaymentTransaction(quote, payerAddress, connection) {
  const { web3, spl } = await libs()
  const { PublicKey, SystemProgram, Transaction, TransactionInstruction } = web3
  const { createAssociatedTokenAccountIdempotentInstruction, createTransferCheckedInstruction, getAssociatedTokenAddressSync } = spl
  const MEMO_PROGRAM = new PublicKey(MEMO_PROGRAM_ID)
  const payer = new PublicKey(payerAddress)
  const recipient = new PublicKey(quote.recipient)
  const reference = new PublicKey(quote.reference)
  const tx = new Transaction()

  if (quote.currency === 'SOL') {
    const ix = SystemProgram.transfer({ fromPubkey: payer, toPubkey: recipient, lamports: toUnits(quote.amount, 9) })
    ix.keys.push({ pubkey: reference, isSigner: false, isWritable: false })
    tx.add(ix)
  } else {
    const mint = new PublicKey(quote.mint)
    const decimals = quote.decimals ?? 6
    const fromAta = getAssociatedTokenAddressSync(mint, payer)
    const toAta = getAssociatedTokenAddressSync(mint, recipient, true)
    const fromInfo = await connection.getAccountInfo(fromAta)
    if (!fromInfo) throw Object.assign(new Error('This wallet has no USDC account. Add USDC to it first, or pay with SOL.'), { code: 'NO_USDC' })
    tx.add(createAssociatedTokenAccountIdempotentInstruction(payer, toAta, recipient, mint))
    const ix = createTransferCheckedInstruction(fromAta, mint, toAta, payer, toUnits(quote.amount, decimals), decimals)
    ix.keys.push({ pubkey: reference, isSigner: false, isWritable: false })
    tx.add(ix)
  }
  if (quote.memo) {
    tx.add(new TransactionInstruction({ programId: MEMO_PROGRAM, keys: [], data: new TextEncoder().encode(quote.memo) }))
  }
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed')
  tx.recentBlockhash = blockhash
  tx.lastValidBlockHeight = lastValidBlockHeight
  tx.feePayer = payer
  return tx
}

// Sends via the Reown Solana provider. Prefers signAndSendTransaction (wallet broadcasts),
// falls back to sendTransaction(tx, connection).
export async function payWithWallet(quote, { address, provider }) {
  const connection = await connectionFor(quote.cluster)
  const tx = await buildPaymentTransaction(quote, address, connection)
  if (typeof provider.signAndSendTransaction === 'function') {
    const sig = await provider.signAndSendTransaction(tx)
    return typeof sig === 'string' ? sig : sig?.signature ?? String(sig)
  }
  if (typeof provider.sendTransaction === 'function') return provider.sendTransaction(tx, connection)
  throw Object.assign(new Error('This wallet cannot send transactions.'), { code: 'NO_SEND' })
}

export function paymentErrorMessage(err) {
  const msg = String(err?.message || err || '')
  if (err?.code === 4001 || /reject|denied|declined|cancel/i.test(msg)) return 'You cancelled the payment in your wallet. Nothing was charged.'
  if (/insufficient|0x1\b|lamports/i.test(msg)) return 'Your wallet does not have enough balance for this payment plus network fees.'
  if (err?.code === 'NO_USDC') return msg
  if (/blockhash/i.test(msg)) return 'The network was slow and the payment expired. Please try again.'
  return msg || 'The payment could not be sent.'
}
