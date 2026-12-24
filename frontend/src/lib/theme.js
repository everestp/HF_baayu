// Presentation-only colour theme handling for BAAYU.XYZ.
// Dark is the default; the user's choice is remembered in localStorage.
// index.html applies the stored theme before first paint to avoid a flash.

export const THEME_STORAGE_KEY = 'baayu-theme'
export const THEME_EVENT = 'baayu-theme-change'
export const THEMES = ['dark', 'light']

const THEME_COLORS = { dark: '#080D0C', light: '#F5F7F3' }

export function readTheme() {
  if (typeof document === 'undefined') return 'dark'
  const current = document.documentElement.dataset.theme
  if (THEMES.includes(current)) return current
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (THEMES.includes(stored)) return stored
  } catch { /* storage unavailable */ }
  return 'dark'
}

export function applyTheme(theme) {
  const next = THEMES.includes(theme) ? theme : 'dark'
  const root = document.documentElement
  // Brief colour cross-fade while switching (disabled by reduced-motion CSS)
  root.classList.add('theme-switching')
  window.clearTimeout(applyTheme._t)
  applyTheme._t = window.setTimeout(() => root.classList.remove('theme-switching'), 320)
  root.dataset.theme = next
  root.style.colorScheme = next

  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLORS[next])

  try { window.localStorage.setItem(THEME_STORAGE_KEY, next) } catch { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: next }))
  return next
}

export function toggleTheme() {
  return applyTheme(readTheme() === 'dark' ? 'light' : 'dark')
}
