import { useEffect, useState } from 'react'

/**
 * Display settings, saved in localStorage and applied as data attributes on
 * <html> (data-theme, data-font-size), which App.css styles against.
 *
 * The inline script in index.html applies the saved settings before the page
 * first paints, so there is no flash of the wrong theme or size. Keep the
 * storage key and values in step with that script.
 */

export type Theme = 'dark' | 'light'
export type FontSize = 'small' | 'large'

export interface Settings {
  theme: Theme
  fontSize: FontSize
}

const STORAGE_KEY = 'arc-loot-helper:settings'

/** Current settings, as the index.html script applied them. */
function readApplied(): Settings {
  const { theme, fontSize } = document.documentElement.dataset
  return {
    theme: theme === 'light' ? 'light' : 'dark',
    fontSize: fontSize === 'large' ? 'large' : 'small',
  }
}

/** The page background of each theme (--bg in App.css), for the browser and app bar. */
const THEME_COLORS: Record<Theme, string> = { dark: '#111317', light: '#f4f5f7' }

function apply(settings: Settings) {
  const root = document.documentElement
  root.dataset.theme = settings.theme
  root.dataset.fontSize = settings.fontSize
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[settings.theme])
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Storage can be unavailable (e.g. blocked); settings then last for this visit only.
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(readApplied)

  useEffect(() => apply(settings), [settings])

  const update = (change: Partial<Settings>) => setSettings((prev) => ({ ...prev, ...change }))

  return [settings, update] as const
}
