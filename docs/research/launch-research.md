# Launch requirements research (2026-10-13)

> Web research snapshot. [V] verified on a primary/official page · [S] secondary/vendor source · [U] unverified. Verify before relying on it.

## 1. Delivering to DSPs
New companies can't get direct DSP contracts → plug into a B2B/white-label distributor API. **Partner fit is the #1 launch risk because many partners now reject/restrict AI music.**

| Partner | API / white-label | Terms | AI stance |
|---|---|---|---|
| LabelGrid | Public REST API, sandbox, webhooks, DDEX import | Flat annual pricing | Accepts AI-assisted and AI-generated with per-track disclosure; maps to Apple Transparency Tags + Spotify DDEX AI fields [S] https://labelgrid.com/features/ |
| Revelator | API; Pro white-label from $249/mo [S] | Sales-led | **Excludes wholly or partially AI-generated material** [V] https://revelator.com/content-policy — not a fit |
| SonoSuite | White-label SaaS | Reported 500-account minimum [S/U] | Unknown |
| FUGA | Enterprise REST/XML API under contract | Setup + rev share [S] | Unknown |
| Believe / TuneCore | Enterprise | — | Since 30 Apr 2026 blocks tracks from unlicensed generators incl. Suno; licensing deals with ElevenLabs and Udio [V] |
| Symphonic | Partner API unconfirmed | Starter $29.99/yr | Conditional: licensed model + disclosure + fingerprint/provenance [S] |
| CD Baby | No API | — | Bans AI [S] |
| DistroKid | No public API | — | Accepts with disclosure [S] |

**Action:** RFP LabelGrid, Symphonic, SonoSuite, FUGA. Ask for written AI acceptance terms, Suno/Udio position, API docs, minimums, rev share, payout/tax-reporting flow.

**DDEX ERN 4.x:** NewReleaseMessage = MessageHeader + ResourceList (SoundRecordings/Images with ISRC, hashes, tech details) + ReleaseList (UPC/ICPN, tracks, display artists/roles) + DealList (territories, commercial models, start dates). ERN 4.3 current; DDEX AI working group added fields for AI involvement and AI-training permission. The partner generates the ERN; CMG mirrors the model internally.

## 2. Identifiers
- **ISRC:** `CC-XXX-YY-NNNNN`, 12 chars, no check digit. US prefix one-time $95 via usisrc.org [V]. Use partner ISRCs at launch; own prefix later.
- **UPC/EAN:** UPC-A 12 digits / EAN-13. GS1 US: single GTIN $30; 10-code prefix $250 + $50/yr; 1,000-code $2,500 + $500/yr [S]. Partners usually supply UPCs free.
- **GS1 check digit:** from the rightmost data digit, weights 3,1,3,1…; check = (10 − sum mod 10) mod 10.

## 3. Specs
- **Audio** (Spotify spec [V]): FLAC preferred or WAV; 16/24-bit; ≥44.1 kHz; 2 channels; full tracks. Accept stereo WAV/FLAC 44.1–96 kHz; reject MP3/upsampled.
- **Artwork:** Spotify min 640 px, max 10,000 px, square sRGB [V]; Apple/most distributors require 3000×3000 [S]. No text except artist/title; no URLs, logos, price, handles.
- **Metadata (Apple style guide):** "Various Artists" at album level for 5+ primary artists (re-verify; some distributors use 4+); no "feat." in the artist field (role-tagged contributors instead); title case, no emojis, no extra info ("Official", "Explicit", genre); accurate explicit flags; preview/clip start time per track.

## 4. AI-music policies 2025–2026
- **Spotify (Sep 2025):** impersonation only with authorization; spam filter (mass uploads, duplicates, SEO tricks, short tracks); 75M+ spam tracks removed; DDEX AI disclosures shown in credits; artificial streaming → removal/withheld royalties.
- **Deezer:** AI tagging since Jun 2025; **fully AI tracks excluded from algorithmic + editorial recommendations** [V]; ~85% of AI-track streams flagged fraudulent.
- **Apple Music:** Transparency Tags since Mar 2026 (Artwork, Track, Composition, Music Video), self-reported, moving to required [S].
- **YouTube:** realistic synthetic content disclosure; auto-labels since May 2026 [S]. **TikTok:** AI labels; bans unlabeled deepfakes of real people [S].
- **EU AI Act Art. 50** transparency obligations apply since 2 Aug 2026 [S].
- **Suno:** free-tier output owned by Suno, non-commercial; Pro/Premier → user owns and may monetize [V]. Warner settlement Nov 2025; licensed models 2026. **Udio:** UMG/Warner settlements, walled garden; downloads reportedly disabled [S].

