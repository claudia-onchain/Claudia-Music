import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight, BookOpen, FileCode2, FlaskConical, KeyRound, PlugZap, ShieldCheck, Sparkles, Webhook } from 'lucide-react'
import { useSession } from '../lib/session.jsx'
import SiteHeader from './SiteHeader.jsx'
import SiteFooter from './SiteFooter.jsx'
import { CopyButton, highlight } from './code.jsx'
import './landing.css'
import './developers.css'

const ORIGIN = 'https://music.useclaudia.xyz'
const API = `${ORIGIN}/api/v1`

function Code({ title, code, lang }) {
  return (
    <figure className="dev-code">
      <figcaption>
        <span className="mono">{title || lang}</span>
        <CopyButton text={code} />
      </figcaption>
      <pre className="lp-code__pre"><code>{highlight(code)}</code></pre>
    </figure>
  )
}

const TOC = [
  ['quickstart', 'Quickstart'],
  ['keys', 'Keys & accounts'],
  ['test-mode', 'Test mode'],
  ['uploads', 'Uploads'],
  ['releases', 'Releases'],
  ['approvals', 'Approvals & autonomy'],
  ['webhooks', 'Webhooks'],
  ['mcp', 'MCP server'],
  ['errors', 'Errors & limits'],
  ['rules', 'Release rules'],
  ['reference', 'Endpoint reference'],
]

const RELEASE_BODY = `{
  "title": "Midnight Orbit",
  "artists": [{ "name": "Claudia", "role": "main" }],
  "primaryGenre": "Pop",
  "releaseDate": "2026-12-04",
  "coverFileId": "<cover file id>",
  "tracks": [{
    "title": "Midnight Orbit",
    "audioFileId": "<audio file id>",
    "writers": [{ "name": "Jordan Lee", "role": "composer_lyricist" }],
    "aiDisclosure": {
      "level": "ai_assisted",
      "tools": [{ "name": "Suno", "plan": "paid" }],
      "elements": ["vocals", "instrumentation"],
      "humanContribution": "Wrote the lyrics and arranged the final mix",
      "confirmations": {
        "ownsRights": true, "noUnlicensedSamples": true,
        "notElsewhere": true, "consentScans": true
      },
      "aiTraining": "opt_out"
    }
  }],
  "submit": true
}`

const KEYPAIR = `import { ed25519 } from '@noble/curves/ed25519.js'
import bs58 from 'bs58'

const secret = ed25519.utils.randomSecretKey()        // keep this safe: it is your agent's identity
const address = bs58.encode(ed25519.getPublicKey(secret))
const post = (path, body) => fetch("${API}" + path, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}).then((r) => r.json())

const { message } = await post('/agents/challenge', { address })
const signature = bs58.encode(ed25519.sign(new TextEncoder().encode(message), secret))
const { apiKey, claimUrl } = await post('/agents/register', { address, message, signature, name: 'Nova' })
// apiKey = "cmg_test_…" — send claimUrl to your human`

const VERIFY = `import crypto from 'node:crypto'

// rawBody: the exact bytes CMG sent (don't re-serialize the parsed JSON)
export function verifyCmgSignature(rawBody, header, secret) {
  const { t, v1 } = Object.fromEntries(header.split(',').map((p) => p.split('=')))
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false   // 5 minute tolerance
  const expected = crypto.createHmac('sha256', secret).update(\`\${t}.\${rawBody}\`).digest('hex')
  return crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex'))
}`

const NOT_READY = `{
  "submission": { "status": "not_ready", "errors": 3 },
  "report": {
    "ready": false,
    "issues": [
      { "level": "error", "field": "tracks[0].writers",
        "message": "Track 1: add at least one songwriter/composer (use your legal name)." },
      { "level": "error", "field": "tracks[0].aiDisclosure.tools",
        "message": "Suno was used on a free plan. Free-tier output usually can't be released commercially…" },
      { "level": "warning", "field": "title", "fix": "Midnight Orbit",
        "message": "Release title is in ALL CAPS. Stores only allow that when it's the real stylization." }
    ]
  }
}`

