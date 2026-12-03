import { config } from '../config.js'

let impl
export async function storage() {
  if (!impl) {
    if (config.isProd && !config.storage.replit) {
      throw new Error('App Storage is not configured (create a bucket in the Replit App Storage pane)')
    }
    impl = config.storage.replit
      ? (await import('./replit.js')).replitStorage
      : (await import('./local.js')).localStorage
  }
  return impl
}
