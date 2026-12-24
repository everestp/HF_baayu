import { useNavigate } from 'react-router-dom'
import { Activity, ArrowRight } from 'lucide-react'
import { BRAND_NAME } from '../../lib/brand'
import styles from './Hero.module.css'

export default function Hero() {
  const navigate = useNavigate()

  return (
    <section className={styles.hero}>
      <div className={styles.heroBg} />

      <div className={`${styles.heroContent} fade-up d1`}>
        <h1 className={styles.h1}>
          Every breath,{' '}
          <span className={styles.skyText}>on the record.</span>{' '}
          <span className={styles.dimText}>
            Air quality measured by the neighbourhoods that breathe it.
          </span>
        </h1>

        <p className={styles.heroP}>
          {BRAND_NAME}, from वायु, the word for air, is a community sensor
          network for South Asia. Neighbours host small nodes on rooftops
          and balconies. Readings go live on an open map, and hosts earn
          on Solana for every verified one.
        </p>

        <div className={styles.heroBtns}>
          <button
            className={styles.btnSky}
            onClick={() => navigate('/dashboard')}
          >
            <Activity size={16} />
            See today's air
          </button>

          <button
            className={styles.btnGhost}
            onClick={() => navigate('/map')}
          >
            Find a node near you
            <ArrowRight size={15} />
          </button>

          <button
            className={styles.btnText}
            onClick={() => navigate('/tokenization')}
          >
            Host a node and earn
          </button>
        </div>

        <dl className={styles.heroFacts}>
          <div>
            <dt>Network</dt>
            <dd>Community-powered</dd>
          </div>

          <div>
            <dt>Rewards</dt>
            <dd>Solana-based</dd>
          </div>

          <div>
            <dt>Data</dt>
            <dd>Open map · REST API</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}