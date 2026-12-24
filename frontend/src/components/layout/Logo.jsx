import { Link } from 'react-router-dom'
import styles from './Logo.module.css'

export default function Logo({ compact = false, to = '/', className = '' }) {
  return (
    <Link to={to} className={`${styles.logo} ${className}`} aria-label="BAAYU.XYZ home">
      <img src="/baayu-mark.svg" alt="" className={styles.mark} width="28" height="28" />
      {!compact && (
        <span className={styles.word}>
          BAAYU<span className={styles.tld}>.XYZ</span>
        </span>
      )}
    </Link>
  )
}
