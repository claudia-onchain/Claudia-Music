# Pricing research — free distribution + paid boosts (2026-10-13)

> Research snapshot gathered by web research on 2026-10-13. (3P) = third-party source, UNVERIFIED = not confirmed. Re-verify before publishing prices.

## Competitor snapshot

| Distributor | Fee | Commission | Free tier | Add-ons / splits / publishing | AI-music stance |
|---|---|---|---|---|---|
| DistroKid | Musician $24.99/yr · Musician Plus $44.99 · Ultimate from $89.99 (3P; official page showed EUR €23.99/€42.99/€81.99) | 0% DSP; YouTube Content ID 20% (3P) | None | Leave a Legacy $29 single/$49 album; YouTube Money $4.95/yr single, $14.95 album; Store Maximizer $7.95/yr/release; Shazam/Siri $0.99/song/yr (3P). Splits included | Accepts with ownership + disclosure; bans impersonation/spam (3P) |
| TuneCore | Rising $24.99 / Breakout $44.99 / Pro $54.99 per yr; pay-per-release $24.99 single / $44.99 album | 20% on TikTok/Meta/YouTube | "New Artist" 20% (3P, may be retired) | Extra artist $14.99; publishing admin 20% (3P) | Only fully-licensed-model output (3P); Believe/TuneCore block "pirate studio" output incl. Suno since 30 Apr 2026 |
| CD Baby | $9.95–9.99 single, $29 album; Pro $29.95/$69 (3P) | 9% | None | Publishing 15% | Bans AI content (3P) |
| UnitedMasters | Debut+ $19.99/yr, Select $59.99/yr (3P) | Free 10%; paid 0% | Yes (10%) | Brand/sync deals | Accepts; flags high volume (3P) |
| Amuse | $23.99 / $39.99 / $59.99 per yr | 0% (Content ID 15% on base) | Dropped | Splits 15% for non-subscribers; mastering $5.99/track | Case-by-case; AI excluded from Meta, Content ID, Qobuz (3P) |
| Ditto | $19 / $59 / $109 per yr | 0% streaming; 15% publishing/sync | None | Free pre-saves | Not found |
| RouteNote | Free or Premium | Free 15%; Premium 0% | Yes (85/15) | — | Accepts after review; 25–27 working-day moderation (3P) |
| LANDR | ~$24 / $45 per yr (3P) | 0% | None | Mastering ~$9.99/track (3P) | Caps AI 20–60 tracks/mo; excludes Content ID, Meta, TikTok, Deezer (3P) |
| Too Lost | Artist $19.99/yr; Label $35.99/yr | UNVERIFIED | Free collaborators | — | UNVERIFIED |
| Symphonic | Starter ~$19.99–29.99/yr (3P) | Partner tier % | None | — | Accepts with mandatory disclosure (3P) |

**Takeaways:** flat fees cluster at $19–25/yr; 0% DSP commission is standard on paid plans; free options take 10–15%; Content ID for AI music is effectively unavailable at most distributors → gap for an AI-native distributor.

## DSP economics
- Spotify: 1,000 streams / 12 months minimum to earn royalties (since Apr 2024). Per-track fraud charges levied on distributors (press: €10/track when >90% fake — unconfirmed amount).
- Per-stream estimates: Spotify $0.003–0.005, Apple $0.006–0.01, YouTube Music $0.0007–0.002, Tidal $0.012–0.015. → 10k streams ≈ $30–50. AI artists can afford $1–15 boosts, not $50+.
- Deezer: ~44–50% of daily uploads are fully AI; tagged and excluded from recommendations; 85% of AI-track streams flagged fraudulent.

## Recommended model (implemented in the app: `server/lib/pricing.js`)
- **Distribution free, artists keep 100% of DSP royalties.** Requires a flat-fee delivery API (e.g. LabelGrid, est. $1.4k–9k/yr per their comparison pages). Fallback if only rev-share partners are available: 95% free / 100% Pro.
- 15% on YouTube/TikTok/Meta Content ID and sync income.
- Pass Spotify fraud charges through to the offending account; 60-day reserve on new accounts.
- Anti-spam caps: Free 8 tracks/mo · Pro 40/mo · Label 200/mo; min 60 s; duplicate + impersonation checks; mandatory AI disclosure.
- Free on every tier: splits, Shazam/Siri, new-store delivery, custom release date, basic smart link, no takedown when inactive.

### Credits
1 credit = $1. Packs: 10 for $10 · 30 for $27 · 75 for $60. Never expire. Crypto (USDC/SOL on Solana): +10% bonus credits.

### Boost catalog
| Boost | Price | Benchmark |
|---|---|---|
| Fast-track review (<24h) | 5 cr | RouteNote 25–27 working days |
| Clearance Scan (generator licence, voice-clone/similarity, DDEX AI credits) | 2 cr/track | none |
| AI Content ID / YouTube Money | 5 cr/release/yr + 15% | DistroKid $4.95 + 20% |
| Curator pitch (consideration only, never paid placement) | 2 cr/curator | Groover ~€2, SubmitHub ~$0.80–1 |
| Promo Pack (press release, EPK, 10 captions, pitch email) | 5 cr | — |
| Visualizer / Canvas loop | 7 cr | $10–30 (UNVERIFIED) |
| Cover art set (4 options, spec-checked) | 1 cr (2 free/mo) | — |
| AI mastering | 4 cr/track | Amuse $5.99, LANDR ~$9.99 |
| Smart link Pro (pixel, email capture) | 3 cr/release | Feature.fm/Hypeddit $8–20/mo |
| Ad Launcher (Meta/TikTok) | 15% of ad spend, min $25 | — |
| Sync marketplace listing | Free; 20% of deals | Ditto 15% |
| Career Coach deep session (90-day plan) | 3 cr | — |

Spotify Marquee/Showcase cannot be resold — coach only. Hold off on publishing admin (purely AI compositions may lack copyright).

### Memberships
| Plan | Price | Includes |
|---|---|---|
| Free | $0 | Distribution, 100% royalties, ~30 agent messages/mo, 8 tracks/mo |
| Pro | $7.99/mo or $69/yr | 8 credits/mo, 25% off boosts, higher agent limits, 2 masters/mo, priority queue, 40 tracks/mo |
| Label | $24.99/mo or $229/yr | 20 artists, 30 credits/mo, 30% off boosts, team seats, bulk tools, 200 tracks/mo |

## Unit economics (estimates)
- Card: 2.9% + $0.30 (≈9% on $5) → sell credit packs. Stripe USDC 1.5%; direct Solana fees < $0.01.
- AI inference: release assistant ≈ $0.09/release on Sonnet-class; career coach $0.25–0.50/mo Sonnet, ~$0.02/mo Haiku. Free artist ≈ $0.05/mo AI; Pro ≈ $0.50–1.50/mo.
- Delivery ≈ $0.45/release at $9k/yr over 20k releases. Human review $0.25–1/release (UNVERIFIED).
- Break-even sketch: 8% Pro conversion + 10% of free users spending $12/mo on boosts ≈ $1.65 ARPU/mo vs $0.50–1.50 cost.
- **Biggest risk:** being labelled an AI-spam distributor → blocklisting/fraud fees. Caps, disclosure, reserves, and fraud pass-through are load-bearing.

Gaps to verify: minimum payouts; RouteNote Premium price; Ditto AI policy; Too Lost/Level/ONErpm commissions; white-label quotes (FUGA, SonoSuite, LabelGrid).
