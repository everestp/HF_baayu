import { Link, useLocation } from 'react-router-dom'
import { MoreHorizontal } from 'lucide-react'
import { MOBILE_TABS, isItemActive } from './navConfig'
import styles from './MobileTabBar.module.css'

export default function MobileTabBar({ onOpenMenu }) {
  const { pathname } = useLocation()

  return (
    <nav className={styles.bar} aria-label="Quick navigation">
      {MOBILE_TABS.map((tab) => {
        const Icon = tab.icon
        const active = isItemActive(tab, pathname)
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={`${styles.tab} ${active ? styles.active : ''}`}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={20} strokeWidth={1.75} />
            <span>{tab.label}</span>
          </Link>
        )
      })}
      <button type="button" className={styles.tab} onClick={onOpenMenu}>
        <MoreHorizontal size={20} strokeWidth={1.75} />
        <span>More</span>
      </button>
    </nav>
  )
}
