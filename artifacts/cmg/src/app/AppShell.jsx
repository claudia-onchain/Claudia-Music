import React, { Suspense, useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart3, Bell, ChevronDown, Coins, Disc3, GraduationCap, Home, LogOut, Menu as MenuIcon, Moon, MoreHorizontal,
  Rocket, Settings, ShieldCheck, Sun, Users, Wallet, Wrench, ListMusic, Monitor, KeyRound, Sparkles,
} from 'lucide-react'
import { Avatar, Badge, IconButton, Logo, Menu, Sheet, Skeleton, useToast } from '../components/index.js'
import { useSession } from '../lib/session.jsx'
import { getThemePref, setThemePref } from '../lib/theme.js'

const PRIMARY_NAV = [
  { to: '/app', label: 'Home', icon: Home, end: true },
]
const CATALOG_NAV = [
  { to: '/app/releases', label: 'Releases', icon: Disc3 },
  { to: '/app/releases?view=tracks', label: 'Tracks', icon: ListMusic, matchSearch: 'view=tracks' },
  { to: null, label: 'Artists', icon: Users, soon: true },
]
const MAIN_NAV = [
  { to: '/app/agents', label: 'Claudia', icon: Sparkles, accent: true },
  { to: '/app/developer', label: 'Agents & API', icon: KeyRound },
  { to: '/app/boosts', label: 'Boosts', icon: Rocket },
  { to: '/app/tools', label: 'Tools', icon: Wrench },
  { to: '/app/academy', label: 'Academy', icon: GraduationCap },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/app/earnings', label: 'Earnings', icon: Wallet },
]
const TABS = [
  { to: '/app', label: 'Home', icon: Home, end: true },
  { to: '/app/releases', label: 'Releases', icon: Disc3 },
  { to: '/app/agents', label: 'Claudia', icon: Sparkles },
  { to: '/app/developer', label: 'Agents', icon: KeyRound },
]

function NavItem({ item, onNavigate }) {
  const loc = useLocation()
  const Icon = item.icon
  if (item.soon) {
    return (
      <span className="shell-nav__item shell-nav__item--disabled" aria-disabled="true">
        <Icon aria-hidden="true" /> <span>{item.label}</span> <Badge>Soon</Badge>
      </span>
    )
  }
  const [path, search] = item.to.split('?')
  const isActive = (active) => {
    if (item.matchSearch) return loc.pathname === path && loc.search.includes(item.matchSearch)
    if (path === '/app/releases') return active && !loc.search.includes('view=tracks')
    return active
  }
  return (
    <NavLink to={item.to} end={item.end} onClick={onNavigate} className={({ isActive: a }) => `shell-nav__item ${isActive(a) ? 'is-active' : ''}`}>
      {({ isActive: a }) => (
        <>
          {isActive(a) && <motion.span layoutId="nav-active" className="shell-nav__active" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
          <Icon aria-hidden="true" />
          <span>{item.label}</span>
          {item.accent && <span className="shell-nav__spark" aria-hidden="true" />}
          {search && null}
        </>
      )}
    </NavLink>
  )
}

function ThemeSwitch() {
  const [pref, setPref] = useState(getThemePref())
  const options = [
    { v: 'light', icon: Sun, label: 'Light' },
    { v: 'dark', icon: Moon, label: 'Dark' },
    { v: 'system', icon: Monitor, label: 'System' },
  ]
  return (
    <div className="shell-theme" role="group" aria-label="Theme">
      {options.map(({ v, icon: I, label }) => (
        <button key={v} type="button" aria-pressed={pref === v} title={label} onClick={() => { setThemePref(v); setPref(v) }}>
          <I aria-hidden="true" /><span className="sr-only">{label}</span>
        </button>
      ))}
    </div>
  )
}

function Sidebar() {
  const { me, user } = useSession()
  const [catalogOpen, setCatalogOpen] = useState(true)
  return (
    <aside className="shell-sidebar" aria-label="Main navigation">
      <div className="shell-sidebar__logo"><Logo to="/app" /></div>
      <nav className="shell-nav">
        {PRIMARY_NAV.map((i) => <NavItem key={i.label} item={i} />)}
        <button type="button" className="shell-nav__group" aria-expanded={catalogOpen} onClick={() => setCatalogOpen((o) => !o)}>
          <ListMusic aria-hidden="true" /> <span>Catalog</span>
          <motion.span animate={{ rotate: catalogOpen ? 180 : 0 }} style={{ marginLeft: 'auto', display: 'grid' }}><ChevronDown aria-hidden="true" /></motion.span>
        </button>
        <AnimatePresence initial={false}>
          {catalogOpen && (
            <motion.div className="shell-nav__sub" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
              {CATALOG_NAV.map((i) => <NavItem key={i.label} item={i} />)}
            </motion.div>
          )}
        </AnimatePresence>
        {MAIN_NAV.map((i) => <NavItem key={i.label} item={i} />)}
        {user?.role === 'admin' && <NavItem item={{ to: '/app/admin', label: 'Admin', icon: ShieldCheck }} />}
      </nav>
      <NavLink to="/app/settings" className="shell-account">
        <Avatar name={user?.displayName} src={user?.avatarUrl} size={40} />
        <div className="shell-account__meta">
          <strong>{user?.displayName}</strong>
          <span>{me?.plan?.name ?? 'Free'} plan · {me?.credits ?? 0} credits</span>
        </div>
        <Settings aria-hidden="true" className="shell-account__gear" />
      </NavLink>
    </aside>
  )
}

function TopBar({ onMore }) {
  const { me, user, logout } = useSession()
  const nav = useNavigate()
  const toast = useToast()
  const signOut = async () => {
    await logout()
    toast.info('Signed out')
    nav('/')
  }
  return (
    <header className="shell-topbar">
      <div className="shell-topbar__mobile-logo"><Logo to="/app" /></div>
      <div className="ui-spacer" />
      <motion.button type="button" className="shell-credits" onClick={() => nav('/app/boosts')} whileTap={{ scale: 0.95 }} aria-label={`${me?.credits ?? 0} credits. Open boosts`}>
        <Coins aria-hidden="true" />
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.b key={me?.credits ?? 0} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }}>{me?.credits ?? 0}</motion.b>
        </AnimatePresence>
        <span className="shell-credits__label">credits</span>
      </motion.button>
      <IconButton label={`Approvals${me?.pendingActions ? ` (${me.pendingActions} waiting)` : ''}`} badge={me?.pendingActions} onClick={() => nav('/app/agents?tab=approvals')}>
        <Bell />
      </IconButton>
      <Menu
        trigger={(p) => (
          <button type="button" className="shell-avatar-btn" aria-label="Account menu" {...p}>
            <Avatar name={user?.displayName} src={user?.avatarUrl} size={40} />
          </button>
        )}
        items={[
          { content: (
            <div className="shell-menu-head">
              <strong>{user?.displayName}</strong>
              <span>{user?.xUsername ? `@${user.xUsername}` : me?.wallets?.[0] ? `${me.wallets[0].address.slice(0, 4)}…${me.wallets[0].address.slice(-4)}` : ''}</span>
            </div>
          ) },
          { separator: true },
          { label: 'Settings', icon: <Settings />, onClick: () => nav('/app/settings') },
          { label: 'Buy credits', icon: <Coins />, onClick: () => nav('/app/boosts') },
          { content: <div style={{ padding: '6px 8px' }}><ThemeSwitch /></div> },
          { separator: true },
          { label: 'Sign out', icon: <LogOut />, danger: true, onClick: signOut },
        ]}
      />
      <IconButton className="shell-topbar__more" label="More" variant="ghost" onClick={onMore}><MenuIcon /></IconButton>
    </header>
  )
}

