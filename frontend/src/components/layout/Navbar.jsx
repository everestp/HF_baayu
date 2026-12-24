
import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LogIn, Menu } from 'lucide-react'

import { WalletMultiButton } from '@solana/wallet-adapter-react-ui'

import Logo from './Logo'
import ThemeToggle from '../../ui/ThemeToggle'
import { ROUTE_META } from './navConfig'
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

  const meta = ROUTE_META[location.pathname]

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

        <Logo className={styles.mobileLogo} />

        {meta && (
          <div className={styles.crumbs}>
            <span className={styles.crumbSection}>{meta.section}</span>
            <span className={styles.crumbSep}>/</span>
            <span className={styles.crumbTitle}>{meta.title}</span>
          </div>
        )}
      </div>

      <div className={styles.right}>
        <ThemeToggle />

        <div className={styles.walletSlot}>
          <WalletMultiButton />
        </div>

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
