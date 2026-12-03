import { config } from '../config.js'
import { one, query, tx, audit } from '../db/index.js'
import { grantCredits } from '../lib/credits.js'

const WELCOME_CREDITS = 3

function adminFor({ xUsername, wallet }) {
  if (xUsername && config.adminXUsernames.includes(xUsername.toLowerCase())) return true
  if (wallet && config.adminWallets.includes(wallet)) return true
  return false
}

async function welcome(userId) {
  await grantCredits(userId, WELCOME_CREDITS, 'Welcome credits', `welcome:${userId}`)
}

export async function upsertXUser({ clerkUserId, xUsername, displayName, avatarUrl }) {
  const existing = await one('SELECT * FROM users WHERE clerk_user_id = $1', [clerkUserId])
  if (existing) {
    if (existing.deleted_at) throw Object.assign(new Error('This account was deleted'), { status: 403 })
    return one(
      `UPDATE users SET x_username = $2, avatar_url = COALESCE($3, avatar_url),
         role = CASE WHEN $4 THEN 'admin' ELSE role END
       WHERE id = $1 RETURNING *`,
      [existing.id, xUsername, avatarUrl, adminFor({ xUsername })],
    )
  }
  const user = await one(
    `INSERT INTO users (clerk_user_id, x_username, display_name, avatar_url, role)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [clerkUserId, xUsername, displayName || xUsername || 'New artist', avatarUrl, adminFor({ xUsername }) ? 'admin' : 'artist'],
  )
  await welcome(user.id)
  await audit(user.id, 'user.created', { via: 'x', xUsername })
  return user
}

export async function upsertWalletUser(address) {
  const existing = await one('SELECT u.* FROM wallets w JOIN users u ON u.id = w.user_id WHERE w.address = $1', [address])
  if (existing) {
    if (existing.deleted_at) throw Object.assign(new Error('This account was deleted'), { status: 403 })
    if (adminFor({ wallet: address }) && existing.role !== 'admin') {
      return one(`UPDATE users SET role = 'admin' WHERE id = $1 RETURNING *`, [existing.id])
    }
    return existing
  }
  const user = await tx(async (t) => {
    const u = await t.one(
      `INSERT INTO users (display_name, role) VALUES ($1, $2) RETURNING *`,
      [`${address.slice(0, 4)}…${address.slice(-4)}`, adminFor({ wallet: address }) ? 'admin' : 'artist'],
    )
    await t.query('INSERT INTO wallets (address, user_id) VALUES ($1, $2)', [address, u.id])
    return u
  })
  await welcome(user.id)
  await audit(user.id, 'user.created', { via: 'wallet', address })
  return user
}

export async function linkWallet(userId, address) {
  const owner = await one('SELECT user_id FROM wallets WHERE address = $1', [address])
  if (owner && owner.user_id !== userId) {
    throw Object.assign(new Error('This wallet is already linked to another CMG account'), { status: 409 })
  }
  if (!owner) await query('INSERT INTO wallets (address, user_id) VALUES ($1, $2)', [address, userId])
  await audit(userId, 'wallet.linked', { address })
}

export async function linkX(userId, { clerkUserId, xUsername, avatarUrl }) {
  const owner = await one('SELECT id FROM users WHERE clerk_user_id = $1', [clerkUserId])
  if (owner && owner.id !== userId) {
    throw Object.assign(new Error('This X account is already linked to another CMG account'), { status: 409 })
  }
  const user = await one(
    `UPDATE users SET clerk_user_id = $2, x_username = $3, avatar_url = COALESCE(avatar_url, $4) WHERE id = $1 RETURNING *`,
    [userId, clerkUserId, xUsername, avatarUrl],
  )
  await audit(userId, 'x.linked', { xUsername })
  return user
}

export async function devUser(name) {
  const handle = String(name || 'demo').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20) || 'demo'
  const clerkUserId = `dev_${handle}`
  const user = await upsertXUser({ clerkUserId, xUsername: handle, displayName: name || 'Demo Artist', avatarUrl: null })
  if (handle === 'admin' && user.role !== 'admin') return one(`UPDATE users SET role = 'admin' WHERE id = $1 RETURNING *`, [user.id])
  return user
}
