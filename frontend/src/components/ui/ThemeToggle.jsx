import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import { applyTheme, readTheme, toggleTheme, THEME_EVENT, THEME_STORAGE_KEY } from '../../lib/theme'
import styles from './ThemeToggle.module.css'

export default function ThemeToggle({ className = '' }) {
  const [theme, setTheme] = useState(readTheme)

  // Stay in sync if the theme is changed elsewhere (another toggle or tab)
  useEffect(() => {
    const onChange = (e) => setTheme(e.detail)
    const onStorage = (e) => {
      if (e.key === THEME_STORAGE_KEY && (e.newValue === 'dark' || e.newValue === 'light')) {
        setTheme(applyTheme(e.newValue))
      }
    }
    window.addEventListener(THEME_EVENT, onChange)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(THEME_EVENT, onChange)
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  const isDark = theme === 'dark'
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <button
      type="button"
      className={`${styles.toggle} ${className}`}
      onClick={() => setTheme(toggleTheme())}
      aria-label={label}
      title={label}
      aria-pressed={!isDark}
    >
      <span className={`${styles.icon} ${isDark ? styles.iconOn : styles.iconOff}`}>
        <Moon size={16} />
      </span>
      <span className={`${styles.icon} ${!isDark ? styles.iconOn : styles.iconOff}`}>
        <Sun size={16} />
      </span>
    </button>
  )
}
