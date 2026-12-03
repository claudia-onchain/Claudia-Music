export const GENRES = [
  'Alternative', 'Ambient', 'Blues', "Children's Music", 'Classical', 'Country', 'Dance', 'Electronic',
  'Experimental', 'Folk', 'Funk', 'Hip Hop/Rap', 'Holiday', 'House', 'Indie Pop', 'Indie Rock', 'Jazz',
  'K-Pop', 'Latin', 'Lo-Fi', 'Metal', 'New Age', 'Pop', 'Punk', 'R&B/Soul', 'Reggae', 'Reggaeton',
  'Rock', 'Singer/Songwriter', 'Soundtrack', 'Spoken Word', 'Techno', 'Trap', 'World', 'Afrobeats', 'Drill',
  'Phonk', 'Drum & Bass', 'Gospel', 'Instrumental',
]

export const LANGUAGES = [
  'English', 'Spanish', 'Portuguese', 'French', 'German', 'Italian', 'Japanese', 'Korean', 'Mandarin Chinese',
  'Cantonese', 'Hindi', 'Arabic', 'Turkish', 'Russian', 'Dutch', 'Swedish', 'Polish', 'Indonesian', 'Tagalog',
  'Yoruba', 'Swahili', 'Vietnamese', 'Thai', 'Other',
]

// Store list. `aiReach` is a plain-language note on how each store currently treats AI music
// (see docs/research/launch-research.md). Defaults avoid stores known to exclude AI content.
export const PLATFORMS = [
  { id: 'spotify', name: 'Spotify', group: 'Streaming', default: true, aiReach: 'Accepts with DDEX AI disclosure; spam filter and impersonation policy apply.' },
  { id: 'apple', name: 'Apple Music / iTunes', group: 'Streaming', default: true, aiReach: 'Accepts with Transparency Tags (track, composition, artwork).' },
  { id: 'amazon', name: 'Amazon Music', group: 'Streaming', default: true, aiReach: 'Some partners exclude AI content from Amazon.' },
  { id: 'youtube_music', name: 'YouTube Music', group: 'Streaming', default: true, aiReach: 'Synthetic-content disclosure; Content ID needs human contribution.' },
  { id: 'deezer', name: 'Deezer', group: 'Streaming', default: true, aiReach: 'Fully AI tracks are tagged and excluded from recommendations and editorial playlists.' },
  { id: 'tidal', name: 'TIDAL', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'pandora', name: 'Pandora', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'soundcloud', name: 'SoundCloud', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'audiomack', name: 'Audiomack', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'anghami', name: 'Anghami', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'boomplay', name: 'Boomplay', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'jiosaavn', name: 'JioSaavn', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'netease', name: 'NetEase Cloud Music', group: 'Streaming', default: false, aiReach: 'Partner dependent.' },
  { id: 'tencent', name: 'Tencent (QQ, Kugou, Kuwo)', group: 'Streaming', default: false, aiReach: 'Partner dependent.' },
  { id: 'kkbox', name: 'KKBOX', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'awa', name: 'AWA', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'line_music', name: 'LINE Music', group: 'Streaming', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'qobuz', name: 'Qobuz', group: 'Streaming', default: false, aiReach: 'Several partners exclude AI content from Qobuz.' },
  { id: '7digital', name: '7digital', group: 'Download', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'tiktok', name: 'TikTok & CapCut', group: 'Social', default: true, aiReach: 'AI labeling required; some partners exclude AI.' },
  { id: 'meta', name: 'Instagram & Facebook', group: 'Social', default: false, aiReach: 'Many partners exclude AI content from Meta libraries.' },
  { id: 'snapchat', name: 'Snapchat', group: 'Social', default: true, aiReach: 'Accepts with disclosure.' },
  { id: 'shazam', name: 'Shazam', group: 'Recognition', default: true, aiReach: 'Recognition only.' },
  { id: 'peloton', name: 'Peloton', group: 'Fitness', default: false, aiReach: 'Curated; partner dependent.' },
  { id: 'beatport', name: 'Beatport', group: 'Download', default: false, aiReach: 'Electronic genres only; curated.' },
]

export const AI_TOOLS = ['Suno', 'Udio', 'ElevenLabs Music', 'Stable Audio', 'AIVA', 'Boomy', 'Soundraw', 'Mubert', 'Riffusion', 'BandLab SongStarter', 'Google Lyria', 'Other']

// Elements of a recording that can involve AI. Mirrors the DDEX AI-disclosure areas and
// Apple Music Transparency Tags (track, composition, artwork).
export const AI_ELEMENTS = [
  { id: 'vocals', label: 'Vocals' },
  { id: 'instrumentation', label: 'Instrumentation / production' },
  { id: 'composition', label: 'Composition (melody, harmony)' },
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'mixing_mastering', label: 'Mixing / mastering' },
]

export const AI_LEVELS = [
  { id: 'fully_generated', label: 'Fully AI-generated', help: 'The whole recording came out of an AI tool with only prompts from you.' },
  { id: 'ai_assisted', label: 'AI-assisted', help: 'AI made part of it; you wrote, performed, edited or arranged meaningful parts.' },
  { id: 'human_with_ai_tools', label: 'Human-made with AI tools', help: 'You made it; AI was used for things like stems, mastering or effects.' },
]
