import { api } from './api.js'

// Reown AppKit (Solana) is heavy, so it is only loaded when the user asks to connect a wallet.
let kitPromise = null

async function loadKit(config) {
  if (!config?.reownProjectId) {
    throw Object.assign(new Error('Wallet sign-in is not configured yet (missing Reown project ID).'), { code: 'NOT_CONFIGURED' })
  }
  if (!kitPromise) {
    kitPromise = (async () => {
      const [{ createAppKit }, { SolanaAdapter }, networks] = await Promise.all([
        import('@reown/appkit'),
        import('@reown/appkit-adapter-solana'),
        import('@reown/appkit/networks'),
      ])
      const main = config.solanaCluster === 'mainnet' ? networks.solana : networks.solanaDevnet
      const other = main === networks.solana ? networks.solanaDevnet : networks.solana
      return createAppKit({
        adapters: [new SolanaAdapter()],
        networks: [main, other],
        defaultNetwork: main,
        projectId: config.reownProjectId,
        metadata: {
          name: 'CMG',
          description: 'Free distribution for AI-made music',
          url: window.location.origin,
          icons: [`${window.location.origin}/icons/icon-512.png`],
        },
        features: { email: false, socials: false, swaps: false, onramp: false, analytics: false, send: false, history: false },
        themeMode: document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light',
        themeVariables: { '--w3m-accent': '#3d5fd8', '--w3m-border-radius-master': '4px', '--w3m-font-family': 'Space Grotesk, sans-serif' },
        allowUnsupportedChain: false,
      })
    })().catch((err) => {
      kitPromise = null
      throw err
    })
  }
  return kitPromise
}

export function preloadWallet() {
  import('@reown/appkit').catch(() => {})
}

function waitForConnection(kit) {
  return new Promise((resolve, reject) => {
    let settled = false
    const done = (fn, v) => {
      if (settled) return
      settled = true
      unsubA?.()
      unsubS?.()
      fn(v)
    }
    const unsubA = kit.subscribeAccount((s) => {
      if (s?.isConnected && s.address) done(resolve, s.address)
    }, 'solana')
    let opened = false
    const unsubS = kit.subscribeState((s) => {
      if (s.open) opened = true
      if (opened && !s.open) {
        setTimeout(() => {
          const addr = kit.getAddress('solana')
          if (kit.getIsConnectedState() && addr) done(resolve, addr)
          else done(reject, Object.assign(new Error('Wallet connection was cancelled.'), { code: 'CANCELLED' }))
        }, 400)
      }
    })
  })
}

// Connects a Solana wallet via Reown, asks it to sign the server-issued Sign-In With Solana message,
// and returns { address, message, signature } ready for /api/auth/wallet/verify or /api/me/wallets/link.
export async function connectAndSign(config, purpose = 'login', onStage) {
  onStage?.('loading')
  const kit = await loadKit(config)
  let address = kit.getIsConnectedState() ? kit.getAddress('solana') : null
  if (!address) {
    onStage?.('connecting')
    const waiting = waitForConnection(kit)
    await kit.open({ view: 'Connect' })
    address = await waiting
  }
  onStage?.('signing')
  const provider = kit.getWalletProvider()
  if (!provider?.signMessage) throw Object.assign(new Error('This wallet cannot sign messages.'), { code: 'NO_SIGN' })
  const { message } = await api.post('/api/auth/wallet/nonce', { address, purpose })
  const sig = await provider.signMessage(new TextEncoder().encode(message))
  const bytes = sig instanceof Uint8Array ? sig : sig?.signature instanceof Uint8Array ? sig.signature : new Uint8Array(sig)
  const { default: bs58 } = await import('bs58')
  onStage?.('verifying')
  return { address, message, signature: bs58.encode(bytes) }
}

export async function walletLogin(config, onStage) {
  const payload = await connectAndSign(config, 'login', onStage)
  await api.post('/api/auth/wallet/verify', payload)
  return payload.address
}

export async function walletLink(config, onStage) {
  const payload = await connectAndSign(config, 'link', onStage)
  await api.post('/api/me/wallets/link', payload)
  return payload.address
}

export async function walletDisconnect() {
  if (!kitPromise) return
  const kit = await kitPromise.catch(() => null)
  await kit?.disconnect?.('solana').catch(() => {})
}

// Human-friendly explanations for the common wallet failures.
export function walletErrorMessage(err) {
  const msg = String(err?.message || err || '')
  if (err?.code === 'NOT_CONFIGURED') return { title: 'Wallet sign-in is not set up', body: 'The site owner needs to add a Reown project ID (REOWN_PROJECT_ID).' }
  if (err?.code === 'CANCELLED') return { title: 'Connection cancelled', body: 'No problem — connect again whenever you are ready.' }
  if (err?.code === 4001 || /reject|denied|declined|cancel/i.test(msg)) return { title: 'Signature declined', body: 'You declined the sign-in request in your wallet. Signing is free and never moves funds.' }
  if (/ledger|not supported|signMessage|cannot sign/i.test(msg)) return { title: 'This wallet can’t sign messages', body: 'Hardware wallets like Ledger (via Phantom) often can’t sign off-chain messages. Try a hot wallet, or sign in with X and link the wallet later.' }
  if (/APKT002|allowlist|origin/i.test(msg)) return { title: 'This domain isn’t allowlisted', body: 'Add this site’s domain in the Reown dashboard → Project Domains (APKT002).' }
  if (err?.status === 409) return { title: 'Wallet already in use', body: msg }
  if (err?.status === 401) return { title: 'Signature could not be verified', body: 'The sign-in request expired or was already used. Please try again.' }
  return { title: 'Wallet sign-in failed', body: msg || 'Please try again.' }
}

// Connects (or reuses) a Solana wallet via Reown and returns { address, provider } for sending
// transactions (e.g. Solana Pay credit purchases). Does not sign anything by itself.
export async function connectWalletProvider(config, onStage) {
  onStage?.('loading')
  const kit = await loadKit(config)
  let address = kit.getIsConnectedState() ? kit.getAddress('solana') : null
  if (!address) {
    onStage?.('connecting')
    const waiting = waitForConnection(kit)
    await kit.open({ view: 'Connect' })
    address = await waiting
  }
  const provider = kit.getWalletProvider()
  if (!provider) throw Object.assign(new Error('No wallet provider is available.'), { code: 'NO_PROVIDER' })
  return { address, provider }
}
