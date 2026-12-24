import styles from './UI.module.css'

export function Button({ variant = 'sky', children, onClick, className = '' }) {
  return (
    <button
      className={`${styles.btn} ${styles[`btn_${variant}`] || ''} ${className}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function Chip({ children }) {
  return <div className={styles.chip}><span className={styles.pulseDot} />{children}</div>
}

export function LivePill({ label = 'Live' }) {
  return <span className={styles.livePill}><span className={styles.pulseDot} />{label}</span>
}

export function SectionLabel({ children }) {
  return <p className={styles.sectionLabel}>{children}</p>
}

export function SectionTitle({ children, center = false }) {
  return (
    <h2 className={`${styles.sectionTitle} ${center ? styles.center : ''}`}>
      {children}
    </h2>
  )
}

export function SectionSubtitle({ children, center = false }) {
  return (
    <p className={`${styles.sectionSub} ${center ? styles.center : ''}`}>
      {children}
    </p>
  )
}

export function RevealWrapper({ children, visible, className = '' }) {
  return (
    <div className={`${styles.reveal} ${visible ? styles.visible : ''} ${className}`}>
      {children}
    </div>
  )
}

export function MonoTag({ children, color = 'sky' }) {
  return <span className={`${styles.monoTag} ${styles[`tag_${color}`] || ''}`}>{children}</span>
}

export function SolanaTag() {
  return <span className={styles.solanaBadge}>Built on Solana</span>
}

// Shared page heading used across application pages.
export function PageHeader({ kicker, title, description, actions, meta }) {
  return (
    <header className={styles.pageHeader}>
      <div className={styles.pageHeaderText}>
        {kicker && <p className={styles.pageKicker}>{kicker}</p>}
        <h1 className={styles.pageTitle}>{title}</h1>
        {description && <p className={styles.pageDesc}>{description}</p>}
        {meta && <div className={styles.pageMeta}>{meta}</div>}
      </div>
      {actions && <div className={styles.pageActions}>{actions}</div>}
    </header>
  )
}

export function Skeleton({ height = 16, width = '100%', radius = 6, className = '' }) {
  return (
    <span
      className={`${styles.skeleton} ${className}`}
      style={{ height, width, borderRadius: radius }}
      aria-hidden="true"
    />
  )
}

export function EmptyState({ icon, title, children, actions }) {
  return (
    <div className={styles.empty}>
      {icon && <div className={styles.emptyIcon}>{icon}</div>}
      <div className={styles.emptyTitle}>{title}</div>
      {children && <div className={styles.emptyText}>{children}</div>}
      {actions && <div className={styles.emptyActions}>{actions}</div>}
    </div>
  )
}
