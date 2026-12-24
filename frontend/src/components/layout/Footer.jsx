import { Link } from 'react-router-dom'
import Logo from './Logo'
import {BRAND_NAME} from '../../lib/constants'
import styles from './Footer.module.css'

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo />
            <p>
              Decentralized environmental intelligence. Community-operated air-quality devices,
              live data, and on-chain incentives.
            </p>
          </div>

          <div className={styles.col}>
            <h4>Product</h4>
            <ul>
              <li><Link to="/dashboard">Live Dashboard</Link></li>
              <li><Link to="/map">Network Map</Link></li>
              <li><Link to="/product">Devices</Link></li>
              <li><Link to="/docs">API Docs</Link></li>
            </ul>
          </div>

          <div className={styles.col}>
            <h4>Operator</h4>
            <ul>
              <li><Link to="/login">Login</Link></li>
              <li><Link to="/signup">Sign Up</Link></li>
              <li><Link to="/tokenization">Node &amp; Rewards</Link></li>
              <li><Link to="/api-keys">API Keys</Link></li>
            </ul>
          </div>

          <div className={styles.col}>
            <h4>Company</h4>
            <ul>
              <li><Link to="/about">About</Link></li>
              <li><Link to="/contact">Contact</Link></li>
              <li><a href="https://twitter.com/breezonetwork" target="_blank" rel="noreferrer">Twitter / X</a></li>
            </ul>
          </div>
        </div>

        <div className={styles.bottom}>
          <p>© 2025 {BRAND_NAME}. All rights reserved.</p>
          <p className={styles.built}>Built on Solana</p>
        </div>
      </div>
    </footer>
  )
}
