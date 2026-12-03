import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const ROOT = path.resolve(here, '..')

const env = process.env
const isProd = env.NODE_ENV === 'production'

function int(v, d) {
  const n = Number.parseInt(v ?? '', 10)
  return Number.isFinite(n) ? n : d
}

export const config = {
  isProd,
  // Production listens on Replit's PORT. In development Vite owns :5000 and proxies to the API,
  // so a workspace-level PORT=5000 is ignored to avoid a clash.
  port: isProd ? int(env.PORT, 5000) : int(env.API_PORT, env.PORT && env.PORT !== '5000' ? int(env.PORT, 3001) : 3001),
  // Public origin used for SIWS message domain checks and Stripe redirects.
  publicOrigin: env.PUBLIC_ORIGIN || (isProd ? 'https://music.useclaudia.xyz' : env.REPLIT_DEV_DOMAIN ? `https://${env.REPLIT_DEV_DOMAIN}` : `http://localhost:5000`),
  databaseUrl: env.DATABASE_URL || '',
  dataDir: env.CMG_DATA_DIR || path.join(ROOT, '.data'),

  clerk: {
    publishableKey: env.CLERK_PUBLISHABLE_KEY || '',
    secretKey: env.CLERK_SECRET_KEY || '',
    get enabled() { return Boolean(this.publishableKey && this.secretKey) },
  },
  // Local-only escape hatch so the app can be exercised without Clerk keys. Never enabled in production.
  devLogin: !isProd && env.DEV_LOGIN !== '0',

  reownProjectId: env.REOWN_PROJECT_ID || '',
  solana: {
    cluster: env.SOLANA_CLUSTER || 'devnet',
    rpcUrl: env.SOLANA_RPC_URL || (env.SOLANA_CLUSTER === 'mainnet' ? 'https://api.mainnet-beta.solana.com' : 'https://api.devnet.solana.com'),
    treasury: env.SOLANA_TREASURY || '',
    // USDC mints: mainnet / devnet (Circle).
    usdcMint: env.SOLANA_USDC_MINT || (env.SOLANA_CLUSTER === 'mainnet'
      ? 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'
      : '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'),
  },

  stripe: {
    secretKey: env.STRIPE_SECRET_KEY || '',
    webhookSecret: env.STRIPE_WEBHOOK_SECRET || '',
  },

  ai: {
    model: env.AI_MODEL || 'claude-opus-5-5',
    // Replit AI Integrations (billed to Replit credits) take precedence over a direct key.
    baseURL: env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || undefined,
    apiKey: env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || env.ANTHROPIC_API_KEY || '',
    get viaReplit() { return Boolean(env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL) },
    get enabled() { return Boolean(this.apiKey) },
  },

  storage: {
    bucketId: env.DEFAULT_OBJECT_STORAGE_BUCKET_ID || '',
    privateDir: env.PRIVATE_OBJECT_DIR || '',
    get replit() { return Boolean(this.bucketId || this.privateDir) },
  },

  identifiers: {
    // e.g. "QZWBE" (country + registrant). Leave empty to let the distribution partner assign ISRCs.
    isrcPrefix: (env.ISRC_PREFIX || '').toUpperCase(),
    // GS1 company prefix digits. Leave empty to let the partner assign UPCs.
    upcPrefix: env.UPC_PREFIX || '',
  },

  limits: {
    audioMaxBytes: int(env.AUDIO_MAX_MB, 300) * 1024 * 1024,
    coverMaxBytes: 20 * 1024 * 1024,
    inspectTimeoutMs: 60_000,
  },

  adminWallets: (env.ADMIN_WALLETS || '').split(',').map(s => s.trim()).filter(Boolean),
  adminXUsernames: (env.ADMIN_X_USERNAMES || '').split(',').map(s => s.trim().toLowerCase().replace(/^@/, '')).filter(Boolean),
}
