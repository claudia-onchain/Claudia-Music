// Pricing model: distribution is free (artists keep 100% of DSP royalties).
// Revenue comes from credits (1 credit = $1), boosts, and optional memberships.
// Rationale and competitor benchmarks: docs/research/pricing-research.md

export const PLANS = {
  free: {
    id: 'free', name: 'Free', priceMonthly: 0, priceYearly: 0,
    monthlyCredits: 0, boostDiscount: 0, tracksPerMonth: 8, agentMessagesPerMonth: 40,
    royaltyShare: 100,
    perks: ['Unlimited releases to 25+ platforms', 'Keep 100% of streaming royalties', 'Splits, smart link, Shazam & Siri', '40 agent messages / month', 'Up to 8 new tracks / month'],
  },
  pro: {
    id: 'pro', name: 'Pro', priceMonthly: 7.99, priceYearly: 69,
    monthlyCredits: 8, boostDiscount: 0.25, tracksPerMonth: 40, agentMessagesPerMonth: 400,
    royaltyShare: 100,
    perks: ['Everything in Free', '8 credits every month', '25% off every boost', '400 agent messages / month', 'Priority review queue', 'Up to 40 new tracks / month'],
  },
  label: {
    id: 'label', name: 'Label', priceMonthly: 24.99, priceYearly: 229,
    monthlyCredits: 30, boostDiscount: 0.30, tracksPerMonth: 200, agentMessagesPerMonth: 2000,
    royaltyShare: 100,
    perks: ['Everything in Pro', 'Up to 20 artist profiles', '30 credits every month', '30% off every boost', '2,000 agent messages / month', 'Up to 200 new tracks / month'],
  },
}

// Packs priced in USD; crypto purchases get +10% bonus credits.
export const CREDIT_PACKS = [
  { id: 'pack10', credits: 10, usd: 10 },
  { id: 'pack30', credits: 30, usd: 27, tag: 'Save 10%' },
  { id: 'pack75', credits: 75, usd: 60, tag: 'Best value' },
]
export const CRYPTO_BONUS = 0.10

export const MEMBERSHIP_PRODUCTS = {
  'pro-month': { plan: 'pro', usd: 7.99, days: 31, label: 'Pro · monthly' },
  'pro-year': { plan: 'pro', usd: 69, days: 366, label: 'Pro · yearly' },
  'label-month': { plan: 'label', usd: 24.99, days: 31, label: 'Label · monthly' },
  'label-year': { plan: 'label', usd: 229, days: 366, label: 'Label · yearly' },
}

// fulfillment: 'agent' = produced automatically by an AI agent,
// 'flag' = toggles something on the release, 'team' = queued for the CMG team / partner.
export const BOOSTS = [
  { id: 'fast-track', name: 'Fast-track review', credits: 5, scope: 'release', fulfillment: 'flag', icon: 'zap',
    blurb: 'Jump the review queue. Decision in under 24 hours instead of 3–5 days.' },
  { id: 'clearance-scan', name: 'Clearance Scan', credits: 2, scope: 'release', fulfillment: 'agent', icon: 'shield-check',
    blurb: 'Deep pre-check of your AI disclosure, generator licence, title/artwork rules and impersonation risk before you submit.' },
  { id: 'promo-pack', name: 'Promo Pack', credits: 5, scope: 'release', fulfillment: 'agent', icon: 'megaphone',
    blurb: 'Press release, short bio, 10 social captions, a curator pitch email and a release-week posting plan.' },
  { id: 'cover-concepts', name: 'Cover art concepts', credits: 1, scope: 'release', fulfillment: 'agent', icon: 'image',
    blurb: 'Four art-direction briefs and prompts that already follow store artwork rules.' },
  { id: 'career-plan', name: 'Career Coach deep session', credits: 3, scope: 'account', fulfillment: 'agent', icon: 'compass',
    blurb: 'A 90-day plan built from your catalog, goals and analytics, added to your task list.' },
  { id: 'curator-pitch', name: 'Curator pitch (×5)', credits: 10, scope: 'release', fulfillment: 'team', icon: 'send',
    blurb: 'Your track is pitched to 5 independent curators who accept AI music. You pay for consideration, never placement.' },
  { id: 'mastering', name: 'AI mastering', credits: 4, scope: 'release', fulfillment: 'team', icon: 'sliders',
    blurb: 'Streaming-ready master at −14 LUFS integrated with true-peak safety, delivered as a new WAV.' },
  { id: 'smartlink-pro', name: 'Smart link Pro', credits: 3, scope: 'release', fulfillment: 'flag', icon: 'link',
    blurb: 'Pre-save, email capture and pixel tracking on your release link.' },
  { id: 'content-id', name: 'YouTube Content ID', credits: 5, scope: 'release', fulfillment: 'team', icon: 'youtube',
    blurb: 'Collect from uploads that use your track (yearly; 15% of Content ID income). Requires meaningful human contribution.' },
  { id: 'visualizer', name: 'Visualizer loop', credits: 7, scope: 'release', fulfillment: 'team', icon: 'film',
    blurb: 'An 8-second vertical loop for Spotify Canvas, Reels and TikTok.' },
]

export function boostPrice(boost, planId) {
  const discount = PLANS[planId]?.boostDiscount ?? 0
  return Math.max(1, Math.round(boost.credits * (1 - discount)))
}

export function publicPricing() {
  return { plans: Object.values(PLANS), packs: CREDIT_PACKS, cryptoBonus: CRYPTO_BONUS, boosts: BOOSTS, memberships: MEMBERSHIP_PRODUCTS }
}