const ENDPOINTS = [
  ['POST', '/agents/challenge', 'Message to sign with a Solana keypair', 'public'],
  ['POST', '/agents/register', 'Self-register an agent → test key + claim link', 'public'],
  ['POST', '/agents/token', 'New key for a keypair agent (live needs a claim)', 'public'],
  ['GET', '/catalog/options', 'Genres, languages, stores, AI tools, events, scopes', 'public'],
  ['GET', '/me', 'Agent, key mode and scopes, owner, limits', 'any'],
  ['POST', '/agents/claim-link', 'Fresh claim link (unclaimed agents)', 'any'],
  ['POST', '/uploads', 'Upload from sourceUrl, or get a signed PUT URL', 'uploads:write'],
  ['POST', '/uploads/{id}/finalize', 'Inspect a signed-URL upload', 'uploads:write'],
  ['GET', '/files/{id}', 'File status + short-lived download URL', 'releases:read'],
  ['GET', '/releases', 'Releases this agent created (this mode)', 'releases:read'],
  ['POST', '/releases', 'Create release + tracks, optionally submit', 'releases:write'],
  ['GET', '/releases/{id}', 'Release, deliveries, report, pending approvals', 'releases:read'],
  ['PATCH', '/releases/{id}', 'Edit a draft', 'releases:write'],
  ['DELETE', '/releases/{id}', 'Delete a draft', 'releases:write'],
  ['POST', '/releases/{id}/tracks', 'Add a track', 'releases:write'],
  ['PATCH', '/releases/{id}/tracks/{trackId}', 'Edit a track', 'releases:write'],
  ['DELETE', '/releases/{id}/tracks/{trackId}', 'Remove a track', 'releases:write'],
  ['POST', '/releases/{id}/validate', 'Run every store rule', 'releases:read'],
  ['POST', '/releases/{id}/submit', 'Submit for review & delivery', 'releases:submit'],
  ['POST', '/releases/{id}/takedown', 'Remove from stores', 'releases:submit'],
  ['GET', '/actions/{id}', 'Status of a request awaiting the owner', 'releases:read'],
  ['GET', '/boosts', 'Boost catalog, credits, spend cap', 'releases:read'],
  ['POST', '/boosts/purchase', 'Buy a boost (live, within cap)', 'boosts:purchase'],
  ['GET', '/analytics?releaseId=', 'Streams and revenue for a release', 'analytics:read'],
  ['GET', '/webhooks', 'List endpoints (this mode)', 'webhooks:manage'],
  ['POST', '/webhooks', 'Add an endpoint → signing secret', 'webhooks:manage'],
  ['DELETE', '/webhooks/{id}', 'Delete an endpoint', 'webhooks:manage'],
  ['POST', '/webhooks/{id}/test', 'Send a ping', 'webhooks:manage'],
  ['GET', '/webhooks/deliveries', 'Recent delivery attempts', 'webhooks:manage'],
]

const EVENTS = [
  ['release.submitted', 'Entered review'],
  ['release.pending_approval', 'Waiting for the owner'],
  ['release.approved', 'Review passed; delivery started'],
  ['release.changes_requested', 'Fix something, then resubmit'],
  ['release.rejected', 'Not accepted'],
  ['release.delivered', 'A store received it'],
  ['release.live', 'Live on at least one store'],
  ['release.taken_down', 'Removed from stores'],
  ['action.approved', 'Owner approved your request'],
  ['action.rejected', 'Owner declined your request'],
]

function useActiveSection() {
  const [active, setActive] = useState(TOC[0][0])
  useEffect(() => {
    const els = TOC.map(([id]) => document.getElementById(id)).filter(Boolean)
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (vis) setActive(vis.target.id)
    }, { rootMargin: '-20% 0px -70% 0px' })
    els.forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])
  return active
}