**Per-track disclosures CMG collects:** tools + model versions and which elements were AI (vocals, instrumentation, composition, lyrics, post-production, artwork); plan tier at generation + proof (song link/ID, invoice); human contribution; no voice clone/likeness without written authorization; no third-party samples; rights control + not distributed elsewhere; consent to fingerprint/AI-detection scans; AI-training opt-in/out; acknowledgement that DSPs may limit reach or remove AI content.

## 5. Legal & compliance
- ToS + Artist Distribution Agreement (non-exclusive license, warranties/indemnity incl. AI warranties, takedown rights, fraud clawback), Acceptable Use + AI policy.
- Privacy: GDPR/UK GDPR + CCPA/CPRA, DPAs (Clerk, storage, payouts, partner), EU cookie consent. Wallet addresses likely personal data.
- DMCA designated agent with US Copyright Office ($6 [S]), renew every 3 years [V]; notice/counter-notice/repeat-infringer policy.
- Content checks: fingerprinting (Audible Magic / ACRCloud / Pex), AI-model attribution, duplicate/spam heuristics, human review queue.
- Royalties: ingest partner statements → ledger → split per user; payouts via Stripe Connect Express / Tipalti / PayPal Payouts (they collect W-9/W-8BEN + KYC). Royalties typically 1099-MISC Box 2 ($10 threshold [U]); non-US 30% withholding unless treaty, 1042-S [U].
- **Crypto:** holding/sending USDC yourself can make CMG a money transmitter (FinCEN + state licenses) [U]. Use a licensed provider (Stripe stablecoin payouts preview [V]; Circle/Coinbase/Bridge/Sphere [U]); OFAC-screen wallets. Accepting USDC for fees is lower risk than paying out.
- Age: 13+ account (COPPA); 18+ to sign distribution agreement and receive payouts (or guardian co-sign).

## 6. App stores (Capacitor wrappers)
- Apple 5.1.1(v): in-app account deletion required [V].
- Apple 4.8: X login as primary → must also offer an equivalent privacy-preserving login (Sign in with Apple) [V]. **Add Sign in with Apple via Clerk before iOS submission.**
- Apple 3.1.5: wallet features require organization enrollment [V]. 3.1.1: digital goods/subscriptions in-app → IAP; US storefront may link out [V]; fee status post-Ninth Circuit [U]. Safest: sell on web/PWA.
- Google Play: blockchain-based content declaration; Play Billing for digital goods (US alternatives [U]); account-deletion URL.

## 7. Security & ops
Quarantine uploads; magic-byte checks; sandboxed parsing (no network, CPU/time limits); malware scan (ClamAV/GuardDuty); strip EXIF; promote only after passing; SHA-256 per file. Clerk hardening + MFA for admins; SIWS nonce + expiry; RBAC + audit log. Rate limits per IP/user/wallet; release quotas; bot protection; payout fraud scoring + hold period. Encrypted, versioned immutable backups with restore drills. Monitoring/alerting, PII-redacted logs, incident response plan (GDPR 72 h), status page. OWASP ASVS L2, dependency scanning, **external pen test before launch**.

## Prioritized checklist
**Must-have before launch**
1. Signed distribution partner that accepts AI music in writing (+ Suno/Udio position, API sandbox). Avoid Revelator/CD Baby; don't plan Suno content via Believe.
2. Per-track AI disclosure + rights warranty flow mapped to DDEX AI fields + Apple tags; block free-tier Suno output and unauthorized voice clones.
3. Audio/artwork validators to Spotify/Apple spec; metadata linting; GS1 check digit.
4. Fingerprint, duplicate, spam scanning + human review queue.
5. ToS, Artist Distribution Agreement, Privacy Policy, AI/AUP, age gating.
6. DMCA agent + takedown/repeat-infringer process.
7. Royalty ledger + KYC'd fiat payout provider collecting tax forms.
8. Secure upload pipeline, rate limits, backups, monitoring, IR plan, external pen test.

**Should-have (first 3–6 months):** own ISRC prefix; USDC payouts via licensed provider + OFAC screening; Capacitor apps (account deletion, Sign in with Apple, org dev account, US link-out); AI-model attribution + impersonation monitoring; DSAR tooling; status page.

**Later:** direct DSP/DDEX relationships; bug bounty, SOC 2; publishing/neighbouring rights; multi-partner routing by DSP AI rules; C2PA/watermark passthrough.
