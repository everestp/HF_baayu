import { Link, useLocation } from 'react-router-dom'
import { PanelLeftClose, PanelLeftOpen, X } from 'lucide-react'
import Logo from './Logo'
import { NAV_GROUPS, isItemActive } from './navConfig'
import styles from './Sidebar.module.css'

export default function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile }) {
  const { pathname } = useLocation()

  return (
    <>
      <div
        className={`${styles.scrim} ${mobileOpen ? styles.scrimOpen : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />

      <aside
        className={`${styles.sidebar} ${collapsed ? styles.collapsed : ''} ${mobileOpen ? styles.mobileOpen : ''}`}
        aria-label="Primary"
      >
        <div className={styles.brandRow}>
          <Logo compact={collapsed} />
          <button
            type="button"
            className={styles.mobileClose}
            onClick={onCloseMobile}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className={styles.nav}>
          {NAV_GROUPS.map((group) => (
            <div className={styles.group} key={group.label}>
              <div className={styles.groupLabel}>{group.label}</div>
              <ul className={styles.list}>
                {group.items.map((item) => {
                  const Icon = item.icon
                  const active = isItemActive(item, pathname)
                  return (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        className={`${styles.item} ${active ? styles.active : ''}`}
                        aria-current={active ? 'page' : undefined}
                        title={collapsed ? item.label : undefined}
                      >
                        <Icon size={17} strokeWidth={1.75} className={styles.icon} />
                        <span className={styles.label}>{item.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className={styles.footer}>
          <div className={styles.networkCard}>
            <span className={styles.netDot} />
            <div className={styles.netText}>
              <span className={styles.netTitle}>Solana Devnet</span>
              <span className={styles.netSub}>Wallet network</span>
            </div>
          </div>

          <button
            type="button"
            className={styles.collapseBtn}
            onClick={onToggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            <span className={styles.label}>Collapse</span>
          </button>
        </div>
      </aside>
    </>
  )
}