function TabBar({ onMore }) {
  return (
    <nav className="shell-tabbar" aria-label="Primary">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `shell-tab ${isActive ? 'is-active' : ''}`}>
          {({ isActive }) => (
            <>
              {isActive && <motion.span layoutId="tab-active" className="shell-tab__pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <Icon aria-hidden="true" />
              <span>{label}</span>
            </>
          )}
        </NavLink>
      ))}
      <button type="button" className="shell-tab" onClick={onMore}>
        <MoreHorizontal aria-hidden="true" />
        <span>More</span>
      </button>
    </nav>
  )
}

function MoreSheet({ open, onClose }) {
  const { user, logout } = useSession()
  const nav = useNavigate()
  const go = (to) => {
    onClose()
    nav(to)
  }
  const items = [
    ...MAIN_NAV.filter((i) => !['/app/agents', '/app/developer'].includes(i.to)),
    { to: '/app/releases?view=tracks', label: 'Tracks', icon: ListMusic },
    { to: '/app/settings', label: 'Settings', icon: Settings },
    ...(user?.role === 'admin' ? [{ to: '/app/admin', label: 'Admin', icon: ShieldCheck }] : []),
  ]
  return (
    <Sheet open={open} onClose={onClose} title="More">
      <div className="shell-more">
        {items.map(({ to, label, icon: Icon }) => (
          <button key={to} type="button" className="shell-more__item" onClick={() => go(to)}>
            <span className="shell-more__icon"><Icon aria-hidden="true" /></span>
            {label}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 }}>
        <ThemeSwitch />
        <button type="button" className="ui-btn ui-btn--ghost ui-btn--sm" onClick={async () => { onClose(); await logout(); nav('/') }}>
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </Sheet>
  )
}

function PageFallback() {
  return (
    <div className="ui-stack" style={{ '--gap': '18px' }} aria-busy="true">
      <Skeleton w={260} h={34} />
      <Skeleton h={160} r={24} />
      <Skeleton h={260} r={24} />
    </div>
  )
}

export default function AppShell() {
  const loc = useLocation()
  const outlet = useOutlet()
  const [more, setMore] = useState(false)
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [loc.pathname])
  return (
    <div className="shell">
      <Sidebar />
      <div className="shell-main">
        <TopBar onMore={() => setMore(true)} />
        <main className="shell-content" id="main">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={loc.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
              transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <Suspense fallback={<PageFallback />}>{outlet}</Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
      <TabBar onMore={() => setMore(true)} />
      <MoreSheet open={more} onClose={() => setMore(false)} />
    </div>
  )
}
