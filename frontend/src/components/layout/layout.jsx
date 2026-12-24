
import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  ChevronDown,
  LogIn,
  Menu,
} from 'lucide-react'

import styles from './Navbar.module.css'

export default function Navbar({ onOpenMenu }) {
  const [scrolled, setScrolled] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)

    window.addEventListener('scroll', onScroll)
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <header className={`${styles.bar} ${scrolled ? styles.scrolled : ''}`}>
      <div className={styles.left}>
        <button
          type="button"
          className={styles.menuBtn}
          onClick={onOpenMenu}
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>

        <div className={styles.crumbs}>
          <span className={styles.crumbTitle}>
            {location.pathname === '/'
              ? 'Home'
              : location.pathname.split('/').filter(Boolean).pop()}
          </span>
        </div>
      </div>

      <div className={styles.right}>
        <button
          className={styles.ctaBtn}
          onClick={() => navigate('/login')}
          type="button"
        >
          <LogIn size={15} />
          <span>Login</span>
        </button>
      </div>
    </header>
  )
}
