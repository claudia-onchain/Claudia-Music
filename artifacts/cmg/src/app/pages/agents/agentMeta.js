import { Bot, Compass, Disc3, Megaphone } from 'lucide-react'

// lucide icon names used by server/agents/definitions.js → components
export const AGENT_ICONS = { 'disc-3': Disc3, megaphone: Megaphone, compass: Compass }
export const agentIcon = (name) => AGENT_ICONS[name] ?? Bot

export const AGENT_FALLBACK = {
  release: { id: 'release', name: 'Claudia · Release', icon: 'disc-3', color: 'blue' },
  campaign: { id: 'campaign', name: 'Claudia · Campaign', icon: 'megaphone', color: 'red' },
  coach: { id: 'coach', name: 'Claudia · Career', icon: 'compass', color: 'lime' },
}

// Friendly, present-tense labels for the live tool timeline.
export const TOOL_LABELS = {
  get_profile: 'Reading your profile',
  list_releases: 'Looking through your catalog',
  get_release: 'Opening the release',
  validate_release: 'Checking store rules',
  get_catalog_options: 'Checking genres, stores and AI options',
  update_release: 'Editing release metadata',
  update_track: 'Editing track details',
  list_tasks: 'Reviewing your tasks',
  create_tasks: 'Adding tasks to your plan',
  update_task: 'Updating a task',
  get_analytics: 'Reading your stats',
  get_boost_catalog: 'Checking boosts and credits',
  academy_lookup: 'Searching the Academy',
  get_lesson: 'Reading an Academy lesson',
  propose_boost: 'Preparing a boost for your approval',
  propose_submit_release: 'Preparing your release for submission',
}
export const toolLabel = (name) => TOOL_LABELS[name] ?? name.replace(/_/g, ' ')

// task.source → readable badge
export function sourceLabel(source) {
  if (!source || source === 'user') return null
  if (source.startsWith('boost:')) return 'Boost'
  return AGENT_FALLBACK[source]?.name ?? source
}

export const ACTION_TITLES = {
  purchase_boost: 'Buy a boost',
  submit_release: 'Submit release',
  agent_submit_release: 'Your agent wants to submit a release',
  agent_purchase_boost: 'Your agent wants to buy a boost',
}
