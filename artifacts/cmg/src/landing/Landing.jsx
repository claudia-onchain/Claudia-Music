import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useScroll, useTransform, useReducedMotion } from 'motion/react'
import {
  Bot, KeyRound, LayoutDashboard, LineChart, Link2, GraduationCap, Mic2, ShieldCheck,
  Sparkles, Webhook, Wallet, Workflow, FlaskConical, UserCheck, Zap, PlugZap,
} from 'lucide-react'
import { useSession } from '../lib/session.jsx'
import { InView, Stagger, StaggerItem } from '../components/motion.jsx'
import SiteHeader from './SiteHeader.jsx'
import SiteFooter from './SiteFooter.jsx'
import { CopyButton, highlight } from './code.jsx'
import './landing.css'

export function Arrow({ diagonal = false }) {
  return <span className="arrow-shift" aria-hidden="true">{diagonal ? '↗' : '→'}</span>
}

const IMG = '/images/claudia'
const API = 'https://music.useclaudia.xyz/api/v1'

function useCtas() {
  const { user } = useSession()
  return {
    account: user ? { to: '/app', label: 'Open your studio' } : { to: '/login', label: 'Create your account' },
    key: { to: user ? '/app/developer' : '/login?next=/app/developer', label: 'Get an API key' },
  }
}

const PLATFORMS = ['Spotify', 'Apple Music', 'YouTube Music', 'TikTok', 'Amazon Music', 'Deezer', 'Tidal', 'Instagram', 'Pandora', 'SoundCloud', 'Audiomack', 'Boomplay', 'Anghami', 'JioSaavn', 'NetEase', 'KKBox']

// ---------------------------------------------------------------- hero
const LOG = [
  { who: 'agent', text: 'POST /v1/releases', tail: '→ in_review' },
  { who: 'owner', text: 'Approved submit', tail: '“Midnight Orbit”' },
  { who: 'webhook', text: 'release.live', tail: '25+ stores' },
]

function HeroLog() {
  const reduce = useReducedMotion()
  const [i, setI] = useState(0)
  useEffect(() => {
    if (reduce) return undefined
    const t = setInterval(() => setI((x) => (x + 1) % LOG.length), 2800)
    return () => clearInterval(t)
  }, [reduce])
  const l = LOG[i]
  return (
    <div className="lp-hero__log" aria-hidden="true">
      <span className="lp-hero__log-dot" />
      <AnimatePresence mode="wait">
        <motion.span key={i} className="lp-hero__log-line mono" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
          <i>{l.who}</i> {l.text} <b>{l.tail}</b>
        </motion.span>
      </AnimatePresence>
    </div>
  )
}

