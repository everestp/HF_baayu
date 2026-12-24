import { useScrollReveal } from '../../hooks/useScrollReveal'
import { RevealWrapper, SectionLabel, SectionTitle, SectionSubtitle } from '../ui/UI'
import { Radio, Workflow, BarChart3, Coins } from 'lucide-react'
import { TOKEN_SYMBOL } from '../../lib/brand'
import styles from './HowItWorks.module.css'

const ICONS = { Sensor: Radio, Data: Workflow, AQI: BarChart3, Token: Coins }

const STEPS = [
  {
    num: '01',
    icon: 'Sensor',
    title: 'Deploy & Monitor',
    desc: 'Install BAAYU devices built around Fine particle, DHT22, CO2, BMP180, and GPS modules for continuous local air monitoring.',
  },
  {
    num: '02',
    icon: 'Data',
    title: 'Transmit & Process',
    desc: 'Each ESP32 streams validated device telemetry to the BAAYU pipeline, where readings are normalized for the dashboard.',
  },
  {
    num: '03',
    icon: 'AQI',
    title: 'Analyze & Visualize',
    desc: 'Fine particle readings are converted into AQI, combined with temperature, humidity, atmospheric pressure, and GPS context, then shown city by city.',
  },
  {
    num: '04',
    icon: 'Token',
    title: 'Earn & Expand',
    desc: `Operators earn $${TOKEN_SYMBOL} on Solana for verified uptime and coverage.`,
  },
]

export default function HowItWorks() {
  const { ref, visible } = useScrollReveal()

  return (
    <section className={styles.section}>
      <div ref={ref}>
        <RevealWrapper visible={visible}>
          <div className={styles.header}>
            <SectionLabel>How It Works</SectionLabel>
            <SectionTitle>Four layers, one network.</SectionTitle>
            <SectionSubtitle>
              From rooftop hardware to token rewards on-chain, this is the complete BAAYU loop.
            </SectionSubtitle>
          </div>

          <div className={styles.stepsGrid}>
            {STEPS.map((step) => {
              const Icon = ICONS[step.icon]
              return (
              <div className={styles.stepCard} key={step.num}>
                <div className={styles.stepHead}>
                  <div className={styles.stepIcon}><Icon size={18} strokeWidth={1.75} /></div>
                  <span className={styles.stepNum}>{step.num}</span>
                </div>
                <h3 className={styles.stepTitle}>{step.title}</h3>
                <p className={styles.stepDesc}>{step.desc}</p>
              </div>
              )
            })}
          </div>
        </RevealWrapper>
      </div>
    </section>
  )
}
