
import { useScrollReveal } from '../../hooks/useScrollReveal'
import {
  RevealWrapper,
  SectionLabel,
  SectionTitle,
  SectionSubtitle,
  MonoTag,
} from '../../ui/UI'
import { Radio, Workflow, Coins } from 'lucide-react'
import { BRAND_SHORT } from '../../lib/brand'
import styles from './DepinSection.module.css'

const ICONS = {
  Sensor: Radio,
  Data: Workflow,
  Token: Coins,
}

const LAYERS = [
  {
    step: 'LAYER 01 · DEVICE',
    icon: 'Sensor',
    title: 'IoT Sensor Nodes',
    desc: 'BAAYU devices combine ESP32, fine particle, DHT22, CO2, BMP180, and GPS modules for hyperlocal air monitoring.',
    tags: ['Fine particle', 'DHT22', 'CO2', 'BMP180', 'GPS'],
  },
  {
    step: 'LAYER 02 · DATA',
    icon: 'Data',
    title: 'Real-Time Data Pipeline',
    desc: 'Sensor data is aggregated, validated, and structured in real time. Visualized on an interactive dashboard and accessible via REST API to developers, researchers, and policymakers.',
    tags: ['LIVE FEED', 'REST API', 'STREET-LEVEL', 'OPEN DATA'],
  },
  {
    step: 'LAYER 03 · INCENTIVE',
    icon: 'Token',
    title: 'Token Rewards on Solana',
    desc: 'Contributors earn tokens for hosting nodes. Rewards can scale with uptime, data quality, and network coverage.',
    tags: ['SOLANA', 'TOKEN', 'DEPIN', 'ON-CHAIN'],
  },
]

export default function DepinSection() {
  const { ref, visible } = useScrollReveal()

  return (
    <section className={styles.section} id="depin">
      <div className={styles.sectionHeader}>
        <SectionLabel>
          Decentralized Physical Infrastructure
        </SectionLabel>

        <SectionTitle center>
          How the {BRAND_SHORT} network works.
        </SectionTitle>

        <SectionSubtitle center>
          Three interlocking layers - devices, data, and decentralized
          incentives - creating a self-sustaining environmental
          intelligence network.
        </SectionSubtitle>
      </div>

      <RevealWrapper visible={visible}>
        <div ref={ref} className={styles.layerGrid}>
          {LAYERS.map((layer) => {
            const Icon = ICONS[layer.icon]

            return (
              <div className={styles.layerCard} key={layer.step}>
                <div className={styles.layerTop}>
                  <span className={styles.layerIcon}>
                    <Icon size={18} strokeWidth={1.75} />
                  </span>

                  <div className={styles.layerStep}>
                    {layer.step}
                  </div>
                </div>

                <h3 className={styles.layerTitle}>
                  {layer.title}
                </h3>

                <p className={styles.layerDesc}>
                  {layer.desc}
                </p>

                <div className={styles.layerTags}>
                  {layer.tags.map((tag) => (
                    <MonoTag key={tag}>{tag}</MonoTag>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </RevealWrapper>
    </section>
  )
}