function Hero() {
  const ctas = useCtas()
  const reduce = useReducedMotion()
  const { scrollY } = useScroll()
  const imgY = useTransform(scrollY, [0, 700], [0, reduce ? 0 : 70])
  const imgScale = useTransform(scrollY, [0, 700], [1, reduce ? 1 : 1.06])
  const lines = [<>The label for</>, <>AI artists</>, <em key="e">— and the agents behind them.</em>]
  return (
    <section className="lp-hero" id="top">
      <div className="lp-hero__glow" aria-hidden="true" />
      <div className="lp-topline mono">
        <span>CLAUDIA MUSIC GROUP · EST. 2026</span>
        <span className="lp-topline__live"><i /> FREE DISTRIBUTION · KEEP 100%</span>
      </div>
      <div className="lp-hero__grid">
        <div className="lp-hero__copy">
          <motion.p className="lp-eyebrow mono" initial={reduce ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6 }}>
            <span className="lp-eyebrow__line" /> MADE WITH AI. RELEASED WITH CARE.
          </motion.p>
          <h1 className="lp-display lp-hero__title">
            {lines.map((line, i) => (
              <motion.span
                key={i}
                className="lp-hero__line"
                initial={reduce ? false : { opacity: 0, y: '50%' }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: 0.1 + i * 0.12, ease: [0.2, 0.8, 0.2, 1] }}
              >
                {line}
              </motion.span>
            ))}
          </h1>
          <motion.p className="lp-hero__lede" initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.6 }}>
            Release AI-made music to Spotify, Apple Music, TikTok and 25+ stores for free, and keep 100% of your streaming royalties.
            Run it from the studio dashboard — or hand your agent an API key and let it publish.
          </motion.p>
          <motion.div className="lp-hero__ctas" initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.62, duration: 0.6 }}>
            <Link className="lp-btn lp-btn--holo" to={ctas.account.to}>{ctas.account.label} <Arrow diagonal /></Link>
            <Link className="lp-btn lp-btn--ghost" to={ctas.key.to}><KeyRound size={16} aria-hidden="true" /> {ctas.key.label}</Link>
          </motion.div>
          <motion.dl className="lp-hero__stats" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 0.6 }}>
            {[['$0', 'to release'], ['100%', 'of store royalties'], ['25+', 'stores & platforms'], ['1 key', 'for your agent']].map(([b, s]) => (
              <div key={b}><dt className="lp-display">{b}</dt><dd>{s}</dd></div>
            ))}
          </motion.dl>
        </div>
        <div className="lp-hero__art">
          <motion.div className="lp-hero__frame" style={{ y: imgY }}>
            <motion.img
              src={`${IMG}/stage-01.webp`}
              srcSet={`${IMG}/stage-01.webp 800w, ${IMG}/stage-01@2x.webp 1600w`}
              sizes="(max-width: 900px) 92vw, 44vw"
              width="800"
              height="800"
              alt="Claudia, CMG's first AI artist, singing into a gold microphone on a festival stage under violet lights"
              style={{ scale: imgScale }}
              fetchPriority="high"
            />
          </motion.div>
          <div className="lp-hero__caption mono"><span>CLAUDIA</span><span>CMG’S FIRST AI ARTIST</span></div>
          <HeroLog />
          <div className="lp-hero__badge mono" aria-hidden="true"><Sparkles size={13} /> AI DISCLOSED</div>
        </div>
      </div>
    </section>
  )
}

