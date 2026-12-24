import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import ThemeToggle from '../../ui/ThemeToggle'
import Footer from './Footer'
import Sidebar from './Sidebar'
import MobileTabBar from './MobileTabBar'
import { ROUTE_META } from './navConfig'
import { BRAND_NAME } from '../../lib/brand'
import styles from './Layout.module.css'

const COLLAPSE_KEY = 'baayu-sidebar-collapsed'
const BARE_ROUTES = new Set(['/login', '/signup'])

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1'
  } catch {
    return false
  }
}

export default function Layout({ children }) {
  const location = useLocation()
  const { pathname } = location
  const hideFooter = pathname === '/map'
  const isBare = BARE_ROUTES.has(pathname)
  const isFullBleed = pathname === '/map'

  const [collapsed, setCollapsed] = useState(readCollapsed)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    setMobileOpen(false)
  }, [location])

  useEffect(() => {
    const meta = ROUTE_META[pathname]
    document.title = meta && pathname !== '/'
      ? `${meta.title} · ${BRAND_NAME}`
      : `${BRAND_NAME} — Decentralized Environmental Intelligence`
  }, [pathname])

  useEffect(() => {
    if (!mobileOpen) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setMobileOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      try { window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0') } catch { /* storage unavailable */ }
      return next
    })
  }

  if (isBare) {
    return (
      <main className={styles.bare}>
        <ThemeToggle className={styles.bareToggle} />
        {children}
      </main>
    )
  }

  return (
    <div className={`${styles.shell} ${collapsed ? styles.shellCollapsed : ''}`}>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className={styles.main}>
        <Navbar onOpenMenu={() => setMobileOpen(true)} />
        <main className={`${styles.content} ${isFullBleed ? styles.fullBleed : ''}`}>
          <div key={pathname} className={styles.routeFade}>
            {children}
          </div>
        </main>
        {!hideFooter && <Footer />}
      </div>

      <MobileTabBar onOpenMenu={() => setMobileOpen(true)} />
    </div>
  )
}
