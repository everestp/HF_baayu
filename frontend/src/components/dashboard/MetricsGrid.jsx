import { Wind, Thermometer, Droplets, Gauge, Activity } from 'lucide-react'
import styles from './MetricsGrid.module.css'

const CONFIG = [
  { key: 'pm25', label: 'PM 2.5', unit: 'µg/m³', color: '#B8F36B', max: 150, icon: <Wind size={16} /> },
  { key: 'temperature', label: 'Temperature', unit: '°C', color: '#F2994A', max: 50, icon: <Thermometer size={16} /> },
  { key: 'humidity', label: 'Humidity', unit: '%', color: '#7CC4F2', max: 100, icon: <Droplets size={16} /> },
  { key: 'mq135', label: 'CO2', unit: 'ppm', color: '#55D6A0', max: 1000, icon: <Gauge size={16} /> },
]

export default function MetricsGrid({ telemetry, status }) {
  if (!telemetry) {
    return (
      <div className={`${styles.panel} ${styles.panelEmpty}`}>
        <Activity size={18} />
        <span>Telemetry appears here once a node is selected.</span>
      </div>
    );
  }

  const online = status === 'online'

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div>
          <span className={styles.panelTitle}>Real-time telemetry</span>
          <span className={styles.panelSub}>Live sensor readings from the selected node</span>
        </div>
        <div className={`${styles.statusBadge} ${online ? styles.online : styles.offline}`}>
          <span className={styles.statusDot} />
          {status}
        </div>
      </div>

      <div className={styles.grid}>
        {CONFIG.map((m) => {
          const val = telemetry[m.key];
          const pct = Math.min(100, (val / m.max) * 100);

          return (
            <div className={styles.card} key={m.key} style={{ '--metric': m.color }}>
              <div className={styles.cardTop}>
                <span className={styles.icon}>{m.icon}</span>
                <span className={styles.label}>{m.label}</span>
              </div>
              <div className={styles.valueRow}>
                <span className={styles.valueText}>{val?.toFixed(1) || '0.0'}</span>
                <span className={styles.unitText}>{m.unit}</span>
              </div>
              <div className={styles.barWrap}>
                <div className={styles.barFill} style={{ width: `${pct}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  )
}
