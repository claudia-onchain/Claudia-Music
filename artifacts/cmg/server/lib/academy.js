// CMG Academy — "How to become an artist: the AI-music edition".
// Practical lessons for people releasing AI-made or AI-assisted music.
// Facts that change often (store policies, payouts, generator terms) are marked "as of 2026";
// review this file whenever docs/research is refreshed.

const MODULES = [
  {
    id: 'foundations',
    title: 'Foundations',
    summary: 'What it means to be an artist in 2026, and how to build an identity people remember.',
    icon: 'sparkles',
    lessons: [
      {
        id: 'what-is-an-artist-2026',
        title: 'What an artist is in 2026',
        minutes: 5,
        summary: 'Being an artist today is less about who plays the instruments and more about taste, consistency and a point of view.',
        body: `## The job has changed, the core hasn't

In 2026 anyone can generate a finished-sounding track in a minute. That is exactly why "making a song" is no longer the hard part. The hard part — and the part listeners actually follow — is **taste, identity and consistency**. An artist is someone whose choices you can recognize: the sounds they keep, the stories they tell, the visuals they pair with them, and the way they show up release after release.

AI tools are instruments. A synth didn't make someone a musician on its own, and a generator doesn't either. What makes you an artist is the direction you give those tools and what you do with the results.

## What listeners and stores reward

- **A recognizable sound.** Listeners save and return to artists whose next song feels related to the last one.
- **A body of work.** Ten connected releases beat a hundred unrelated uploads. Stores' spam filters actively punish the second pattern (as of 2026, Spotify removed tens of millions of spammy tracks and filters mass uploads).
- **Honesty.** Disclosing how you used AI is now part of the delivery process. Artists who are upfront build trust; artists caught hiding it lose it.
- **A human behind it.** Even fully AI-produced projects do better when there's a person with a story, an opinion and a reason to follow them.

## Your role, broken down

Think of yourself as four jobs in one:

1. **Creative director** — you decide the sound, mood, themes and visual world.
2. **Producer / editor** — you pick the best generations, rewrite lyrics, cut, arrange and polish.
3. **Label manager** — you plan releases, get metadata right and handle rights.
4. **Community builder** — you show up for listeners between releases.

CMG's agents can help with parts of jobs 3 and 4: the **Release Agent** checks your metadata and disclosures, the **Campaign Agent** plans your launch, and the **Career Coach** helps you set goals. Jobs 1 and 2 are yours — that's the art.

## A realistic definition of success

Most artists grow slowly. A good first-year goal isn't "go viral", it's: release consistently, find your first few hundred real listeners, learn what resonates, and get better every release. Treat every release as a lesson, not a lottery ticket.

## Try this now

Write one sentence that describes what your music is *for*. Not the genre — the feeling or moment. ("Late-night drives after a bad day." "Music for building things.") Keep it somewhere you'll see it every time you start a new track.`,
        checklist: [
          'Write a one-sentence purpose statement for your music',
          'List the four roles you play and which one is weakest',
          'Decide what "success" means for your first 12 months',
          'Commit to honest AI disclosure on every release',
        ],
        quiz: [
          { q: 'What do stores and listeners reward most in 2026?', options: ['Uploading as many tracks as possible', 'A recognizable sound and a consistent body of work', 'Hiding how a track was made', 'Very short tracks'], answer: 1 },
          { q: 'Which part of being an artist is best left to you rather than an agent?', options: ['Checking metadata', 'Planning release tasks', 'Creative direction and editing', 'Tracking deadlines'], answer: 2 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: [],
      },
      {
        id: 'defining-your-sound',
        title: 'Defining your sound and identity',
        minutes: 6,
        summary: 'Turn a vague vibe into a sound palette, a visual world and a short artist story.',
        body: `## Why a defined sound matters

When every release sounds different, listeners can't tell what they're signing up for, algorithms can't place you, and curators don't know which playlists you fit. A defined sound doesn't mean every song is the same — it means there's a thread.

## Build a sound palette

Write down, in plain words:

- **Three reference artists** you'd love to sit next to on a playlist (not to copy — to locate yourself).
- **Tempo range and energy** (e.g. 85–95 BPM, laid-back).
- **Signature textures** — the 3–5 sounds that keep coming back (warm Rhodes, tape hiss, 808 slides, choir pads).
- **Vocal approach** — your own voice, a consistent AI vocal style, or instrumental. If you use AI vocals, keep the same character across songs so listeners recognize it. Never use a voice that imitates a real person without their written permission.
- **Words you'd use** to describe the mood, and words you'd never use.

Use this palette as the backbone of your prompts and your editing decisions. When a generation doesn't fit the palette, cut it — even if it's good.

## Build a visual world

Your cover art, profile photo, Canvas loops and short videos should look like they belong together. Pick:

- A **color palette** (2–3 main colors).
- A **type style** for titles (stores only allow your artist name and release title as text on covers).
- A **recurring motif** — a character, an object, a place, a texture.

The **cover-concepts** boost can draft art-direction briefs that already follow store artwork rules, if you want a starting point.

## Write a short artist story

Listeners connect to people. Write a 3–4 sentence bio: who you are, why you make this music, and how you make it (including how you use AI — honesty here is a strength, not a weakness). Avoid empty claims like "the next big thing." Specific beats impressive: "I write every lyric on my night-shift breaks and use AI to build the arrangements I hear in my head."

## Test it

Play three of your tracks back to back for a friend without saying anything. Ask them to describe each in three words. If the words overlap, you're building a sound. If they don't, tighten the palette.

## Keep a style bible

Put the palette, visual world and bio in one note. Update it after every release with what worked. This is the document you'll hand to collaborators — and to CMG's Career Coach when you ask for advice.`,
        checklist: [
          'Pick three reference artists and a tempo/energy range',
          'List 3–5 signature sounds you will reuse',
          'Choose 2–3 brand colors and a recurring visual motif',
          'Write a 3–4 sentence honest artist bio',
          'Save everything in a single style bible note',
        ],
        quiz: [
          { q: 'What should you do with a great generation that does not fit your sound palette?', options: ['Release it anyway', 'Cut it or save it for a different project', 'Release it under a fake name', 'Add it to every playlist'], answer: 1 },
          { q: 'Which text is allowed on cover art?', options: ['Your social handles', 'A website URL', 'Only the artist name and release title', 'Streaming store logos'], answer: 2 },
        ],
        relatedBoosts: ['cover-concepts', 'career-plan'],
        relatedTools: ['cover-checker'],
      },
      {
        id: 'choosing-an-artist-name',
        title: 'Choosing an artist name that is really yours',
        minutes: 5,
        summary: 'Pick a name that is searchable, unique and safe from impersonation problems.',
        body: `## Why the name matters more than you think

Your artist name becomes a profile on every store. If another artist already uses it, your songs can land on their profile (or theirs on yours), and fixing that later is slow — Apple, for example, doesn't allow changes to artist name and ID after the first submission. A name that looks like a famous artist's can also get your release flagged as impersonation.

## The name check (do all of it)

1. **Search every major store** — Spotify, Apple Music, YouTube Music, TikTok, Deezer, SoundCloud. Search the exact name and close spellings.
2. **Search social handles** — X, Instagram, TikTok, YouTube. You want the same handle everywhere if possible.
3. **Search the web** — "[name] music", "[name] band", "[name] rapper".
4. **Avoid look-alikes** — names that are one letter away from a known artist, or that include a famous name ("Drake Jr", "Taylor AI"). Stores treat these as impersonation risks.
5. **Avoid generic words alone** — "Midnight", "Echo", "Nova" are almost always taken. Add something distinctive.

## Make it practical

- **Easy to spell after hearing it once** — people will search for you after hearing your name in a video.
- **No emojis or special symbols** — stores reject them in artist names.
- **One name per project** — don't put two artists in one name field ("A & B" or "A x B"). Each artist gets their own entry and role (main, featuring, remixer). CMG's Release Agent flags this automatically.

## If the name is taken on stores

When you submit your first release, you'll be asked whether you already have a store profile. If the name is shared with another artist, distributors can create a new separate profile for you — but only if you say so. Keep a note of your profile IDs (for example, your Spotify artist ID) once they exist, so future releases always attach to the right profile.

## Multiple projects

It's fine to have different names for very different sounds (say, a chill instrumental project and a rap project). Just don't create dozens of names to flood stores — that pattern looks like spam and can get all of them removed.

## Lock it in

Once you've chosen: claim the handles, set up your CMG artist profile, and use the exact same spelling and capitalization everywhere.`,
        checklist: [
          'Search the name on all major stores and socials',
          'Reject names close to famous artists',
          'Claim matching social handles',
          'Save your store artist IDs after your first release',
        ],
        quiz: [
          { q: 'Why can a name that looks like a famous artist hurt you?', options: ['It costs more to distribute', 'Stores may treat it as impersonation', 'It makes files larger', 'It changes your royalty rate'], answer: 1 },
          { q: 'How should two collaborating artists be entered?', options: ['As "A & B" in one field', 'As separate artists with their own roles', 'Only the first artist', 'In the track title'], answer: 1 },
        ],
        relatedBoosts: ['clearance-scan'],
        relatedTools: ['metadata-linter'],
      },
      {
        id: 'catalog-not-one-offs',
        title: 'Building a catalog, not one-offs',
        minutes: 5,
        summary: 'A planned run of connected releases grows an audience; random uploads do not.',
        body: `## Why one-offs stall

A single song with no follow-up gives listeners nowhere to go. Algorithms learn who likes your music from repeated signals — saves, repeat listens, follows — and that needs more than one data point. At the same time, flooding stores with dozens of unrelated tracks is now actively penalized: spam filters look for mass uploads, near-duplicates and very short tracks.

The sweet spot is a **steady, connected catalog**.

## Plan in eras

Group your releases into "eras" of 3–6 songs that share a sound, theme and visual style. For example:

- **Era 1:** three singles released 4–6 weeks apart, then an EP that collects them plus two new songs.
- **Era 2:** a shift in mood or theme, with a new color palette.

Each era tells a small story. Fans who discover the third single can go back and find the first two.

## A simple first-year plan

- **Months 1–3:** release 2–3 singles. Learn your workflow.
- **Months 4–6:** release an EP (singles + new songs). Look at what performed best.
- **Months 7–12:** double down on what worked; try one collaboration.

CMG's free plan allows up to 8 new tracks a month — plenty for a healthy cadence while staying well clear of spam patterns.

## Quality gates before something joins the catalog

Ask of every track:

1. Does it fit the current era's palette?
2. Did I add something of my own (lyrics, edits, arrangement, vocals)?
3. Would I play it for someone I respect?
4. Is it at least a full song (stores treat very short tracks as spam; CMG requires 60 seconds minimum)?

If the answer to any is "no", it waits.

## Reuse smartly, not lazily

Remixes, acoustic versions and extended mixes can extend a strong song's life — but upload them as clearly labeled versions (using the title version field like "Acoustic" or "Extended Mix"), not as duplicates. Uploading the same audio twice under different titles breaks store rules.

## Use your agents

Ask the **Career Coach** to turn your era idea into dated tasks, and the **Campaign Agent** to plan each single's launch. Planning is what turns songs into a catalog.`,
        checklist: [
          'Sketch your first "era" of 3–6 related songs',
          'Set a release cadence (every 4–8 weeks)',
          'Run every track through the four quality gates',
          'Label alternate versions with the title version field',
        ],
        quiz: [
          { q: 'Which upload pattern do store spam filters target?', options: ['One single every six weeks', 'Mass uploads and near-duplicates', 'EPs with five songs', 'Releases with lyrics'], answer: 1 },
          { q: 'How should an acoustic version be released?', options: ['As a duplicate with a new title', 'With a title version like "Acoustic"', 'Under a different artist name', 'Inside the same audio file'], answer: 1 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: ['date-planner'],
      },
    ],
  },
  {
    id: 'ai-responsibly',
    title: 'Making music with AI responsibly',
    summary: 'Choose the right tools and plans, add real human work, and keep proof of everything.',
    icon: 'shield-check',
    lessons: [
      {
        id: 'choosing-generators-and-plans',
        title: 'Choosing AI generators and the right plan',
        minutes: 7,
        summary: 'Your generator plan decides whether you are even allowed to release the song.',
        body: `## The plan matters as much as the tool

The single most common reason AI tracks get rejected is simple: the creator didn't have the rights to release them. Most generators separate **free** and **paid** plans, and the terms are very different.

As of 2026 (always check the current terms before you release):

- **Suno** — songs made on the free plan are owned by Suno and are for non-commercial use only. Songs made while subscribed to a paid plan (Pro/Premier) are owned by you and can be monetized. Upgrading later does **not** retroactively give you rights to songs you made on the free plan. Suno settled with Warner Music in late 2025 and moved toward licensed models in 2026, with downloads tied to paid plans.
- **Udio** — after its 2025 settlements with major labels, Udio moved toward a licensed, walled-garden model with restricted downloads and export. Much Udio output may not be distributable at all. Check what your plan allows before relying on it.
- **ElevenLabs Music and other licensed models** — some newer tools are trained on licensed data and offer clear commercial terms. Read the license for distribution, streaming and Content ID specifically.
- **Distributor rules differ.** For example, Believe and TuneCore began automatically blocking tracks made with unlicensed generators (including Suno) in April 2026. CMG accepts AI music, but our partners and the stores still require the rights to be clean.

## What to check before you generate

1. Does the plan grant **you ownership** or a **commercial license**?
2. Does it allow **distribution to streaming stores** (not just "personal use" or "YouTube")?
3. Are there limits on **Content ID** or **sync**?
4. Can you **download a lossless file** (WAV/FLAC)? Stores need lossless audio.
5. Does the tool forbid imitating real artists' voices? (Good tools do.)

## Keep the receipts

Save, for every released track:

- The generator's song link or ID.
- A screenshot or invoice showing your plan **on the date you generated it**.
- Your prompts and any lyrics you wrote.

CMG's AI disclosure form asks for the tool and plan for each track, and blocks free-plan output, because releasing it could get your whole catalog taken down.

## When in doubt

Regenerate on a paid plan, or rebuild the idea with stems you have clear rights to. A **clearance-scan** boost can double-check your disclosure, generator license and impersonation risks before you submit.`,
        checklist: [
          'Confirm your generator plan grants commercial rights',
          'Check the license allows store distribution',
          'Only release songs generated while on that plan',
          'Save song links, plan receipts and prompts',
          'Export lossless WAV or FLAC',
        ],
        quiz: [
          { q: 'As of 2026, who owns songs made on Suno\'s free plan?', options: ['You', 'Suno', 'The distributor', 'Nobody'], answer: 1 },
          { q: 'Does upgrading to a paid plan later give you rights to older free-plan songs?', options: ['Yes, always', 'No', 'Only for singles', 'Only on Spotify'], answer: 1 },
        ],
        relatedBoosts: ['clearance-scan'],
        relatedTools: [],
      },
      {
        id: 'human-contribution',
        title: 'Adding real human contribution',
        minutes: 6,
        summary: 'Your own lyrics, edits and performances make the music better and strengthen your rights.',
        body: `## Why human contribution matters

There are two reasons to put real work of your own into AI-made music.

**1. Copyright.** The US Copyright Office's position (as of 2026) is that material generated purely by AI isn't protected by copyright — only human authorship is. If you write the lyrics, arrange sections, perform parts or make creative edits, *those* contributions can be protected. Other countries are still deciding; human authorship is the safest foundation everywhere.

**2. Quality and identity.** Raw generations tend to sound generic. Your edits are what make the music sound like *you*.

## Ways to contribute (from easiest to deepest)

- **Write the lyrics yourself.** This is the single biggest step. Generators often write clichés; your own words carry your story. Keep drafts with dates.
- **Curate and edit.** Generate many takes, keep the best parts, cut the rest. Rearrange sections: shorten intros, move the hook earlier, add a bridge.
- **Work with stems.** Many tools export separate vocals, drums, bass and instruments. Re-balance them, replace weak parts, add effects in a DAW (free options exist).
- **Add your own performance.** Record a real guitar line, a vocal ad-lib, a spoken intro, or replace the AI vocal with your own singing.
- **Mix and master deliberately.** Decide how it should sound rather than accepting the default output.

## Describe it honestly

CMG's disclosure asks you to describe your human contribution in plain words, for example: "I wrote all lyrics, rearranged the structure, replaced the drums with my own programming and recorded backing vocals." This information:

- Helps classify your track correctly (fully AI-generated vs AI-assisted vs human-made with AI tools).
- Matters for **Content ID**: services like YouTube Content ID generally require meaningful human contribution before they'll claim uploads on your behalf.
- Helps you if your rights are ever questioned.

## A note on "fully AI-generated"

You're allowed to release fully AI-generated music through CMG if your plan grants rights and you disclose it. Just know the trade-off: some stores reduce its reach (Deezer excludes fully AI tracks from recommendations and editorial playlists as of 2026), and your copyright position is weaker.

## Make it a habit

Pick one contribution to add to every track — even if it's just your own lyrics. Over time, add more. Your catalog will sound better and be safer.`,
        checklist: [
          'Write or rewrite the lyrics yourself',
          'Edit structure: intro length, hook placement, bridge',
          'Export stems and rebalance or replace parts',
          'Describe your contribution in the disclosure form',
        ],
        quiz: [
          { q: 'According to the US Copyright Office (as of 2026), what can be protected?', options: ['Purely AI output', 'Human-authored contributions', 'Only instrumentals', 'Only the prompt'], answer: 1 },
          { q: 'What do Content ID services generally require?', options: ['A paid store plan', 'Meaningful human contribution', 'At least 10 tracks', 'A record label'], answer: 1 },
        ],
        relatedBoosts: ['content-id', 'mastering'],
        relatedTools: [],
      },
      {
        id: 'voice-clones-impersonation',
        title: 'Voice clones, impersonation and what never to do',
        minutes: 5,
        summary: 'Imitating a real person without written consent gets music removed and can get you sued.',
        body: `## The hard rule

**Never release a song that imitates a real person's voice, name or likeness without their written permission.** This is the fastest way to get a release removed, your account closed and, in some places, a legal claim against you.

As of 2026, Spotify's policy explicitly removes unauthorized vocal impersonation and deepfakes of artists, and other stores and platforms (YouTube, TikTok) have similar rules and labeling requirements. Several US states and other countries have laws protecting people's voice and likeness. Distributors, including CMG, check for this before delivery.

## What counts as impersonation

- Prompting a generator for "a song in the voice of [famous singer]" and releasing it.
- Using a voice model trained on a specific real person.
- Titles, artist names or cover art that suggest a real artist is involved ("Drake – Unreleased AI Version").
- Fake "collabs" with real artists who didn't take part.

**Not** impersonation: making music *inspired by* a genre or era, or using a consistent, original AI voice that isn't modeled on a specific person.

## When it's allowed

If a real person (including yourself, a friend or a collaborator) wants their voice used:

1. Get **written authorization** that names the song(s), how the voice will be used, and that it may be distributed commercially.
2. Credit them correctly as an artist.
3. Upload the authorization in CMG's AI disclosure ("Vocals imitate a real person" → attach authorization).

Without that document, CMG's checks will stop the release.

## Protect your own identity too

As your music grows, others may imitate *you*. Keep your official links in one place (a smart link page helps), use the same artist name everywhere, and report impersonators through the store and through CMG support.

## Disclosure isn't optional

Even when everything is authorized, you still disclose that AI vocals were used. Disclosure doesn't hurt your recommendations on Spotify (as of 2026 they show AI credits without penalizing them), and it keeps you on the right side of store and legal requirements, including the EU AI Act's transparency rules for synthetic audio.

## If you're unsure

Ask the **Release Agent** to review your track's disclosure, or run a **clearance-scan** boost. When in doubt, don't release it.`,
        checklist: [
          'Never prompt for a real artist\'s voice',
          'Get written authorization for any real person\'s voice',
          'Upload the authorization in the disclosure form',
          'Avoid titles or art implying fake collaborations',
        ],
        quiz: [
          { q: 'Which of these is impersonation?', options: ['A song inspired by 90s R&B', 'A track using a voice model of a specific real singer without consent', 'An original consistent AI voice', 'Writing your own lyrics'], answer: 1 },
          { q: 'What do you need to release a real person\'s voice?', options: ['Nothing if you credit them', 'Their written authorization', 'A paid generator plan only', 'A label contract'], answer: 1 },
        ],
        relatedBoosts: ['clearance-scan'],
        relatedTools: [],
      },
      {
        id: 'keeping-proof',
        title: 'Keeping proof: your creative paper trail',
        minutes: 4,
        summary: 'A simple folder per song can save your release if anyone questions it.',
        body: `## Why keep proof

Stores, distributors and rights holders increasingly run automated checks — audio fingerprinting, AI-provenance detection, duplicate detection. Most of the time everything passes. But if a track gets flagged, or someone claims your song is theirs, the artist with a clear paper trail wins. Without proof, you're relying on luck.

## The one-folder-per-song system

Create a folder for every song with:

1. **Generator evidence** — the song link or ID, the date you generated it, and a screenshot or invoice showing the plan you were on that day.
2. **Prompts** — copy them into a text file. Include the versions that didn't work, too.
3. **Lyrics drafts** — your own writing, with dates (a notes app with history, a doc or even photos of a notebook).
4. **Project files** — your DAW session, stems and exports. Keep the final master WAV/FLAC.
5. **Collaborator agreements** — split sheets, voice authorizations, sample clearances.
6. **Release info** — ISRC, UPC, release date, and a copy of the AI disclosure you submitted.

Name folders consistently: "2026-11-Chuck-Knoll". Back them up somewhere other than your laptop.

## Split sheets

If anyone else contributed — a co-writer, a vocalist, a producer — write down who did what and the percentage split *before* you release. A split sheet can be one page with names, roles, percentages, signatures and date. CMG's split tool helps you calculate shares that total 100%.

## How long to keep it

As long as the song earns money — effectively forever. Disputes can arrive years later, and royalties keep flowing for as long as the song is streamed.

## What CMG keeps

When you submit, CMG stores a hash (a digital fingerprint) of your audio and your disclosure answers. That helps prove when you delivered the song. It doesn't replace your own folder — only you have your prompts, drafts and project files.

## Make it automatic

Do it at the moment you finish a song, not at release time. Five minutes then saves days later.

## A quick test

Pick any song you released last year. Could you prove, within ten minutes, which plan you were on, who wrote the lyrics and who owns what share? If not, rebuild that folder now while you still remember the details.`,
        checklist: [
          'Create a folder for every song',
          'Save generator link, plan receipt and prompts',
          'Keep dated lyric drafts and project files',
          'Store signed split sheets and authorizations',
          'Back everything up off your main device',
        ],
        quiz: [
          { q: 'What proves you had commercial rights when you generated a song?', options: ['A screenshot or invoice of your plan on that date', 'Your follower count', 'The cover art', 'A playlist placement'], answer: 0 },
          { q: 'When should you fill in a split sheet?', options: ['After a dispute', 'Before release', 'Only for albums', 'Never'], answer: 1 },
        ],
        relatedBoosts: [],
        relatedTools: ['splits'],
      },
    ],
  },
  {
    id: 'release-ready',
    title: 'Release-ready quality',
    summary: 'Mix, master, export and package your music so stores accept it on the first try.',
    icon: 'sliders',
    lessons: [
      {
        id: 'mixing-ai-stems',
        title: 'Mixing basics for AI stems',
        minutes: 7,
        summary: 'A few simple moves turn a raw generation into a clean, balanced mix.',
        body: `## Start from stems when you can

Most generators can export separate stems: vocals, drums, bass and "other" instruments. Working from stems gives you control the stereo bounce doesn't. Import them into any DAW (free options like GarageBand, Cakewalk or Reaper's trial work fine) and line them up at the same start point.

## The five-move mix

1. **Balance first.** Set levels with all effects off. Get the vocal clearly on top, the kick and bass solid, everything else supporting. Most problems are solved here.
2. **Clean the low end.** Use a high-pass filter on everything that isn't kick or bass (vocals around 80–120 Hz, pads and guitars higher). AI stems often carry low rumble that muddies the mix.
3. **Fix harshness.** Generated audio can have a brittle 2–5 kHz region and fizzy highs. Gentle EQ cuts (2–3 dB) and a de-esser on vocals help a lot.
4. **Control dynamics gently.** A little compression on vocals (2–4 dB of gain reduction) keeps them steady. Don't squash everything.
5. **Add space intentionally.** One shared reverb and one delay, sent from the vocal and a few instruments, glue a mix together better than a different reverb on each track.

## Common AI artifacts and fixes

- **Watery or phasey vocals:** try a different take, or replace with your own recording; a touch of saturation can mask small artifacts.
- **Smeared transients on drums:** layer or replace the drums with your own programming or samples you have rights to.
- **Lyrics slurred or wrong:** regenerate that section or re-sing it. Don't release words you can't stand behind.
- **Abrupt endings or long fades:** edit a proper ending. A clean ending reads as professional.

## Reference, then rest

Pick one professionally released song in your genre and compare at the same volume. Listen on headphones, a phone speaker and in a car. Take a break before final decisions — fresh ears catch more than tired ones.

## When to get help

If mixing isn't your strength, that's normal. Collaborate with a mixer, or use the **mastering** boost on a clean mix to get a streaming-ready master. Mastering can polish a good mix, but it can't fix a bad balance — get the mix right first.`,
        checklist: [
          'Export stems and line them up in a DAW',
          'Set a balance with effects off',
          'High-pass everything except kick and bass',
          'Tame harsh 2–5 kHz and fizzy highs',
          'Compare against a reference on three devices',
        ],
        quiz: [
          { q: 'What is the first step of the five-move mix?', options: ['Add reverb', 'Balance levels with effects off', 'Master to -8 LUFS', 'Add a limiter'], answer: 1 },
          { q: 'Can mastering fix a badly balanced mix?', options: ['Yes, always', 'No, the mix should be right first', 'Only on Spotify', 'Only for instrumentals'], answer: 1 },
        ],
        relatedBoosts: ['mastering'],
        relatedTools: ['loudness'],
      },
      {
        id: 'loudness-and-file-specs',
        title: 'Loudness and file specs stores accept',
        minutes: 6,
        summary: 'Hit sensible loudness targets and export files that pass every store check.',
        body: `## Loudness in plain words

Streaming services normalize loudness: they turn loud songs down and (sometimes) quiet songs up so everything plays at a similar level. A common reference is **about −14 LUFS integrated** (Spotify's default normalization target, as of 2026). Mastering far louder than that doesn't make you louder on Spotify — it just gets turned down, and the extra squashing can make it sound flat.

Practical targets for most genres:

- **Integrated loudness:** around −14 to −9 LUFS. Louder genres (EDM, trap) often sit around −9 to −7; that's fine if it still sounds good.
- **True peak:** at or below **−1 dBTP** (−2 dBTP for very loud masters). This prevents distortion when stores convert your file to lossy formats.
- **Dynamics:** leave some. A song that breathes sounds better after normalization.

Use CMG's **loudness tool** to measure integrated LUFS, sample peak and approximate true peak right in your browser — your file never leaves your device.

## File specs that pass

CMG checks every audio upload in an isolated sandbox. To pass:

- **Format:** WAV or FLAC (lossless). MP3 and AAC are rejected — stores require lossless masters.
- **Bit depth:** 16-bit or 24-bit.
- **Sample rate:** 44.1 kHz or higher (48 kHz is common; above 96 kHz is usually downsampled by stores).
- **Channels:** stereo (2 channels).
- **Length:** at least 60 seconds. Very short tracks are treated as spam by stores.
- **One song per file**, no silence padding at the start, a clean ending.

Don't "upsample" a low-quality file to meet specs — converting an MP3 to WAV doesn't restore what was lost, and some stores detect it.

## Export checklist

1. Bounce from your master with no limiter clipping (check the meter).
2. Export WAV 24-bit/48 kHz or 16-bit/44.1 kHz.
3. Name the file sensibly (CMG renames it internally anyway).
4. Listen to the exported file start to finish before uploading. Catch glitches now, not after release.

## Preview clip

Stores and TikTok use a short preview. Pick the most recognizable 30 seconds (usually the hook) and set the preview start time in the track details. It must start at least 30 seconds before the end of the song.`,
        checklist: [
          'Measure integrated LUFS and true peak',
          'Keep true peak at or below -1 dBTP',
          'Export WAV/FLAC, 16/24-bit, 44.1 kHz or higher, stereo',
          'Listen to the full exported file',
          'Set the preview start on the hook',
        ],
        quiz: [
          { q: 'What happens if you master much louder than Spotify\'s normalization target?', options: ['It plays louder than everyone', 'It gets turned down and may sound flatter', 'It gets rejected', 'It earns more per stream'], answer: 1 },
          { q: 'Which file would CMG reject?', options: ['24-bit 48 kHz stereo WAV', '16-bit 44.1 kHz stereo FLAC', '320 kbps MP3', '24-bit 96 kHz stereo WAV'], answer: 2 },
        ],
        relatedBoosts: ['mastering'],
        relatedTools: ['loudness'],
      },
      {
        id: 'cover-art-rules',
        title: 'Cover art that gets approved',
        minutes: 5,
        summary: 'Square, sharp, honest artwork without the details stores reject.',
        body: `## The technical rules

- **Square** — exactly the same width and height.
- **At least 3000 × 3000 pixels.** Apple and most distributors require this; CMG enforces it. Don't upscale a small image — stores can reject blurry art.
- **JPG or PNG**, RGB color. CMG re-encodes your upload into a clean sRGB JPEG and strips hidden metadata.
- **Under 20 MB.**

## The content rules

Your cover can't contain:

- **Text other than the artist name and release title** — and if you include them, they must match your metadata exactly.
- **URLs, social handles, QR codes, phone numbers or emails.**
- **Store or brand logos** (Spotify, Apple, TikTok, etc.) or any third-party trademark without written permission.
- **Words like "Explicit", "New single", "Out now" or prices.** (A parental-advisory logo is handled by the explicit flag, not your art.)
- **Sexually explicit or graphic violent imagery.**
- **Someone else's photo or artwork** you don't have rights to — including AI images that recreate a real person's likeness without permission.

## AI-generated artwork

You can use AI to make cover art. Disclose it in the release details (Apple Music's Transparency Tags cover artwork as of 2026). Check the image generator's license allows commercial use, just like with audio. Watch for AI text glitches — garbled lettering is a common reason art looks unprofessional; add text yourself in an editor instead.

## Make it work small

Most people will see your cover at thumbnail size on a phone. Test it at 100 × 100 pixels:

- Is the main shape still readable?
- Do your colors stand out next to other covers?
- Is your name legible (if you included it)?

Bold, simple compositions win at small sizes.

## Stay consistent

Use your visual world — the same color palette, motif or type style — across an era, so listeners recognize your releases instantly. The **cover-concepts** boost writes four art-direction briefs that follow all of these rules, and CMG's **cover checker** tool verifies size and squareness before you upload.

## Common rejection reasons

The most frequent cover problems CMG sees are small images stretched to 3000 px, leftover watermarks from image tools, a website or handle in the corner, and titles on the art that don't match the release title. Fix these before uploading and approval is usually quick.`,
        checklist: [
          'Make it square and at least 3000 x 3000 px',
          'Remove URLs, handles, logos and promo text',
          'Make any text match your metadata exactly',
          'Disclose AI-generated artwork',
          'Check it reads well at thumbnail size',
        ],
        quiz: [
          { q: 'Which element is allowed on cover art?', options: ['Your Instagram handle', 'The release title matching your metadata', 'A Spotify logo', 'The words "Out now"'], answer: 1 },
          { q: 'What minimum size does CMG require?', options: ['640 x 640', '1500 x 1500', '3000 x 3000', '10000 x 10000'], answer: 2 },
        ],
        relatedBoosts: ['cover-concepts'],
        relatedTools: ['cover-checker'],
      },
      {
        id: 'metadata-style',
        title: 'Metadata style that stores love',
        minutes: 6,
        summary: 'Titles, artists and credits formatted the way store style guides expect.',
        body: `## Why metadata gets releases rejected

Metadata — titles, artist names, genres, credits — is how stores organize music. Apple's Music Style Guide and Spotify's rules are strict, and small mistakes are the most common reason for "changes requested". Get it right once and it flows smoothly everywhere.

## Titles

- **Use title case:** "Under the Bridge Tonight", not "under the bridge tonight" or "UNDER THE BRIDGE TONIGHT" (ALL CAPS only if that's the real, consistent stylization).
- **No featured artists in the title.** Don't write "Song Name (feat. Someone)". Add the featured artist as an artist with the role *Featuring*; stores format it for you.
- **No extra words:** "Official", "Explicit", "Single", "EP", "Prod. by", "Out now", years or genre tags don't belong in titles.
- **No emojis** in titles or artist names.
- **Versions go in the title version field:** "Acoustic", "Remix", "Sped Up", "Live", "Remastered" — without brackets; stores add them.

## Artists and roles

- **One artist per entry.** Never "A & B" or "A x B" in a single name field.
- **Main** artists are the headliners; **Featuring** for guests; **Remixer** for remixes; **Producer** for credits.
- **Four or more main artists** may show as "Various Artists" on some stores.
- Keep spelling and capitalization identical across every release so songs land on the same profile.

## Genre and language

- Choose the genre that best describes the song, not the most popular one. Mis-tagging hurts recommendations.
- **Metadata language** is the language of your titles; **audio language** is what's sung (or mark Instrumental).

## Explicit flags

Mark a track **Explicit** if the lyrics contain strong language or explicit themes. Mislabeling a track as clean is a policy violation. CMG's linter warns when lyrics look explicit but the track is marked clean.

## Credits and copyright lines

- **Writers:** list real legal names of everyone who wrote lyrics or music, with roles.
- **© line:** the owner of the artwork and packaging, with year (e.g. "2026 Your Name").
- **℗ line:** the owner of the sound recording, with year.

## Let the linter do the boring part

CMG checks all of this automatically when you validate a release, and the **Release Agent** can fix most issues for you on drafts. The **metadata linter** tool lets you test a title before you even start a release.`,
        checklist: [
          'Use title case and no emojis',
          'Move featured artists out of the title into roles',
          'Put versions in the title version field',
          'Mark explicit lyrics as Explicit',
          'Fill in writers, © and ℗ lines with years',
        ],
        quiz: [
          { q: 'Where should a featured artist go?', options: ['In the track title as "(feat. X)"', 'As a separate artist with the Featuring role', 'In the © line', 'In the genre'], answer: 1 },
          { q: 'Which title follows store style?', options: ['Midnight Drive (Official)', 'MIDNIGHT DRIVE 🚗', 'Midnight Drive', 'Midnight Drive - Single'], answer: 2 },
        ],
        relatedBoosts: ['clearance-scan'],
        relatedTools: ['metadata-linter', 'isrc-upc'],
      },
    ],
  },
  {
    id: 'rights-money',
    title: 'Rights, money & identifiers',
    summary: 'Understand codes, copyrights, publishing, splits and how streaming actually pays.',
    icon: 'scale',
    lessons: [
      {
        id: 'isrc-upc-copyright-lines',
        title: 'ISRC, UPC and copyright lines explained',
        minutes: 5,
        summary: 'The codes and lines that follow your music everywhere, and why they must stay consistent.',
        body: `## ISRC: the ID of a recording

An **ISRC** (International Standard Recording Code) identifies one specific recording. It's 12 characters, often shown as CC-XXX-YY-NNNNN: a country code, a registrant code, a two-digit year and a five-digit number. Stores and royalty systems use it to match every stream back to your track.

Rules of thumb:

- **One recording, one ISRC, forever.** If you re-release the exact same recording (on an album after a single, say), reuse the same ISRC.
- **A new version gets a new ISRC:** a remix, acoustic, sped-up or remastered version is a different recording.
- **Never reuse someone else's ISRC**, and never reuse an ISRC for a different recording.
- If you don't have one, CMG or our distribution partner assigns it when you submit. Leave the field blank.

## UPC: the ID of a release

A **UPC** (or EAN) is the barcode number for the whole release — single, EP or album. It's 12 or 13 digits with a check digit at the end. CMG's **ISRC/UPC tool** validates both formats and the check digit. If you leave the UPC blank, one is assigned for you.

## © and ℗ lines

- **© (copyright)** covers the *composition and artwork/packaging* side as displayed on the release. Format: year + owner, e.g. "2026 Nova Lane".
- **℗ (phonographic copyright)** covers the *sound recording* itself. Format: year + owner of the master, e.g. "2026 Nova Lane" or "2026 Your Label LLC".

If you're independent, both are usually your name or your company. If you release under a label name, use the label (and, if there's a license deal, say so as in "2026 Label, under exclusive license from Artist").

## Keep a codes sheet

Keep a spreadsheet: song title, version, ISRC, release, UPC, release date. When you add a song to an album later, you'll need its original ISRC. When you file publishing registrations, you'll need both.

## Getting your own codes (later)

Once you release regularly, you can get your own ISRC registrant code (in the US, from the US ISRC agency for a one-time fee, around $95 as of 2026) and your own UPC prefix from GS1. That makes your codes portable if you ever change distributor. It's not needed to start.`,
        checklist: [
          'Leave ISRC/UPC blank unless you already own codes',
          'Reuse the ISRC when re-releasing the same recording',
          'Give remixes and new versions new ISRCs',
          'Fill in © and ℗ lines with year and owner',
          'Keep a codes spreadsheet',
        ],
        quiz: [
          { q: 'A remix of your single needs…', options: ['The same ISRC', 'A new ISRC', 'No ISRC', 'The UPC of the single'], answer: 1 },
          { q: 'What does the ℗ line refer to?', options: ['The cover art', 'The sound recording', 'The lyrics only', 'The store'], answer: 1 },
        ],
        relatedBoosts: [],
        relatedTools: ['isrc-upc'],
      },
      {
        id: 'publishing-and-pros',
        title: 'Publishing, PROs and getting paid as a songwriter',
        minutes: 7,
        summary: 'Streaming pays the recording and the song separately; most new artists only collect half.',
        body: `## Two copyrights, two money streams

Every song has two sides:

1. **The master (sound recording)** — paid through your distributor. On CMG you keep 100% of this from streaming stores.
2. **The composition (the song itself: melody, lyrics)** — paid through publishing: performance royalties and mechanical royalties.

Many independent artists only collect the first and leave publishing money unclaimed.

## Performance royalties: join a PRO

A **Performance Rights Organization** collects royalties when your composition is streamed, broadcast or performed publicly. Examples: **BMI** or **ASCAP** (US), **PRS** (UK), **SOCAN** (Canada), **GEMA** (Germany), **APRA AMCOS** (Australia/NZ). You join one as a songwriter (in most countries you can only join one), then register each song with:

- Title, writers and their shares (must match your split sheet).
- The ISRC of the recording, if the form asks.

## Mechanical royalties

Mechanicals are paid for reproducing the composition (streams count). In the US, **The MLC** collects streaming mechanicals from services like Spotify and Apple Music. Register as a self-administered songwriter or through a publishing administrator. Outside the US, mechanicals usually flow through your local collecting society.

## The AI caveat

Collecting societies and the MLC register *human-authored* works. As of 2026, purely AI-generated compositions generally can't be registered as copyrighted works, and societies are tightening rules. What you can register is the human part: lyrics you wrote, melodies you composed, arrangements you made. Be accurate — registering AI output as your own human writing can lead to disputes and clawbacks. Check each society's current AI policy before registering.

## Practical order of operations

1. Write down who wrote what (split sheet) before release.
2. Join a PRO as a writer.
3. Register each song after release, using the same titles and shares.
4. Register with The MLC (US) or your local society for mechanicals.
5. Keep your codes sheet up to date so registrations match stores.

## How CMG fits

CMG handles the master side — distribution to stores and paying out your streaming royalties (we keep 0% of store royalties). We don't administer publishing yet; we'll tell you when we do. The **Career Coach** can make a checklist of the registrations you still need.`,
        checklist: [
          'Understand the master vs composition split',
          'Join one PRO as a songwriter',
          'Register each song with matching writer shares',
          'Register for mechanicals (The MLC in the US)',
          'Only register human-authored parts as your writing',
        ],
        quiz: [
          { q: 'Who collects US streaming mechanical royalties?', options: ['Spotify for Artists', 'The MLC', 'Your distributor only', 'The US ISRC agency'], answer: 1 },
          { q: 'What can generally be registered as your composition (as of 2026)?', options: ['Purely AI-generated melodies', 'Human-written lyrics and melodies', 'The prompt text', 'The cover art'], answer: 1 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: ['splits'],
      },
      {
        id: 'splits-with-collaborators',
        title: 'Splits with collaborators',
        minutes: 5,
        summary: 'Agree on percentages before release so money flows automatically and friendships survive.',
        body: `## Why splits matter

When someone helps make a song — a co-writer, a vocalist, a producer, the friend who wrote the hook — they may be owed part of the income. Agreeing on this **before** release avoids awkward conversations later and lets CMG pay everyone automatically.

## Two kinds of splits

- **Master splits** — how the money from the sound recording (store royalties) is divided. This is what CMG's Split tab pays out.
- **Publishing splits** — how the songwriting is divided. You register these with your PRO and publishing bodies.

They don't have to be the same. A featured vocalist might get 20% of the master but 0% of the publishing if they didn't write anything — or a co-writer might get 50% of the publishing and 0% of the master.

## How to decide percentages

There's no single rule, but common approaches:

- **Equal shares** among everyone who meaningfully contributed — simple and friendly.
- **Role-based** — e.g. writers split publishing by who wrote what; the artist who paid for and released the recording keeps most of the master.
- **Fee instead of split** — a producer or mixer paid a flat fee may take no ongoing share (write that down too).

Whatever you choose, all shares must add up to **exactly 100%**.

## Write it down

A split sheet lists: song title, date, each person's legal name, role, master %, publishing %, contact, and signatures. Keep it in the song's folder. CMG's **split calculator** helps you get to 100% and exports a summary you can share.

## Setting splits in CMG

In a release's **Split** tab, add each collaborator with their share. You can set splits per track or for all tracks at once. Splits remain editable after release — they only affect how CMG pays people, not store metadata. Collaborators can be paid to an email or a Solana wallet once payouts are enabled.

## Tricky cases

- **AI tools aren't collaborators.** You don't owe a generator a split — but your generator plan must grant you the rights in the first place.
- **Samples and stems from others** need clearance and often a split or fee.
- **Disagreements:** pause the release until you agree. It's much harder to fix after money starts flowing.`,
        checklist: [
          'List everyone who contributed and their role',
          'Agree on master and publishing percentages',
          'Make sure each split totals 100%',
          'Sign a split sheet before release',
          'Enter master splits in the Split tab',
        ],
        quiz: [
          { q: 'What must every split add up to?', options: ['50%', '90%', '100%', 'Any amount'], answer: 2 },
          { q: 'Can master and publishing splits differ?', options: ['No, they must match', 'Yes', 'Only for albums', 'Only on Apple Music'], answer: 1 },
        ],
        relatedBoosts: [],
        relatedTools: ['splits'],
      },
      {
        id: 'how-streaming-pays',
        title: 'How streaming actually pays',
        minutes: 6,
        summary: 'Realistic numbers, the pro-rata model and the thresholds that decide whether you get paid at all.',
        body: `## The pro-rata model

Most streaming services pool their revenue (subscriptions and ads) for a period and a country, then divide it by total streams. Your share is your streams divided by all streams. That's why there's no fixed "price per stream" — it depends on the country, the listener's subscription type and the month.

## Ballpark numbers (estimates, as of 2026)

- **Spotify:** roughly $0.003–$0.005 per stream.
- **Apple Music:** roughly $0.006–$0.01.
- **YouTube Music:** lower, roughly $0.0007–$0.002.
- **TIDAL:** higher per stream, but much smaller audience.

So 10,000 streams might earn somewhere around $30–$50 in total. These are rough averages — treat them as order-of-magnitude, not promises.

## The thresholds

- **Spotify's minimum:** since 2024, a track must reach **1,000 streams in the previous 12 months** to generate royalties at all. Below that, it earns nothing on Spotify. This is one reason a focused catalog beats many tiny releases.
- **Fraud and fake streams:** streams from bots or "stream farms" are removed, can trigger fees charged to distributors, and get tracks taken down. Never buy streams or use services promising guaranteed plays.
- **AI content and reach:** some stores limit recommendations for fully AI-generated music (Deezer, as of 2026), which affects how many streams you'll get organically.

## What CMG keeps

Distribution on CMG is free, and **you keep 100% of royalties from streaming stores**. CMG earns money from optional boosts and memberships instead. (Content ID and sync income have a commission, shown on those boosts.) Fraud fees that stores charge for fake streams on your tracks are passed through to the account that caused them.

## Timing

Stores report to distributors with a delay — typically 2–3 months after the streams happen. Your CMG **Earnings** page shows royalties as reports arrive; **Analytics** shows streams when you import reports.

## Think beyond per-stream

Streams are often the start of an artist's income, not the whole of it. Fans you find through streaming can turn into ticket buyers, merch customers, sync clients and supporters. Measure success in **listeners who come back**, not only in cents per play.`,
        checklist: [
          'Know your per-stream ballpark on each store',
          'Aim each track past 1,000 Spotify streams a year',
          'Never buy streams or bot plays',
          'Check Earnings 2–3 months after release',
          'Track returning listeners, not just streams',
        ],
        quiz: [
          { q: 'What happens to a Spotify track with fewer than 1,000 streams in 12 months (as of 2026)?', options: ['It is deleted', 'It earns no royalties', 'It gets a bonus', 'It is promoted'], answer: 1 },
          { q: 'How much of store streaming royalties does CMG keep?', options: ['0%', '10%', '15%', '20%'], answer: 0 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: [],
      },
    ],
  },
  {
    id: 'disclosure-policies',
    title: 'AI disclosure & store policies',
    summary: 'What each store expects from AI music and why honest disclosure protects you.',
    icon: 'shield-check',
    lessons: [
      {
        id: 'spotify-ai-policy',
        title: 'Spotify: AI credits, spam and impersonation',
        minutes: 6,
        summary: 'How Spotify treats AI music as of 2026, and the patterns that get tracks removed.',
        body: `## The short version

Spotify accepts AI-made music. It does **not** accept spam, impersonation or fake streams. As of its 2025–2026 policy updates (check the latest version before you release):

## AI disclosures (DDEX AI credits)

Spotify supports an industry-standard way for distributors to say how AI was used — for vocals, instrumentation, composition, post-production and so on — built on the DDEX metadata standard. These disclosures show up in song credits. Spotify has said that disclosure itself doesn't reduce a track's recommendations. CMG sends your disclosure answers in this format, which is why the form asks which **elements** involved AI.

## The spam filter

Spotify's music spam filter targets patterns like:

- **Mass uploads** — many tracks uploaded quickly by one account or artist.
- **Duplicates** — the same or near-identical audio uploaded multiple times, sometimes under different titles or artists.
- **SEO tricks** — titles or artist names stuffed with keywords or other artists' names.
- **Artificially short tracks** made to farm royalties.

Flagged tracks can be removed from recommendations, demonetized or taken down. Spotify reported removing more than 75 million spammy tracks over the prior year when it announced these policies. CMG's monthly upload limits, 60-second minimum and duplicate detection exist to keep your catalog well clear of these patterns.

## Impersonation

Vocal impersonation of real artists is allowed **only with their authorization**. Spotify also works on protecting artist profiles so releases can't be wrongly attached to someone else's page. Use your own consistent artist name and never imply a real artist is involved.

## Artificial streaming

Buying streams, using bots, "stream-for-stream" groups or services that promise guaranteed plays all violate Spotify's rules. Consequences include removed streams, withheld royalties, takedowns and, for distributors, per-track penalty fees — which CMG passes through to the account responsible. It's never worth it.

## What to do

- Disclose AI use honestly on every track.
- Release at a steady, human pace.
- Keep titles clean and descriptive.
- Promote with real listeners: short videos, playlists with real curators, your community.

If you're unsure about any track, ask the **Release Agent** to review it before you submit.`,
        checklist: [
          'Fill in AI disclosure for every track',
          'Avoid duplicates and keyword-stuffed titles',
          'Keep a steady release pace',
          'Never buy streams or join stream-for-stream schemes',
        ],
        quiz: [
          { q: 'Which pattern does Spotify\'s spam filter target?', options: ['Monthly singles', 'Mass uploads and duplicates', 'Albums with lyrics', 'Explicit tracks'], answer: 1 },
          { q: 'According to Spotify (as of 2026), does disclosing AI use reduce recommendations by itself?', options: ['Yes, always', 'No', 'Only on weekends', 'Only for rap'], answer: 1 },
        ],
        relatedBoosts: ['clearance-scan'],
        relatedTools: ['metadata-linter'],
      },
      {
        id: 'other-stores-ai-policies',
        title: 'Deezer, Apple Music, YouTube and TikTok',
        minutes: 6,
        summary: 'Each store handles AI a little differently; know the trade-offs before you pick stores.',
        body: `## Deezer

As of 2026, Deezer detects and **tags AI-generated tracks** for listeners and **excludes fully AI-generated tracks from algorithmic recommendations and editorial playlists**. It has also reported that a large share of streams on AI tracks were fraudulent and demonetized them. What this means for you:

- Fully AI-generated tracks can still be on Deezer, but expect little organic reach there.
- AI-assisted tracks with real human contribution are treated differently from fully generated ones — another reason to add your own work.

## Apple Music

Apple introduced **Transparency Tags** in 2026 to mark AI use across four areas: **track (recording), composition, artwork and music video**. They're self-reported through your distributor, and Apple has indicated they will become required for new deliveries. CMG's disclosure form maps your answers onto these tags, including AI artwork.

## YouTube and YouTube Music

YouTube requires creators to disclose realistic synthetic content and, as of 2026, applies labels automatically in some cases. For your music:

- Your distributed tracks appear on YouTube Music and as Art Tracks.
- **Content ID** (collecting money when others use your song in videos) generally requires meaningful human contribution and clean rights. Many distributors exclude AI music from Content ID entirely; CMG's **content-id** boost is available only for tracks that qualify.

## TikTok

TikTok requires labels on realistic AI content and bans unlabeled deepfakes of real people. Your music reaches TikTok's sound library through distribution; the disclosure travels with it. Don't post videos that make it look like a real artist is performing your song.

## Meta (Instagram & Facebook) and others

Several distribution partners exclude AI music from Meta's libraries and some smaller stores. CMG's platform picker shows a note on each store's current AI treatment so you can choose knowingly.

## The EU AI Act

Since August 2026, EU transparency rules require AI-generated or manipulated audio (especially deepfakes) to be identifiable as such. Disclosing through your distributor is part of how the industry meets this.

## The pattern across all stores

Every store is moving the same way: **AI music is allowed, undisclosed AI and impersonation are not, and fake streams are punished**. Honest disclosure is the safest long-term strategy — policies only get stricter for those who hide it.`,
        checklist: [
          'Review each store\'s AI note in the platform picker',
          'Expect low Deezer reach for fully AI tracks',
          'Disclose AI artwork for Apple Music tags',
          'Only request Content ID for tracks with real human contribution',
        ],
        quiz: [
          { q: 'How does Deezer treat fully AI-generated tracks (as of 2026)?', options: ['Bans them', 'Tags them and excludes them from recommendations and editorial playlists', 'Pays them more', 'Ignores them'], answer: 1 },
          { q: 'What areas do Apple Music Transparency Tags cover?', options: ['Only lyrics', 'Track, composition, artwork and music video', 'Only cover art', 'Only explicit content'], answer: 1 },
        ],
        relatedBoosts: ['content-id', 'clearance-scan'],
        relatedTools: [],
      },
      {
        id: 'why-honest-disclosure-wins',
        title: 'Why honest disclosure protects you',
        minutes: 4,
        summary: 'Disclosure is not a confession; it is insurance for your catalog and your reputation.',
        body: `## Detection is getting very good

Stores and distributors now run AI-provenance detection that can often identify which model generated a track. Several distributors use it to automatically block output from unlicensed generators. Assuming "nobody will know" is no longer a realistic plan.

## What happens if you hide AI use

If a track is later found to be undisclosed AI — especially with rights or impersonation problems — the consequences can include:

- Takedown of the track, and sometimes your whole catalog.
- Withheld or clawed-back royalties.
- Account closure with your distributor.
- Damage to your reputation with listeners and curators.

## What happens when you disclose

- Your release goes through with the right labels.
- On Spotify, AI credits appear in song credits without, by itself, reducing recommendations (as of 2026).
- If questions come up later, your disclosure plus your paper trail show you acted in good faith.
- Listeners who care about how music is made can trust you.

## How to disclose well

On CMG, each track's disclosure covers:

1. **How AI was used** — fully generated, AI-assisted, or human-made with AI tools.
2. **Which tools and plans** — e.g. "Suno, Pro plan".
3. **Which elements** — vocals, instrumentation, composition, lyrics, mixing/mastering.
4. **Your human contribution**, in plain words.
5. **Real-person voices** — with uploaded authorization if any.
6. **Confirmations** — rights, no uncleared samples, not distributed elsewhere, consent to scans.
7. **AI training** — whether stores may use the recording to train AI.

Be precise rather than modest or vague. "AI-assisted: I wrote the lyrics, generated the instrumental in Suno Pro, and recorded my own vocals" is perfect.

## Talk about it publicly, too

You don't have to, but many artists find that being open about their process — sharing prompts, before/after edits, how they write lyrics — builds interest rather than losing it. Your process is part of your story.

## If you made a mistake

If you realize an earlier release was disclosed incorrectly, tell support and update it. Correcting a disclosure yourself is treated very differently from being caught later, and it keeps your catalog in good standing.`,
        checklist: [
          'Fill in every disclosure field precisely',
          'Name the tool and plan for each track',
          'Describe your human contribution',
          'Decide your AI-training preference',
        ],
        quiz: [
          { q: 'What is a realistic risk of hiding AI use?', options: ['Higher payouts', 'Takedowns and clawed-back royalties', 'Faster review', 'More playlist placements'], answer: 1 },
          { q: 'Which disclosure is best?', options: ['"Some AI maybe"', '"AI-assisted: I wrote the lyrics, made the instrumental on a paid plan and sang the vocals"', 'Leaving it blank', '"No AI" when AI was used'], answer: 1 },
        ],
        relatedBoosts: ['clearance-scan'],
        relatedTools: [],
      },
    ],
  },
  {
    id: 'launching',
    title: 'Launching a release',
    summary: 'A week-by-week plan from delivery to release week, plus how to promote without getting scammed.',
    icon: 'rocket',
    lessons: [
      {
        id: 'release-timeline',
        title: 'The release timeline',
        minutes: 6,
        summary: 'Deliver four or more weeks early so you can pitch, build pre-saves and plan content.',
        body: `## Why early matters

Stores need time to process releases, and the biggest free promo opportunity — **Spotify editorial pitching** — closes before release day. If you upload the week before, you miss it.

## A 5-week plan

**5+ weeks out**
- Finish the master and cover art.
- Submit the release on CMG with a release date at least 4 weeks away. (CMG requires at least 7 days; under 3 weeks triggers a warning.)
- Fill in AI disclosure, credits and lyrics.

**4 weeks out**
- Once your release is delivered and appears in Spotify for Artists, **pitch one unreleased song to Spotify's editors**. Pitching must happen at least 7 days before release; 3–4 weeks gives editors the most time.
- Set up your smart link / pre-save page.
- Plan 6–10 short videos.

**3 weeks out**
- Announce the release with the cover art.
- Start posting short-form content using snippets.
- Reach out to curators and blogs (see the curators lesson).

**2 weeks out**
- Push pre-saves. Share a behind-the-scenes clip of how you made the song.
- Prepare a Spotify Canvas loop and visualizer if you have one.

**1 week out**
- Line up release-day posts and an email to your list.
- Ask friends and collaborators to share on release day.

**Release week**
- Post every day (see the release-week lesson).
- Update profile links to the new release.

**After release**
- Check Analytics weekly. Note what drove listeners.
- Keep promoting the song for at least 4 weeks — most songs need time.

## Fast-track and changes

If review finds an issue, CMG returns the release with notes ("changes requested"). Fix and resubmit quickly. The **fast-track** boost moves your release to the front of review (decision in under 24 hours) — useful when you're close to a deadline, but planning early is always better.

## Let the Campaign Agent plan it

Tell the **Campaign Agent** your release date and it will create this timeline as dated tasks in your task list, adapted to your release.

## If you're already late

Released next week with nothing planned? Don't panic. Skip the editorial pitch this time, focus on short videos and your existing fans, and keep promoting for a month after release. Then start the next song's timeline five weeks out.`,
        checklist: [
          'Set a release date 4+ weeks away',
          'Pitch to Spotify editors at least 7 days early (ideally 3–4 weeks)',
          'Set up the smart link and pre-save',
          'Plan 6–10 short videos',
          'Schedule release-day posts and email',
        ],
        quiz: [
          { q: 'What is the minimum lead time for Spotify editorial pitching?', options: ['Same day', 'At least 7 days before release', '6 months', 'After release'], answer: 1 },
          { q: 'What lead time is ideal for most releases?', options: ['2 days', '1 week', '4 weeks or more', '1 year'], answer: 2 },
        ],
        relatedBoosts: ['fast-track', 'promo-pack'],
        relatedTools: ['date-planner'],
      },
      {
        id: 'presave-smartlinks',
        title: 'Pre-saves and smart links',
        minutes: 4,
        summary: 'One link that sends every fan to their favorite store and turns hype into day-one saves.',
        body: `## What a smart link does

A smart link is one URL that shows your release on every major store, so fans pick the one they use. Before release, it becomes a **pre-save** page: fans connect their account and the song is saved to their library automatically on release day.

## Why pre-saves help

- They turn "I'll check it out" into an actual save on day one.
- Early saves and listens are positive signals for algorithms.
- They capture fans you can reach again next release.

## How to use your link

- Put it in every bio (X, Instagram, TikTok, YouTube).
- Use it in every post about the release.
- Pin a post with the link during the campaign.
- Add it to your email signature and any website.

CMG creates a basic smart link for every release when you submit. The **smartlink-pro** boost adds pre-save, email capture and pixel tracking so you can see which posts drove clicks and build your fan email list.

## Make pre-saving worth it

Fans don't pre-save for no reason. Give them one:

- A teaser that ends right before the hook.
- A behind-the-scenes clip of how you made it (prompt to finished track is fascinating to many people).
- A small thank-you, like an exclusive snippet or early lyric sheet.

## Track what works

Check which links and posts got the most clicks. If short videos with the hook drove more pre-saves than a static cover post, make more of those next time.

## Keep the link alive after release

After release day, the same link becomes a "listen now" page. Keep it in your bio until the next release — then switch to the new one and keep the old release linked on your artist page.

## Common mistakes

- Sharing a single store link (fans on other services won't click).
- Forgetting to update bios when the next release arrives.
- Asking for pre-saves without ever saying what the song is about.
- Only posting the link once. Most fans need to see it several times before they act.`,
        checklist: [
          'Put your smart link in every bio',
          'Post teasers that give fans a reason to pre-save',
          'Track clicks per post',
          'Switch the link to the new release each campaign',
        ],
        quiz: [
          { q: 'What does a pre-save do on release day?', options: ['Buys the song', 'Automatically saves the song to the fan\'s library', 'Plays it 100 times', 'Shares it to playlists'], answer: 1 },
          { q: 'Where should your smart link go?', options: ['Nowhere', 'Only in email', 'In every bio and release post', 'Only on cover art'], answer: 2 },
        ],
        relatedBoosts: ['smartlink-pro'],
        relatedTools: [],
      },
      {
        id: 'short-form-video-canvas',
        title: 'Short-form video and Canvas',
        minutes: 6,
        summary: 'TikTok, Reels and Shorts are where most new listeners discover songs; here is how to make them work.',
        body: `## Why short video

For new artists in 2026, short-form video is usually the biggest discovery channel. A 10–20 second clip that hooks someone can send them to your song on every store. Your music also becomes available as a sound on TikTok and other platforms through distribution, so others can use it.

## Formats that work for AI-music artists

1. **Process videos** — show the prompt, the raw generation, then your edited version. "From prompt to finished song in 60 seconds" is genuinely interesting to many viewers.
2. **Lyric moments** — the most quotable line on screen over the hook.
3. **Visual mood clips** — footage or animation that matches the song's feeling, cut to the beat.
4. **Story hooks** — "I wrote this after…" with the hook playing underneath.
5. **Challenges or trends** — use your sound in a format people can copy.

## Rules of thumb

- **Hook in the first second.** Start on the best part of the song, not the intro.
- **Post consistently** — 3–5 times a week during a campaign beats one perfect video.
- **Test variations** — same song, different openings. Keep what works.
- **Label AI visuals** where the platform requires it, and never make it look like a real artist is performing your song.
- **Use the official sound** once your song is live on the platform, so views count toward it.

## Spotify Canvas

Canvas is the short looping visual that plays behind your track in the Spotify mobile app. A good Canvas can make listeners stay and share. Requirements as of 2026 (check Spotify for Artists for current specs): vertical 9:16, 3–8 seconds, no text-heavy designs, and no links or logos. The **visualizer** boost creates an 8-second vertical loop you can use for Canvas, Reels and TikTok.

## Batch your content

Make a content day: record or generate 10 clips at once, then schedule them across the campaign. Ask the **Campaign Agent** for a posting plan and caption ideas, or use the **promo-pack** boost for 10 ready captions.

## Measure

Look at which videos brought profile visits and saves, not just views. A video with 2,000 views and 50 saves beat one with 20,000 views and none.`,
        checklist: [
          'Start every video on the hook',
          'Plan 3–5 posts per week during a campaign',
          'Make a process video showing your workflow',
          'Create a Spotify Canvas loop',
          'Measure saves and profile visits, not only views',
        ],
        quiz: [
          { q: 'Where should a short video start?', options: ['On a long intro', 'On the hook or best moment', 'With a logo', 'With silence'], answer: 1 },
          { q: 'Which result matters most?', options: ['Views only', 'Saves and profile visits', 'Number of hashtags', 'Video length'], answer: 1 },
        ],
        relatedBoosts: ['visualizer', 'promo-pack'],
        relatedTools: [],
      },
      {
        id: 'playlists-press-email',
        title: 'Playlists, press and your email list',
        minutes: 6,
        summary: 'Reach curators and writers the right way, avoid scams, and build a list you own.',
        body: `## Playlist curators: the golden rule

**Pay for consideration, never for placement.** Legitimate services (and CMG's **curator-pitch** boost) charge for a curator's time to listen and respond — the curator may say no. Services that **guarantee** placements or a number of streams are almost always using bots or fake playlists. Those streams get detected and removed, and can get your tracks taken down and fees charged.

Red flags:

- "Guaranteed 10,000 streams for $50."
- Playlists with huge follower counts but no engagement.
- Curators who ask you to pay them directly for a spot.

## How to pitch curators

- Pitch curators whose playlists genuinely fit your sound. Listen to the playlist first.
- Be brief: who you are, one line on the song, why it fits their list, a link.
- Be upfront that your music uses AI. Many curators accept AI music; some don't. Respect it.
- Thank them whether they add you or not. Relationships beat one-off adds.

## Press and blogs

Small blogs, newsletters and YouTube channels in your niche are more reachable than big publications. Send a short press release with:

- A one-paragraph story (why this song exists).
- How you made it, including AI use.
- Streaming link, cover art and a photo or visual.
- Contact info.

The **promo-pack** boost drafts a press release, a short bio, captions and a pitch email for you to personalize.

## Your email list

Social reach can disappear with an algorithm change; an email list is yours. Start collecting emails from day one:

- Use a pre-save page with email capture (**smartlink-pro**).
- Offer something small: early access, lyric sheets, behind-the-scenes.
- Send a short email for each release and a note between releases. Keep it personal.

Even 100 engaged subscribers who open every email can matter more than thousands of passive followers.

## Track your outreach

Keep a simple sheet: curator/blog, date pitched, response, result. Next release, go back to those who said yes — and those who said "not this one, but maybe next time".

## Timing your outreach

Pitch curators and blogs two to three weeks before release, when the song is ready to share privately, and follow up once on release day with the live link. Don't send repeated follow-ups; one polite reminder is enough.`,
        checklist: [
          'Never pay for guaranteed streams or placements',
          'Pitch only curators whose playlists fit you',
          'Prepare a short press release',
          'Start collecting fan emails',
          'Track every pitch and response',
        ],
        quiz: [
          { q: 'What should you pay curators for?', options: ['Guaranteed placement', 'Consideration (a listen and response)', 'A set number of streams', 'Followers'], answer: 1 },
          { q: 'Why build an email list?', options: ['Stores require it', 'It is an audience you own regardless of algorithms', 'It raises your per-stream rate', 'It replaces metadata'], answer: 1 },
        ],
        relatedBoosts: ['curator-pitch', 'promo-pack', 'smartlink-pro'],
        relatedTools: [],
      },
    ],
  },
  {
    id: 'growing',
    title: 'Growing a career',
    summary: 'Read your data, keep a sustainable cadence, find new income streams and stay safe.',
    icon: 'line-chart',
    lessons: [
      {
        id: 'reading-analytics',
        title: 'Reading your analytics',
        minutes: 6,
        summary: 'Which numbers actually tell you if your music is connecting.',
        body: `## Streams are not the whole story

A big stream count can hide a weak connection (one playlist, lots of skips), while a small count can hide a strong one (fewer listeners who keep coming back). Learn to read the signals underneath.

## The numbers that matter

- **Listeners vs streams.** Streams ÷ listeners shows how often people replay. Rising ratio = people like it enough to come back.
- **Saves.** A save means "I want this again". Save rate (saves ÷ listeners) is one of the strongest signs of a song connecting.
- **Completion / skip rate.** If people skip in the first 30 seconds, your intro may be too long or the song isn't reaching the right audience.
- **Followers gained.** Who decided they want your *next* song too.
- **Sources.** Where streams come from: your profile, playlists (editorial, algorithmic, user), search, other listeners' libraries, or external links. Algorithmic sources (like Release Radar, Discover Weekly, radio) growing is a great sign.
- **Geography and age.** Where your listeners actually are — useful for targeting content and timing posts.

## Where to find them

- **Spotify for Artists**, **Apple Music for Artists**, **YouTube Studio** and **TikTok** analytics give the most detail for each platform.
- **CMG Analytics** combines streams and revenue across stores when you import your distributor reports, so you can see the whole picture per release.

## Turning data into decisions

After every release, ask:

1. Which song had the best save rate? Make more in that direction.
2. Which content drove the most listeners? Make more of it.
3. Where are listeners located? Post when they're awake; consider localized content.
4. Did algorithmic sources pick it up? If yes, keep promoting — momentum compounds.

## Be patient with small numbers

At the start, numbers are small and noisy. Look at trends over several releases rather than single days. The **Career Coach** can read your CMG analytics and suggest what to try next.

## A simple weekly ritual

Every Monday, spend fifteen minutes writing down three numbers for your latest release: listeners, saves and followers gained. Add one sentence about what you posted that week. After a few months, those notes become the clearest guide you have to what works for your music.`,
        checklist: [
          'Track save rate per song',
          'Compare streams per listener over time',
          'Check where streams come from',
          'Write three decisions after every release',
        ],
        quiz: [
          { q: 'Which signal best shows a song is connecting?', options: ['Total streams only', 'Save rate', 'Track length', 'Number of genres'], answer: 1 },
          { q: 'What does a high early skip rate suggest?', options: ['The song is perfect', 'The intro may be too long or the audience is wrong', 'You need more genres', 'Your ISRC is wrong'], answer: 1 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: [],
      },
      {
        id: 'cadence-and-community',
        title: 'Release cadence, community and collaboration',
        minutes: 5,
        summary: 'A sustainable rhythm and real relationships grow careers faster than one big push.',
        body: `## Find a sustainable cadence

For most independent artists, releasing **every 4–8 weeks** keeps algorithms and fans engaged without burning out. Each release gives you a new reason to post, a new Release Radar slot and new data. Faster than that, promotion suffers; much slower, momentum fades.

Plan around your real life: if you can only finish a great song every two months, release every two months and fill the gaps with content (remixes, behind-the-scenes, live versions, lyric videos).

## Build a community, not just an audience

An audience listens; a community participates. Ways to build one:

- **Reply** to comments and messages, especially early on.
- **Share the process** — drafts, prompts, failed experiments. People love being part of the making.
- **Involve fans** — let them vote on a cover, a title or which snippet becomes a single.
- **Create a home** — a Discord, a group chat, a close-friends list or your email list where your most engaged listeners gather.

## Collaborate

Collaborations introduce you to another artist's listeners and can push your creativity:

- Co-write with another AI-music artist whose sound complements yours.
- Feature a vocalist (real singers — with proper credit and splits).
- Swap remixes.
- Collaborate with visual artists for covers and videos.

Always agree on credits and splits before release, and add collaborators as separate artists with correct roles.

## Be a good citizen of the scene

Support other artists: share their releases, add them to your playlists, show up in their comments. Communities around AI music are still forming — the artists who help build them are remembered.

## Ask for a plan

The **Career Coach** can build a 90-day plan around your cadence and goals (the **career-plan** boost goes deeper using your catalog and analytics). Treat it as a starting point and adjust it to your life.

## When momentum stalls

If a few releases in a row underperform, don't speed up. Slow down, look at which past song had the best save rate, and make your next release a deliberate step from that one. Talk to your community about what they want more of; they will usually tell you.`,
        checklist: [
          'Choose a 4–8 week release cadence you can sustain',
          'Reply to comments and messages weekly',
          'Start a home for your core fans',
          'Plan one collaboration this quarter',
        ],
        quiz: [
          { q: 'What cadence works for most independent artists?', options: ['Daily', 'Every 4–8 weeks', 'Once every 3 years', 'Only albums'], answer: 1 },
          { q: 'What should you agree on before releasing a collaboration?', options: ['Nothing', 'Credits and splits', 'Only the cover color', 'The other artist\'s password'], answer: 1 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: ['splits', 'date-planner'],
      },
      {
        id: 'live-sync-merch',
        title: 'Live shows, sync and merch',
        minutes: 6,
        summary: 'Income beyond streaming, and how AI-made music fits into each.',
        body: `## Live and virtual performance

Many AI-music artists assume live is off the table. It isn't — it just looks different:

- **Perform your own vocals or instruments** over your AI-produced backing tracks.
- **DJ sets or live remixing** of your catalog.
- **Livestreams** on TikTok, Twitch or YouTube — show your creation process live, take requests, premiere songs.
- **Audio-visual shows** pairing your music with generative visuals.

Start small: a livestream to 20 people teaches you more than waiting for a big stage.

## Sync licensing

Sync means licensing your music for videos, ads, games, podcasts and film. It can pay far more per use than streaming. What sync clients need:

- **Clean rights** — they will ask whether you own everything. AI music with unclear generator rights is a hard no. Keep your paper trail.
- **Instrumental versions** of your songs.
- **Clear metadata** — mood, tempo, genre.
- **Honesty about AI use** — some clients accept it, some don't; never hide it.

CMG plans a sync marketplace listing for eligible tracks (free to list, with a commission on deals). Until then, music libraries and direct outreach to video creators are good starting points.

## Merch

Merch works when you have a recognizable visual identity and a core of fans. Start simple:

- Print-on-demand shirts or posters with your cover art (make sure you own the artwork's rights).
- Limited items for a release era.
- Digital goods: stems packs for remixers, lyric books, wallpapers.

Don't invest in inventory until you know fans will buy.

## Fan support

Some fans want to support you directly. Membership platforms, tips during livestreams, or exclusive content for supporters can add steady income — especially if you share your process.

## Diversify slowly

You don't need every income stream at once. Add one at a time once your releases are steady, and drop what doesn't work.

## Start with what you already have

Look at your catalog today: which songs have instrumental versions ready, which covers would work on a shirt, which process clips could become a livestream? The fastest new income stream is usually the one that reuses work you've already done.`,
        checklist: [
          'Try one livestream showing your process',
          'Export instrumental versions of your songs',
          'Confirm your rights are clean before pitching sync',
          'Test one simple merch item when fans ask for it',
        ],
        quiz: [
          { q: 'What do sync clients care about most?', options: ['Follower counts', 'Clean, provable rights', 'Explicit lyrics', 'Track length over 10 minutes'], answer: 1 },
          { q: 'When should you invest in merch inventory?', options: ['Before your first release', 'When you know fans will buy', 'Never', 'Only with a label'], answer: 1 },
        ],
        relatedBoosts: ['content-id'],
        relatedTools: [],
      },
      {
        id: 'safety-and-sustainability',
        title: 'Staying safe and staying well',
        minutes: 5,
        summary: 'Avoid the scams that target new artists and build a practice you can keep up for years.',
        body: `## Common scams targeting artists

- **Fake streams and bot promotion** — "guaranteed streams", "viral packages", cheap followers. They risk takedowns and fees. Never buy them.
- **Fake playlist curators** — playlists full of bot followers that charge for placement.
- **Fake label or A&R messages** — "we love your music, just pay a fee to sign". Real labels don't charge you to sign.
- **Phishing** — emails or DMs pretending to be Spotify, your distributor or a store, asking you to log in or "verify". CMG will never ask for your password, seed phrase or private key.
- **Crypto scams** — anyone asking you to send crypto to "unlock" royalties, or to share your wallet's seed phrase. Never share it, with anyone, ever.
- **Rights grabs** — contracts that take ownership of your masters forever for a small fee. Read every contract; ask for help if you don't understand it.

CMG sign-in uses X or your Solana wallet. Signing a sign-in message never moves funds — if a wallet pop-up asks you to approve a *transaction* when you're only signing in, stop.

## Protect your accounts

- Use strong, unique passwords and two-factor authentication on X, email and store accounts.
- Use a hardware wallet or a dedicated wallet for receiving payouts.
- Keep your artist IDs and paper trail backed up.

## Sustainability

Making music can become a pressure machine — chasing numbers, comparing yourself to others, feeling like you must post constantly. Some guardrails:

- **Set a pace you can keep for a year**, not a month.
- **Measure progress against your past self**, not viral outliers.
- **Batch work** (content days, mixing days) so you get real time off.
- **Keep making things just for fun** — not everything needs to be released.
- **Talk to people** — other artists, friends, and professionals if stress or anxiety builds up. Many musicians struggle quietly; you don't have to.

## The long game

Careers are built over years. Steady releases, honest practices and real relationships compound. Every lesson in this Academy is meant to help you still be making music — and enjoying it — five years from now.`,
        checklist: [
          'Turn on two-factor authentication everywhere',
          'Never share passwords, seed phrases or private keys',
          'Reject any paid "guaranteed streams" offer',
          'Set a weekly schedule with real time off',
        ],
        quiz: [
          { q: 'A message says you must pay a fee to sign with a label. What is it most likely?', options: ['A great opportunity', 'A scam', 'A store requirement', 'A royalty payment'], answer: 1 },
          { q: 'When signing in to CMG with a wallet, what should you approve?', options: ['A transaction sending funds', 'Only a sign-in message signature', 'Sharing your seed phrase', 'A token approval'], answer: 1 },
        ],
        relatedBoosts: ['career-plan'],
        relatedTools: [],
      },
    ],
  },
]

export const ACADEMY = {
  title: 'How to become an artist — the AI-music edition',
  modules: MODULES,
}

export function allLessons() {
  return MODULES.flatMap((m) => m.lessons.map((l) => ({ ...l, moduleId: m.id, moduleTitle: m.title })))
}

export function findLesson(id) {
  return allLessons().find((l) => l.id === id) ?? null
}
