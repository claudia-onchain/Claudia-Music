import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, CheckCircle2, Copy, LogOut, Monitor, Moon, Plus, Sun, Trash2 } from 'lucide-react'
import PageHeader from '../PageHeader.jsx'
import {
  Avatar, Badge, Button, Callout, Card, Field, IconButton, Input, Meter, Modal, Section, Segmented, Stagger, StaggerItem, Textarea, useToast,
} from '../../components/index.js'
import { useSession } from '../../lib/session.jsx'
import { useXAuth } from '../../lib/clerk.jsx'
import { api } from '../../lib/api.js'
import { walletErrorMessage, walletLink } from '../../lib/wallet.js'
import { getThemePref, setThemePref } from '../../lib/theme.js'
import { SolanaLogo, XLogo } from '../auth/brandIcons.jsx'

const short = (a) => `${a.slice(0, 4)}…${a.slice(-4)}`

function Profile() {
  const { user, setMe, me } = useSession()
  const toast = useToast()
  const [name, setName] = useState(user.displayName || '')
  const [bio, setBio] = useState(user.bio || '')
  const [saving, setSaving] = useState(false)
  const dirty = name !== (user.displayName || '') || bio !== (user.bio || '')
  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      const { user: u } = await api.patch('/api/me', { displayName: name.trim(), bio })
      setMe({ ...me, user: u })
      toast.success('Profile saved')
    } catch (err) {
      toast.error(err)
    } finally {
      setSaving(false)
    }
  }
  return (
    <Section title="Profile">
      <form onSubmit={save} className="ui-stack" style={{ '--gap': '20px' }}>
        <div className="ui-row" style={{ '--gap': '16px' }}>
          <Avatar name={name} src={user.avatarUrl} size={64} />
          <div>
            <div style={{ fontWeight: 600, fontSize: 17 }}>{name || 'Your name'}</div>
            <div className="ui-muted ui-small">{user.xUsername ? `@${user.xUsername}` : 'Wallet account'} · {user.role === 'admin' ? 'Admin' : 'Artist'}</div>
          </div>
        </div>
        <Field label="Display name" required hint="Shown across CMG. Your artist names are set per release.">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </Field>
        <Field label="Bio" hint="A few lines about you. Agents use this when writing promo copy.">
          <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} placeholder="Producer from Lagos making late-night AI-assisted house…" />
        </Field>
        <div><Button type="submit" loading={saving} disabled={!dirty || !name.trim()}>Save profile</Button></div>
      </form>
    </Section>
  )
}