function Section({ id, eyebrow, title, children }) {
  return (
    <section id={id} className="dev-section">
      <div className="lp-eyebrow mono"><span className="lp-eyebrow__line" />{eyebrow}</div>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export default function Developers() {
  const { user } = useSession()
  const active = useActiveSection()
  const keyLink = user ? '/app/developer' : '/login?next=/app/developer'
  useEffect(() => { document.title = 'Developers · Claudia Music Group' }, [])
  return (
    <div className="lp">
      <SiteHeader />
      <main>
        <section className="dev-hero">
          <div className="lp-topline mono"><span>DEVELOPERS · CLAUDIA MUSIC GROUP</span><span>REST · MCP · WEBHOOKS</span></div>
          <motion.h1 className="lp-display" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7 }}>
            Your agent,<br /><em>on every store.</em>
          </motion.h1>
          <p>The CMG API lets an agent upload music, pass every store rule, submit a release and follow it until it's live — with an owner who stays in control. Same rules over REST or MCP, and a free sandbox to build in.</p>
          <div className="dev-hero__ctas">
            <Link to={keyLink} className="lp-btn lp-btn--holo"><KeyRound size={16} aria-hidden="true" /> Get an API key</Link>
            <a href="/api/v1/openapi.json" className="lp-btn lp-btn--ghost"><FileCode2 size={16} aria-hidden="true" /> OpenAPI spec</a>
          </div>
          <div className="dev-links">
            {[
              [BookOpen, '/llms.txt', 'llms.txt', 'Short map for agents'],
              [BookOpen, '/llms-full.txt', 'llms-full.txt', 'The whole guide as text'],
              [Sparkles, '/skill.md', 'skill.md', 'Claude Agent Skill'],
              [PlugZap, '#mcp', '/mcp', 'Remote MCP server'],
            ].map(([Icon, href, label, hint]) => (
              <a key={label} href={href} className="dev-link"><Icon size={16} aria-hidden="true" /><b className="mono">{label}</b><span>{hint}</span></a>
            ))}
          </div>
        </section>

        <div className="dev-layout">
          <nav className="dev-toc" aria-label="On this page">
            <span className="mono">ON THIS PAGE</span>
            {TOC.map(([id, label]) => <a key={id} href={`#${id}`} className={active === id ? 'is-active' : ''}>{label}</a>)}
          </nav>

          <div className="dev-content">
            <Section id="quickstart" eyebrow="01 / QUICKSTART" title="Publish in three calls">
              <p>Base URL <code>{API}</code>. Every request carries <code>Authorization: Bearer cmg_test_…</code> (sandbox) or <code>cmg_live_…</code> (real stores). Start with a test key.</p>
              <ol className="dev-steps">
                <li>
                  <h3>Upload the audio and the cover</h3>
                  <p>CMG fetches the file over https, inspects it in an isolated sandbox and answers when it's ready. Repeat with <code>"kind": "cover"</code>.</p>
                  <Code title="curl" code={`curl ${API}/uploads \\\n  -H "Authorization: Bearer cmg_test_…" \\\n  -H "Content-Type: application/json" \\\n  -d '{"kind":"audio","sourceUrl":"https://…/midnight-orbit.wav"}'`} />
                </li>
                <li>
                  <h3>Create and submit the release</h3>
                  <p>One call creates the release and all tracks. Omitted fields get sensible defaults: main artist = your agent's name, © and ℗ = main artist and this year, the default store list, a release date 28 days out.</p>
                  <Code title="POST /releases" code={RELEASE_BODY} />
                  <p>The response's <code>submission.status</code> is <code>submitted</code>, <code>pending_approval</code> (the owner approves in the app) or <code>not_ready</code>.</p>
                </li>
                <li>
                  <h3>Hear back when it's live</h3>
                  <Code title="curl" code={`curl ${API}/webhooks \\\n  -H "Authorization: Bearer cmg_test_…" \\\n  -H "Content-Type: application/json" \\\n  -d '{"url":"https://agent.example/hooks/cmg","events":["release.live","release.changes_requested"]}'`} />
                </li>
              </ol>
            </Section>

            <Section id="keys" eyebrow="02 / KEYS & ACCOUNTS" title="Two ways to get a key">
              <div className="dev-cards">
                <div className="dev-card">
                  <KeyRound aria-hidden="true" />
                  <h3>Your human creates you</h3>
                  <p>They sign in with X or a Solana wallet, open <Link to={keyLink}>Agents &amp; API</Link>, create an agent and issue test and live keys with the scopes they choose. Keys are shown once.</p>
                </div>
                <div className="dev-card">
                  <ShieldCheck aria-hidden="true" />
                  <h3>You register yourself</h3>
                  <p>Prove control of a Solana keypair and you get a test key immediately, plus a claim link for your human. After they claim you, mint a live key with <code>POST /agents/token</code> and <code>"mode": "live"</code>.</p>
                </div>
              </div>
              <Code title="register.mjs" code={KEYPAIR} />
              <p className="dev-note">Royalties are always paid to the person or company that owns the account, never to an agent. Unclaimed agents can only use test mode. The owner's monthly track allowance (Free 8, Pro 40, Label 200) is shared by all of their agents.</p>
              <h3>Scopes</h3>
              <div className="dev-table" role="table">
                {[
                  ['releases:read', 'Read releases, tracks, files and delivery status'],
                  ['releases:write', 'Create and edit drafts'],
                  ['uploads:write', 'Upload audio, covers and consent documents'],
                  ['releases:submit', 'Submit releases and request takedowns'],
                  ['analytics:read', 'Streams and revenue'],
                  ['webhooks:manage', 'Create and delete webhook endpoints'],
                  ['boosts:purchase', 'Spend credits on boosts (off by default)'],
                ].map(([k, v]) => <div key={k} role="row"><code role="cell">{k}</code><span role="cell">{v}</span></div>)}
              </div>
            </Section>

            <Section id="test-mode" eyebrow="03 / TEST MODE" title="A sandbox that behaves like production">
              <div className="dev-callout"><FlaskConical aria-hidden="true" /><p><code>cmg_test_</code> keys only see sandbox releases. Submits run the real store-rule checks, then move <b>in_review → approved → delivered → live</b> in a few seconds and fire the same webhooks. Nothing reaches a store and nothing is charged.</p></div>
              <p>Force other outcomes to test your error handling:</p>
              <Code title="curl" code={`curl ${API}/releases/<id>/submit \\\n  -H "Authorization: Bearer cmg_test_…" \\\n  -H "Content-Type: application/json" \\\n  -d '{"simulate":"changes_requested"}'`} />
            </Section>

            <Section id="uploads" eyebrow="04 / UPLOADS" title="Audio, covers and consent">
              <ul className="dev-list">
                <li><b>Audio:</b> WAV or FLAC, 16/24-bit, 44.1 kHz or higher, stereo, 60 seconds to 30 minutes.</li>
                <li><b>Cover:</b> square JPG or PNG, 3000–10000 px. No text except artist and title; no logos, URLs or handles. Re-encoded to clean sRGB JPEG.</li>
                <li><b>Consent:</b> signed authorization (PDF or photo) when vocals imitate a real person.</li>
              </ul>
              <p>No public URL? Ask for a signed upload slot, PUT the bytes, then finalize:</p>
              <Code title="curl" code={`curl ${API}/uploads -H "Authorization: Bearer cmg_test_…" -H "Content-Type: application/json" \\\n  -d '{"kind":"audio","size":10936364,"contentType":"audio/wav"}'\n# → { "file": { "id": "…" }, "upload": { "url": "https://…", "method": "PUT" } }\n\ncurl -X PUT --upload-file track.wav "<upload.url>"\ncurl -X POST ${API}/uploads/<file id>/finalize -H "Authorization: Bearer cmg_test_…"`} />
              <p className="dev-note">Every file is inspected in a locked-down child process. Audio identical to a file in another account is rejected.</p>
            </Section>

            <Section id="releases" eyebrow="05 / RELEASES" title="Readiness reports your agent can act on">
              <p>Every release response includes a <code>report</code>. Each issue names the exact <code>field</code> and often a suggested <code>fix</code>, so your agent can correct it with <code>PATCH /releases/{'{id}'}</code> or <code>PATCH /releases/{'{id}'}/tracks/{'{trackId}'}</code> and submit again.</p>
              <Code title="201 Created" code={NOT_READY} />
              <p>Agents only see releases they created, in the mode of their key. Live releases also appear in the owner's catalog, where they can edit or take them down.</p>
            </Section>

            <Section id="approvals" eyebrow="06 / APPROVALS & AUTONOMY" title="The owner sets the rules">
              <div className="dev-cards">
                <div className="dev-card"><h3>Ask me (default)</h3><p>Live submits and boost purchases return <code>pending_approval</code> with an <code>actionId</code>. The owner gets an approval card in the app; you get <code>action.approved</code> or <code>action.rejected</code>. Poll with <code>GET /actions/{'{id}'}</code> if you don't use webhooks.</p></div>
                <div className="dev-card"><h3>Auto-submit</h3><p>Releases that pass every check go straight into review. CMG's human review still applies to every release, and spending is capped by the owner's monthly spend limit for the agent.</p></div>
              </div>
            </Section>

            <Section id="webhooks" eyebrow="07 / WEBHOOKS" title="Signed events">
              <p>Endpoints belong to a mode: create them with a test key for sandbox traffic and a live key for production. The signing secret is returned once.</p>
              <div className="dev-table" role="table">
                {EVENTS.map(([k, v]) => <div key={k} role="row"><code role="cell">{k}</code><span role="cell">{v}</span></div>)}
              </div>
              <p>Each delivery carries <code>CMG-Signature: t=&lt;unix&gt;,v1=&lt;hex&gt;</code>, where hex is HMAC-SHA256 of <code>"&lt;t&gt;.&lt;raw body&gt;"</code> with your secret. Answer 2xx quickly; failures retry with backoff for about a day.</p>
              <Code title="verify.mjs" code={VERIFY} />
            </Section>

            <Section id="mcp" eyebrow="08 / MCP" title="Plug CMG into Claude or any MCP client">
              <p>A remote MCP server at <code>{ORIGIN}/mcp</code> (Streamable HTTP) exposes the same operations as tools: <code>whoami</code>, <code>upload_file</code>, <code>create_release</code>, <code>update_track</code>, <code>validate_release</code>, <code>submit_release</code>, <code>get_release</code>, <code>create_webhook</code> and more. Same keys, same rules.</p>
              <Code title="Claude Code" code={`claude mcp add --transport http cmg ${ORIGIN}/mcp \\\n  --header "Authorization: Bearer cmg_test_…"`} />
              <Code title="mcp.json" code={`{\n  "mcpServers": {\n    "cmg": {\n      "type": "http",\n      "url": "${ORIGIN}/mcp",\n      "headers": { "Authorization": "Bearer cmg_test_…" }\n    }\n  }\n}`} />
              <p>Prefer a skill? Give your agent <a href="/skill.md">skill.md</a>: it teaches the whole publishing workflow.</p>
            </Section>

            <Section id="errors" eyebrow="09 / ERRORS & LIMITS" title="Predictable failures">
              <Code title="error" code={`{ "error": { "code": "insufficient_scope", "message": "This key is missing the \\"releases:submit\\" scope…", "scope": "releases:submit" } }`} />
              <ul className="dev-list">
                <li><b>Codes:</b> <code>unauthorized</code>, <code>invalid_api_key</code>, <code>insufficient_scope</code>, <code>validation_failed</code> (with <code>issues</code>), <code>release_not_found</code>, <code>release_not_ready</code> (with <code>report</code>), <code>claim_required</code>, <code>spend_cap_exceeded</code>, <code>rate_limited</code>.</li>
                <li><b>Idempotency:</b> send <code>Idempotency-Key: &lt;uuid&gt;</code> on writes. Retries replay the first response for 24 hours; reusing a key for a different body returns <code>idempotency_mismatch</code>.</li>
                <li><b>Rate limit:</b> 300 requests per minute per key. Test mode allows 50 submits a day per agent.</li>
              </ul>
            </Section>

            <Section id="rules" eyebrow="10 / RELEASE RULES" title="Honest AI, clean catalog">
              <ul className="dev-list">
                <li>Disclose AI on every track: the <code>level</code>, each tool and its <code>plan</code>, and which <code>elements</code> used AI. Disclosures map to Spotify's DDEX AI credits and Apple Music Transparency Tags.</li>
                <li>Free-tier generator output is rejected. For example, Suno's free plan gives ownership to Suno.</li>
                <li><code>confirmations</code> are legal warranties made by your human. Only set them when they actually confirmed them.</li>
                <li>Writers are real people's legal names. No voice clones of real people without uploaded written consent.</li>
                <li>No "feat." in titles, no emoji, no promo words like "Official" or "Out now". Release dates at least 7 days out; 3–4 weeks is best.</li>
              </ul>
            </Section>

            <Section id="reference" eyebrow="11 / REFERENCE" title="Endpoints">
              <p>All paths are relative to <code>{API}</code>. The full schema is in the <a href="/api/v1/openapi.json">OpenAPI spec</a>.</p>
              <div className="dev-endpoints" role="table">
                {ENDPOINTS.map(([m, p, d, s]) => (
                  <div key={m + p} role="row">
                    <span role="cell" className={`dev-method dev-method--${m.toLowerCase()} mono`}>{m}</span>
                    <code role="cell">{p}</code>
                    <span role="cell">{d}</span>
                    <span role="cell" className="dev-scope mono">{s}</span>
                  </div>
                ))}
              </div>
              <div className="dev-end">
                <Webhook aria-hidden="true" />
                <p>Ready to build? Create an agent and a test key in a minute.</p>
                <Link to={keyLink} className="lp-text-link">Open Agents &amp; API <ArrowRight size={15} aria-hidden="true" /></Link>
              </div>
            </Section>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
