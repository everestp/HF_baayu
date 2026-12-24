import { MapPin, Cigarette, HeartPulse, Radio } from 'lucide-react'
import { cigarettesPerDay } from '../../lib/aqi'
import { getOneLineAdvice } from '../../utils/health/healthAdvice'
import styles from './AQIHeroCard.module.css'

const SCALE = [
  { limit: 50, color: '#55D6A0', label: 'Good' },
  { limit: 100, color: '#F2C94C', label: 'Moderate' },
  { limit: 150, color: '#F2994A', label: 'USG' },
  { limit: 200, color: '#F07167', label: 'Unhealthy' },
  { limit: 300, color: '#C58AF0', label: 'Very' },
]

export default function AQIHeroCard({ cityName, nodeId, aqi, info, pm25, loading, sensorData }) {

  // 1. Get cigarette count
  const cigs = cigarettesPerDay(pm25 || 0);

  // 2. Define a safe color or fallback
  const themeColor = info?.color || '#55D6A0';

  if (loading) { /* ... keep loading state ... */ }

  if (!aqi && aqi !== 0) {
    return (
      <div className={`${styles.card} ${styles.cardEmpty}`}>
        <div className={styles.emptyIcon}><Radio size={20} /></div>
        <div className={styles.emptyTitle}>No node selected</div>
        <div className={styles.emptyState}>Select a demo node to see its sample readings</div>
      </div>
    )
  }

  // Marker position on the 0–300 scale bar (presentation only)
  const markerPct = Math.max(0, Math.min(100, (Number(aqi) / 300) * 100))

  return (
    <div className={styles.card} style={{ '--aqi': themeColor }}>
      <div className={styles.top}>
        <div className={styles.nodeMeta}>
          <span className={styles.cityLabel}>
            <MapPin size={14} />
            {cityName}
          </span>
          {nodeId && <span className={styles.nodeId}>{nodeId}</span>}
        </div>

        <div className={styles.readout}>
          {/* Big AQI Number colored by level */}
          <div className={styles.bigNum}>{aqi}</div>
          <div className={styles.readoutMeta}>
            <div className={styles.statusLabel}>{info?.label || 'Monitoring'}</div>
            <div className={styles.unit}>AQI · US EPA standard</div>
          </div>
        </div>

        {/* Visual scale indicator */}
        <div className={styles.scaleWrap}>
          <div className={styles.scale}>
            {SCALE.map((seg, i) => {
              // Highlights segments up to the current AQI level
              const isActive = i === 0 ? aqi <= 50 : aqi > [0, 50, 100, 150, 200][i];
              return (
                <div
                  key={seg.limit}
                  className={styles.scaleSegment}
                  style={{ background: seg.color, opacity: isActive ? 1 : 0.16 }}
                />
              );
            })}
          </div>
          <span className={styles.scaleMarker} style={{ left: `${markerPct}%` }} />
          <div className={styles.scaleTicks}>
            <span>0</span><span>50</span><span>100</span><span>150</span><span>200</span><span>300+</span>
          </div>
        </div>
      </div>

      <div className={styles.insights}>
        {/* Health impact */}
        <div className={styles.cigRow}>
          <span className={styles.cigIcon}><Cigarette size={16} /></span>
          <span className={styles.cigText}>
            Equivalent to smoking <strong>{cigs}</strong> cigarettes/day
          </span>
        </div>

        {/* Real-time health advice */}
        <div className={styles.healthTip}>
          <span className={styles.cigIcon}><HeartPulse size={16} /></span>
          <span>
            <strong>Advice</strong>
            <span className={styles.adviceText}>{getOneLineAdvice(sensorData)}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
