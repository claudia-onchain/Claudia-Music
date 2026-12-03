const KEY = 'sa-theme'

export function getThemePref() {
  try {
    return localStorage.getItem(KEY) || 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(pref = getThemePref()) {
  const root = document.documentElement
  if (pref === 'light' || pref === 'dark') root.setAttribute('data-theme', pref)
  else root.removeAttribute('data-theme')
}

export function setThemePref(pref) {
  try {
    localStorage.setItem(KEY, pref)
  } catch {}
  applyTheme(pref)
}
