import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

const KEY = 'cb-theme'
const ThemeContext = createContext({ theme: 'dark', isDark: true, toggle: () => {}, setTheme: () => {} })

// Mirrors the inline script in index.html (which runs before first paint to avoid a flash).
const readInitial = () => {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* storage blocked */ }
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readInitial)

  // Apply to <html>: data-theme drives the CSS tokens; the "dark" class keeps Tailwind's darkMode:"class" in step.
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-theme', theme)
    root.classList.toggle('dark', theme === 'dark')
  }, [theme])

  const setTheme = useCallback((next) => {
    const root = document.documentElement
    root.classList.add('theme-switching')
    window.setTimeout(() => root.classList.remove('theme-switching'), 350)
    setThemeState(next)
    try { localStorage.setItem(KEY, next) } catch { /* ignore */ }
  }, [])

  const toggle = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme])

  // Follow the OS preference only until the user picks a theme explicitly.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: light)')
    if (!mq) return
    const onChange = (e) => {
      try { if (localStorage.getItem(KEY)) return } catch { /* ignore */ }
      setThemeState(e.matches ? 'light' : 'dark')
    }
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  const value = useMemo(() => ({ theme, isDark: theme === 'dark', toggle, setTheme }), [theme, toggle, setTheme])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
