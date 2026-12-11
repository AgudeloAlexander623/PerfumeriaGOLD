import { useEffect, useState } from 'react'

const STORAGE_KEY = 'pg_theme'

export function useTheme() {
  const [isLight, setIsLight] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'light'
    } catch {
      return false
    }
  })

  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', isLight)
    try {
      localStorage.setItem(STORAGE_KEY, isLight ? 'light' : 'dark')
    } catch {
      /* ignore storage errors */
    }
  }, [isLight])

  return { isLight, toggle: () => setIsLight((v) => !v) }
}