function Accounts() {
  const { me, config, refresh } = useSession()
  const x = useXAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(null)
  const [stage, setStage] = useState(null)
  const xEnabled = Boolean(config?.clerkPublishableKey)

  const linkX = async () => {
    setBusy('x')
    try {
      await x.startX('link', '/app/settings')
    } catch (err) {
      toast.error(err?.message || 'Could not start X sign-in')
      setBusy(null)
    }
  }
  const linkWallet = async () => {
    setBusy('wallet')
    try {
      const addr = await walletLink(config, setStage)
      await refresh()
      toast.success('Wallet linked', { body: short(addr) })
    } catch (err) {
      const m = walletErrorMessage(err)
      toast.error(m.title, { body: m.body })
    } finally {
      setBusy(null)
      setStage(null)
    }
  }
  const unlink = async (address) => {
    setBusy(address)
    try {
      await api.del(`/api/me/wallets/${encodeURIComponent(address)}`)
      await refresh()
      toast.success('Wallet unlinked')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(null)
    }
  }
  return (
    <Section title="Sign-in methods">
      <div className="set-acct">
        <span className="set-acct__icon set-acct__icon--x"><XLogo size={18} /></span>
        <div className="set-acct__body">
          <b>X (Twitter)</b>
          <span>{me.hasX ? `Connected as @${me.user.xUsername}` : 'Sign in with your X account'}</span>
        </div>
        {me.hasX ? (
          <Badge tone="success" icon={<CheckCircle2 />}>Linked</Badge>
        ) : (
          <Button size="sm" variant="x" icon={<XLogo size={14} />} loading={busy === 'x'} disabled={!xEnabled || !x.ready} onClick={linkX}>Link X</Button>
        )}
      </div>
      <div className="ui-stack" style={{ '--gap': '10px' }}>
        <AnimatePresence initial={false}>
          {me.wallets.map((w) => (
            <motion.div key={w.address} className="set-acct" layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }}>
              <span className="set-acct__icon"><SolanaLogo size={18} /></span>
              <div className="set-acct__body">
                <b className="mono" style={{ fontSize: 14 }}>{short(w.address)}</b>
                <span>Solana wallet · linked {new Date(w.linkedAt).toLocaleDateString()}</span>
              </div>
              <IconButton size="sm" variant="ghost" label="Copy address" onClick={() => { navigator.clipboard?.writeText(w.address); toast.info('Address copied') }}><Copy /></IconButton>
              <IconButton size="sm" variant="ghost" label="Unlink wallet" disabled={busy === w.address} onClick={() => unlink(w.address)}><Trash2 /></IconButton>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <div className="ui-row">
        <Button variant="secondary" icon={<Plus />} loading={busy === 'wallet'} disabled={!config?.reownProjectId} onClick={linkWallet}>Link a Solana wallet</Button>
        {stage && <span className="ui-small ui-muted">{{ loading: 'Opening wallets…', connecting: 'Choose a wallet', signing: 'Approve in your wallet', verifying: 'Verifying…' }[stage]}</span>}
      </div>
      <p className="ui-hint">Linked wallets can sign in to this account and pay for credits with SOL or USDC. Signing a message is free and never moves funds.</p>
    </Section>
  )
}

function PlanUsage() {
  const { me } = useSession()
  const nav = useNavigate()
  return (
    <Section title="Plan & usage">
      <div className="ui-row">
        <div style={{ flex: 1 }}>
          <div className="ui-row" style={{ '--gap': '8px' }}>
            <span style={{ fontWeight: 700, fontSize: 20 }}>{me.plan.name}</span>
            <Badge tone={me.user.plan === 'free' ? 'default' : 'lime'}>{me.user.plan === 'free' ? 'Free forever' : 'Member'}</Badge>
          </div>
          <div className="ui-muted ui-small" style={{ marginTop: 4 }}>
            {me.user.planRenewsAt ? `Renews ${new Date(me.user.planRenewsAt).toLocaleDateString()}` : 'Distribution is free. Keep 100% of royalties.'}
          </div>
        </div>
        <Button variant={me.user.plan === 'free' ? 'primary' : 'secondary'} onClick={() => nav('/app/boosts')}>
          {me.user.plan === 'free' ? 'Upgrade' : 'Manage'}
        </Button>
      </div>
      <div className="ui-grid" style={{ '--cols': 3 }}>
        <Card pad className="set-stat"><span className="ui-eyebrow">Credits</span><b>{me.credits}</b></Card>
        <Card pad className="set-stat"><span className="ui-eyebrow">Boost discount</span><b>{Math.round((me.plan.boostDiscount ?? 0) * 100)}%</b></Card>
        <Card pad className="set-stat"><span className="ui-eyebrow">Royalties kept</span><b>{me.plan.royaltyShare ?? 100}%</b></Card>
      </div>
      <Meter label="New tracks this month" used={me.usage.tracks.used} limit={me.usage.tracks.limit} />
      <Meter label="Agent messages this month" used={me.usage.agentMessages.used} limit={me.usage.agentMessages.limit} />
    </Section>
  )
}

function Appearance() {
  const [pref, setPref] = useState(getThemePref())
  return (
    <Section title="Appearance">
      <Field label="Theme">
        <div>
          <Segmented
            aria-label="Theme"
            value={pref}
            onChange={(v) => { setThemePref(v); setPref(v) }}
            options={[
              { value: 'light', label: <span className="ui-row" style={{ '--gap': '6px' }}><Sun size={15} />Light</span> },
              { value: 'dark', label: <span className="ui-row" style={{ '--gap': '6px' }}><Moon size={15} />Dark</span> },
              { value: 'system', label: <span className="ui-row" style={{ '--gap': '6px' }}><Monitor size={15} />System</span> },
            ]}
          />
        </div>
      </Field>
    </Section>
  )
}

function Danger() {
  const { logout } = useSession()
  const nav = useNavigate()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { if (!open) setText('') }, [open])
  const del = async () => {
    setBusy(true)
    try {
      await api.del('/api/me', { confirm: 'DELETE' })
      await logout()
      toast.info('Your account was deleted')
      nav('/', { replace: true })
    } catch (err) {
      toast.error(err)
      setBusy(false)
    }
  }
  return (
    <Section title="Account">
      <div className="ui-row">
        <div style={{ flex: 1 }}>
          <b>Sign out</b>
          <div className="ui-muted ui-small">Sign out of CMG on this device.</div>
        </div>
        <Button variant="secondary" icon={<LogOut />} onClick={async () => { await logout(); nav('/') }}>Sign out</Button>
      </div>
      <hr className="ui-divider" />
      <div className="ui-row">
        <div style={{ flex: 1 }}>
          <b style={{ color: 'var(--danger)' }}>Delete account</b>
          <div className="ui-muted ui-small">Removes your profile, drafts, files and linked sign-ins. Live releases get a takedown request.</div>
        </div>
        <Button variant="danger" icon={<Trash2 />} onClick={() => setOpen(true)}>Delete account</Button>
      </div>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Delete your CMG account?"
        description="This can’t be undone. Drafts and uploaded files are deleted, linked X and wallets are removed, and live releases are sent a takedown request."
        footer={<>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={busy} disabled={text !== 'DELETE'} onClick={del}>Delete forever</Button>
        </>}
      >
        <Callout tone="warning" icon={<AlertTriangle />}>Royalties already earned but not yet paid out may be forfeited. Withdraw first if you can.</Callout>
        <div style={{ height: 16 }} />
        <Field label='Type "DELETE" to confirm'>
          <Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" data-autofocus />
        </Field>
      </Modal>
    </Section>
  )
}

export default function Settings() {
  const { me } = useSession()
  if (!me) return null
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile, sign-in methods, plan and preferences." />
      <Stagger className="ui-stack" style={{ '--gap': '22px' }} gap={0.07}>
        <StaggerItem><Profile /></StaggerItem>
        <StaggerItem><Accounts /></StaggerItem>
        <StaggerItem><PlanUsage /></StaggerItem>
        <StaggerItem><Appearance /></StaggerItem>
        <StaggerItem><Danger /></StaggerItem>
      </Stagger>
    </>
  )
}