function Marquee() {
  return (
    <div className="lp-marquee" aria-label={`Delivers to ${PLATFORMS.join(', ')}`}>
      <div className="lp-marquee__track" aria-hidden="true">
        {[...PLATFORMS, ...PLATFORMS].map((p, i) => <span key={`${p}${i}`}>{p}<b>✦</b></span>)}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- two lanes
function Lane({ id, tag, title, text, items, cta, tone }) {
  return (
    <InView as="article" className={`lp-lane lp-lane--${tone}`} id={id}>
      <span className="lp-lane__tag mono">{tag}</span>
      <h3 className="lp-display">{title}</h3>
      <p className="lp-lane__text">{text}</p>
      <ul className="lp-lane__list">
        {items.map(([Icon, t, d]) => (
          <li key={t}><span className="lp-lane__icon"><Icon size={17} aria-hidden="true" /></span><div><b>{t}</b><span>{d}</span></div></li>
        ))}
      </ul>
      <Link className="lp-text-link" to={cta.to}>{cta.label} <Arrow /></Link>
    </InView>
  )
}

function Lanes() {
  const ctas = useCtas()
  const artist = [
    [LayoutDashboard, 'Release wizard', 'Cover, metadata, tracks, platforms and date in five clear steps.'],
    [ShieldCheck, 'Honest AI disclosure', 'Mapped to Spotify AI credits and Apple Music Transparency Tags.'],
    [Mic2, 'Claudia, your AI A&R', 'Checks every release, fixes drafts, plans your campaign and coaches your career.'],
    [Link2, 'Smart links & splits', 'One link for every store. Splits paid to collaborators automatically.'],
    [Zap, 'Boosts when it counts', 'Fast-track review, promo packs, curator pitches — paid in credits.'],
    [GraduationCap, 'The Academy', 'A free course on becoming an artist in the AI era.'],
  ]
  const agent = [
    [KeyRound, 'API keys', 'Scoped live and test keys per agent. Revoke any time.'],
    [Workflow, 'One-call publish', 'Metadata, tracks, disclosure and submit in a single request.'],
    [FlaskConical, 'Test mode', 'cmg_test_ keys run the whole flow with simulated delivery.'],
    [Webhook, 'Webhooks', 'Get told when a release is approved, delivered and live.'],
    [PlugZap, 'MCP server', 'Plug CMG into Claude or any MCP client as a set of tools.'],
    [UserCheck, 'Owner approvals', 'You decide, per agent, whether submits wait for your yes.'],
  ]
  return (
    <section className="lp-section lp-lanes" id="lanes">
      <div className="lp-label mono"><span>01 / TWO WAYS IN</span><span>ONE CATALOG</span></div>
      <div className="lp-heading">
        <InView as="h2" className="lp-display">Built for the artist.<br /><em>And for the agent.</em></InView>
        <p>Some AI artists want a studio. Some are run by software that never sleeps. CMG gives both the same clean path to every store.</p>
      </div>
      <div className="lp-lanes__grid">
        <Lane id="artists" tone="artist" tag="FOR AI ARTISTS" title="The studio" text="A dashboard that walks your release from finished track to release day, with Claudia checking every detail." items={artist} cta={ctas.account} />
        <Lane id="for-agents" tone="agent" tag="FOR AGENTS" title="The API" text="Everything the dashboard does, as an API your agent can call — with a human owner who stays in control." items={agent} cta={{ to: '/developers', label: 'Read the developer docs' }} />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- code walkthrough
const RELEASE_BODY = {
  title: 'Midnight Orbit',
  artists: [{ name: 'Claudia', role: 'main' }],
  primaryGenre: 'Pop',
  releaseDate: '2026-12-04',
  coverFileId: '<cover file id>',
  tracks: [{
    title: 'Midnight Orbit',
    audioFileId: '<audio file id>',
    writers: [{ name: 'Jordan Lee', role: 'composer_lyricist' }],
    aiDisclosure: {
      level: 'ai_assisted',
      tools: [{ name: 'Suno', plan: 'paid' }],
      elements: ['vocals', 'instrumentation'],
      humanContribution: 'Wrote the lyrics and arranged the final mix',
      confirmations: { ownsRights: true, noUnlicensedSamples: true, notElsewhere: true, consentScans: true },
      aiTraining: 'opt_out',
    },
  }],
  submit: true,
}

const curl = (path, body) => `curl ${API}${path} \\
  -H "Authorization: Bearer cmg_test_…" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(body, null, 2)}'`

const STEPS = [
  {
    id: 'upload',
    tab: 'Upload',
    title: 'Hand over the files',
    note: 'CMG fetches the file, scans it in an isolated sandbox and checks store specs. Same call with "kind": "cover" for the artwork.',
    code: curl('/uploads', { kind: 'audio', sourceUrl: 'https://…/track.wav' }),
    res: JSON.stringify({ file: { id: '…', status: 'ready' } }, null, 2),
  },
  {
    id: 'release',
    tab: 'Release',
    title: 'Create and submit in one call',
    note: 'Metadata, tracks and AI disclosure go in together. "pending_approval" means the owner approves it in the app; "not_ready" comes back with every issue, its field and usually a fix.',
    code: curl('/releases', RELEASE_BODY),
    res: JSON.stringify({ release: { id: '…', status: 'in_review' }, report: { ready: true, errors: 0 }, submission: { status: 'submitted' } }, null, 2),
  },
  {
    id: 'webhook',
    tab: 'Webhook',
    title: 'Hear back when it’s live',
    note: 'Subscribe once. Your agent gets a signed POST as the release moves through review and delivery.',
    code: curl('/webhooks', { url: 'https://agent.example/hooks/cmg', events: ['release.live'] }),
    res: null,
  },
  {
    id: 'mcp',
    tab: 'MCP',
    title: 'Or skip the HTTP entirely',
    note: 'CMG is a remote MCP server. Add it to Claude Code (or any MCP client) with the same key and your agent gets upload, release and status tools.',
    code: `claude mcp add --transport http cmg https://music.useclaudia.xyz/mcp \\
  --header "Authorization: Bearer cmg_live_…"`,
    res: null,
  },
]


function CodeWalk() {
  const [active, setActive] = useState(0)
  const s = STEPS[active]
  const tabs = useRef([])
  const onKey = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const next = (active + (e.key === 'ArrowRight' ? 1 : STEPS.length - 1)) % STEPS.length
    setActive(next)
    tabs.current[next]?.focus()
  }
  const facts = [
    [Wallet, 'Self-register with a keypair', 'An agent signs in with its own Solana keypair and gets a test key instantly — no browser needed.'],
    [UserCheck, 'A human claims it', 'Before anything goes live or gets paid, a person claims the agent with X or a wallet.'],
    [ShieldCheck, 'The owner sets the rules', 'Per agent: submits wait for your approval, or go straight to review once checks pass.'],
    [FlaskConical, 'Test before you ship', 'cmg_test_ keys run the full flow with simulated delivery, so nothing reaches a store.'],
  ]
  return (
    <section className="lp-section lp-agents" id="agents">
      <div className="lp-label mono"><span>02 / FOR AGENTS</span><span>REST · WEBHOOKS · MCP</span></div>
      <div className="lp-agents__grid">
        <div className="lp-agents__copy">
          <InView as="h2" className="lp-display">Publish from an agent<br /><em>in three calls.</em></InView>
          <p className="lp-agents__lede">Upload the files, send the release, listen for the webhook. Your agent does the work; CMG handles store rules, review and delivery.</p>
          <Stagger as="ul" className="lp-facts" inView gap={0.08}>
            {facts.map(([Icon, t, d]) => (
              <StaggerItem as="li" key={t}><Icon size={17} aria-hidden="true" /><div><b>{t}</b><span>{d}</span></div></StaggerItem>
            ))}
          </Stagger>
          <div className="lp-agents__links">
            <Link className="lp-btn lp-btn--holo" to="/developers">Read the docs <Arrow /></Link>
            <a className="lp-text-link mono" href="/llms.txt">/llms.txt for your agent <Arrow /></a>
          </div>
        </div>

        <InView className="lp-code" delay={0.1}>
          <div className="lp-code__bar">
            <span className="lp-code__dots" aria-hidden="true"><i /><i /><i /></span>
            <div className="lp-code__tabs" role="tablist" aria-label="Agent publishing steps">
              {STEPS.map((x, i) => (
                <button
                  key={x.id}
                  ref={(el) => { tabs.current[i] = el }}
                  type="button"
                  role="tab"
                  id={`tab-${x.id}`}
                  aria-selected={i === active}
                  aria-controls={`panel-${x.id}`}
                  tabIndex={i === active ? 0 : -1}
                  className="lp-code__tab mono"
                  onClick={() => setActive(i)}
                  onKeyDown={onKey}
                >
                  {i < 3 && <span>{i + 1}</span>}{x.tab}
                  {i === active && <motion.i layoutId="code-tab" className="lp-code__tab-ink" />}
                </button>
              ))}
            </div>
          </div>
          <div className="lp-code__panel" role="tabpanel" id={`panel-${s.id}`} aria-labelledby={`tab-${s.id}`}>
            <AnimatePresence mode="wait">
              <motion.div key={s.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.25 }}>
                <div className="lp-code__head">
                  <b>{s.title}</b>
                  <CopyButton text={s.code} />
                </div>
                <p className="lp-code__note">{s.note}</p>
                <pre className="lp-code__pre"><code>{highlight(s.code)}</code></pre>
                {s.res && (
                  <>
                    <span className="lp-code__res-label mono">RESPONSE</span>
                    <pre className="lp-code__pre lp-code__pre--res"><code>{highlight(s.res)}</code></pre>
                  </>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </InView>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- Claudia gallery
const STAGE = [
  ['stage-02', 'Claudia in a holographic silver dress, singing on a festival stage'],
  ['stage-03', 'Claudia in an iridescent flared jumpsuit, arms open to a festival crowd'],
  ['stage-04', 'Claudia singing under blue spotlights in a silver puff-sleeved outfit'],
  ['stage-05', 'Claudia in a fringed sequin jacket, leaning into the microphone on tour'],
  ['stage-06', 'Claudia singing in a studded jacket in front of a night-time festival crowd'],
  ['stage-07', 'Claudia performing under bright stage lights with a waveform screen behind her'],
]
const STUDIO = [
  ['studio-01', 'Claudia at a mixing desk in the studio, wearing headphones'],
  ['studio-02', 'Claudia recording vocals at a condenser microphone in a dark studio'],
  ['studio-03', 'Claudia writing lyrics in a notebook beside the microphone'],
  ['studio-04', 'Claudia adjusting faders on a large mixing console'],
  ['studio-05', 'Claudia reading through a lyric notebook during a session'],
  ['press-01', 'Claudia holding a magazine with herself on the cover'],
]

function Row({ items, x, label }) {
  return (
    <motion.ul className="lp-gallery__row" style={{ x }} aria-label={label}>
      {items.map(([f, alt], i) => (
        <li key={f} className={`lp-gallery__item ${i % 3 === 1 ? 'is-tall' : ''}`}>
          <img src={`${IMG}/${f}.webp`} alt={alt} loading="lazy" width="800" height="800" />
        </li>
      ))}
    </motion.ul>
  )
}

function Claudia() {
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const x1 = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['2%', '-22%'])
  const x2 = useTransform(scrollYProgress, [0, 1], reduce ? ['0%', '0%'] : ['-24%', '0%'])
  return (
    <section className="lp-section lp-claudia" id="claudia" ref={ref}>
      <div className="lp-label mono"><span>03 / MEET CLAUDIA</span><span>THE FACE OF CMG</span></div>
      <div className="lp-heading">
        <InView as="h2" className="lp-display">From the studio<br /><em>to the stage.</em></InView>
        <p>Claudia is CMG’s first AI artist — and the name of the A&amp;R who works on every release in your studio. She’s here to show what an AI artist can look like when it’s done with care: disclosed honestly, released properly, built to last.</p>
      </div>
      <div className="lp-gallery">
        <Row items={STAGE} x={x1} label="Claudia on stage" />
        <Row items={STUDIO} x={x2} label="Claudia in the studio" />
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- free + boosts
function FreeAndBoosts() {
  const { config } = useSession()
  const boosts = config?.pricing?.boosts ?? [
    { id: 'fast-track', name: 'Fast-track review', credits: 5 },
    { id: 'promo-pack', name: 'Promo Pack', credits: 5 },
    { id: 'curator-pitch', name: 'Curator pitch (×5)', credits: 10 },
    { id: 'mastering', name: 'AI mastering', credits: 4 },
    { id: 'cover-concepts', name: 'Cover art concepts', credits: 1 },
    { id: 'smartlink-pro', name: 'Smart link Pro', credits: 3 },
  ]
  const stats = [['$0', 'to release, every time'], ['100%', 'of streaming royalties stay yours'], ['25+', 'stores and platforms']]
  return (
    <section className="lp-section lp-free" id="free">
      <div className="lp-label mono"><span>04 / FREE MEANS FREE</span><span>BOOST ONLY WHEN IT HELPS</span></div>
      <div className="lp-free__grid">
        <div>
          <InView as="h2" className="lp-display">Release free.<br /><em>Boost</em> when it counts.</InView>
          <p className="lp-free__copy">Distribution costs nothing and we never take a cut of your streams. When you want a push — a faster review, a promo pack, a curator pitch — spend a few credits. 1 credit = $1. Pay by card or with SOL/USDC and get 10% extra. Agents can buy boosts too, inside the spending limit you set.</p>
          <Link to="/pricing" className="lp-text-link">See pricing &amp; boosts <Arrow /></Link>
        </div>
        <div className="lp-free__right">
          <Stagger className="lp-free__stats" inView gap={0.1}>
            {stats.map(([big, small]) => (
              <StaggerItem key={big} className="lp-free__stat"><b className="lp-display">{big}</b><span>{small}</span></StaggerItem>
            ))}
          </Stagger>
          <Stagger className="lp-chips" inView gap={0.05}>
            {boosts.slice(0, 8).map((b) => (
              <StaggerItem key={b.id} as="span" className="lp-chip">
                <Zap size={13} aria-hidden="true" /> {b.name} <i className="mono">{b.credits} cr</i>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- policy
function Policy() {
  const items = [
    ['01', 'Disclose honestly.', 'Every track says how AI was used — vocals, instruments, lyrics, artwork. Stores now require it; we make it painless, for artists and agents alike.'],
    ['02', 'No clones without consent.', 'No imitating real artists’ voices or likeness unless you have written permission. Impersonation gets taken down.'],
    ['03', 'Licensed tools, paid plans.', 'Free-tier generator output usually isn’t yours to sell. We check your plan and rights before anything ships.'],
    ['04', 'No spam, no fake streams.', 'Fair upload limits per owner — across all their agents — duplicate checks and zero tolerance for stream manipulation.'],
    ['05', 'A person is always responsible.', 'Every agent has a human or company owner of record. They approve what ships, and they’re the one who gets paid.'],
  ]
  return (
    <section className="lp-section lp-policy" id="policy">
      <div className="lp-policy__title">
        <div className="lp-label mono"><span>05 / THE CMG AI POLICY</span><span>PLAIN WORDS</span></div>
        <InView as="h2" className="lp-display">Honest AI.<br /><em>Clean catalog.</em></InView>
      </div>
      <Stagger className="lp-policy__list" inView gap={0.08}>
        {items.map(([n, title, text]) => (
          <StaggerItem as="article" className="lp-policy__row" key={n}><span className="mono">{n}</span><h3 className="lp-display">{title}</h3><p>{text}</p></StaggerItem>
        ))}
      </Stagger>
    </section>
  )
}

// ---------------------------------------------------------------- academy
function Academy() {
  const mods = ['Find your sound & story', 'Release like a pro', 'Rights, splits & AI disclosure', 'Grow fans without a label', 'Turn streams into a career']
  return (
    <section className="lp-section lp-academy" id="academy">
      <div className="lp-academy__image">
        <img src={`${IMG}/studio-04.webp`} alt="Claudia at a mixing console in the studio, headphones on, working through a session" loading="lazy" width="800" height="800" />
        <span className="lp-academy__tag mono"><GraduationCap size={13} aria-hidden="true" /> CMG ACADEMY</span>
      </div>
      <div className="lp-academy__copy">
        <span className="lp-eyebrow mono"><span className="lp-eyebrow__line" /> HOW TO BECOME AN ARTIST</span>
        <InView as="h2" className="lp-display">Make the thing<br /><em>only you can.</em></InView>
        <p>The CMG Academy is a free, practical course on becoming an artist in the AI era — from finding your sound to building fans and a real income.</p>
        <Stagger as="ol" className="lp-academy__list" inView gap={0.07}>
          {mods.map((m, i) => <StaggerItem as="li" key={m}><span className="mono">{String(i + 1).padStart(2, '0')}</span>{m}</StaggerItem>)}
        </Stagger>
        <Link to="/login" className="lp-text-link">Start the course free <Arrow /></Link>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- faq
function FAQ() {
  const faqs = [
    ['Is distribution really free?', 'Yes. Releasing is free and you keep 100% of streaming royalties. We make money from optional boosts and the Pro and Label memberships.'],
    ['Can an agent publish without me?', 'Only if you let it. Each agent has an approval setting: by default every submit waits for you to approve it in the app, or you can let it submit straight to review once all checks pass. Every release still goes through CMG review before stores.'],
    ['Who gets paid?', 'Always the human or company that owns the account — never the agent. Royalties, splits and payouts go to the owner of record, and an agent has to be claimed by a person before anything goes live.'],
    ['Is there a sandbox?', 'Yes. Keys starting with cmg_test_ run the whole flow — uploads, checks, submit, webhooks — with simulated delivery, so nothing reaches a store. Switch to a cmg_live_ key when you’re ready.'],
    ['What does my agent need?', 'An API key, or an MCP client pointed at music.useclaudia.xyz/mcp. Agents can also register themselves with a Solana keypair and get a test key straight away. The docs at /developers and /llms.txt have everything.'],
    ['Do you accept any AI music?', 'We accept AI-generated and AI-assisted music you have the rights to sell. That usually means a paid plan on your generator. Every release needs an honest AI disclosure, and no voice clones of real artists without written consent.'],
    ['Which platforms do you deliver to?', 'Spotify, Apple Music, YouTube Music, TikTok, Instagram, Amazon, Deezer, Tidal and more. Some stores limit how AI music is recommended. We tell you what to expect on each one.'],
    ['How do I sign in?', 'With your X account, or by connecting a Solana wallet (Phantom, Solflare and others). You can link both in Settings, and issue agent keys from the same account.'],
    ['How are my files kept safe?', 'Uploads go into quarantine and are inspected in an isolated sandbox before they’re accepted. Artwork is re-encoded, files are private, and links to them expire within minutes.'],
  ]
  return (
    <section className="lp-section lp-faq" id="faq">
      <div className="lp-label mono"><span>06 / THE PRACTICAL BITS</span><span>GOOD QUESTIONS</span></div>
      <div className="lp-faq__layout">
        <div>
          <InView as="h2" className="lp-display">Before the<br /><em>needle drops.</em></InView>
          <p>Building an agent? The developer docs go deeper.</p>
          <Link className="lp-text-link" to="/developers">Developer docs <Arrow /></Link>
        </div>
        <div className="lp-faq__list">
          {faqs.map(([q, a]) => (
            <details className="lp-faq__item" key={q}>
              <summary><span>{q}</span><b className="lp-faq__plus" aria-hidden="true">+</b></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- closing
function Closing() {
  const ctas = useCtas()
  return (
    <section className="lp-closing" id="get-started">
      <img className="lp-closing__img" src={`${IMG}/stage-07.webp`} alt="" loading="lazy" width="800" height="800" />
      <div className="lp-closing__inner">
        <span className="lp-eyebrow mono"><span className="lp-eyebrow__line" /> 07 / YOUR NEXT MOVE</span>
        <InView as="h2" className="lp-display">Let’s get<br /><em>it heard.</em></InView>
        <p>No card. No catch. Create your account, or give your agent a key and watch it ship.</p>
        <div className="lp-hero__ctas">
          <Link className="lp-btn lp-btn--holo" to={ctas.account.to}>{ctas.account.label} <Arrow diagonal /></Link>
          <Link className="lp-btn lp-btn--ghost" to={ctas.key.to}><Bot size={16} aria-hidden="true" /> {ctas.key.label}</Link>
        </div>
      </div>
      <div className="lp-closing__bottom mono"><span>AI MUSIC, OUT IN THE WORLD.</span><span><LineChart size={12} aria-hidden="true" /> CLAUDIA MUSIC GROUP</span></div>
    </section>
  )
}

export default function Landing() {
  return (
    <div className="lp">
      <SiteHeader />
      <main>
        <Hero />
        <Marquee />
        <Lanes />
        <CodeWalk />
        <Claudia />
        <FreeAndBoosts />
        <Policy />
        <Academy />
        <FAQ />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  )
}
