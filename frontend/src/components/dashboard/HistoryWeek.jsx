import styles from './HistoryWeek.module.css';

export default function HistoryWeek({ history, loading }) {
  if (loading) {
    return (
      <section className={styles.panel} aria-busy="true">
        <div className={styles.header}>
          <div>
            <div className={styles.kicker}>AQI history</div>
            <h3 className={styles.title}>Loading weekly trends…</h3>
          </div>
        </div>
        <div className={styles.grid}>
          {Array.from({ length: 7 }).map((_, i) => (
            <div className={`${styles.card} ${styles.skeletonCard}`} key={i} />
          ))}
        </div>
      </section>
    );
  }
  if (!history?.length) return null;

  return (
    <section className={styles.panel}>
      <div className={styles.header}>
        <div>
          <div className={styles.kicker}>AQI history</div>
          <h3 className={styles.title}>Past 7 days</h3>
        </div>
        <div className={styles.meta}>Average daily trend</div>
      </div>

      <div className={styles.grid}>
        {history.map((item, index) => (
          <article
            className={styles.card}
            key={index}
            style={{ '--day': item.info?.color || '#65746A' }}
          >
            <div className={styles.cardTop}>
              <span className={styles.day}>{item.label}</span>
              <span className={styles.date}>{item.fullLabel}</span>
            </div>

            <div className={styles.aqiBlock}>
              <div className={styles.aqiValue}>
                {item.aqi > 0 ? item.aqi : '--'}
              </div>
              <div className={styles.aqiLabel}>AQI</div>
              <div className={styles.status}>{item.info?.label || 'No Data'}</div>
            </div>

            <div className={styles.sensorGrid}>
              <div className={styles.sensorItem}>
                <span>PM 2.5</span>
                <strong>{item.aqi > 0 ? item.pm25.toFixed(1) : '--'}</strong>
              </div>
              <div className={styles.sensorItem}>
                <span>CO2</span>
                <strong>{item.aqi > 0 ? item.pm10.toFixed(1) : '--'}</strong>
              </div>
              <div className={styles.sensorItem}>
                <span>Temp</span>
                <strong>{item.aqi > 0 ? `${item.temperature.toFixed(1)}°C` : '--'}</strong>
              </div>
              <div className={styles.sensorItem}>
                <span>Humidity</span>
                <strong>{item.aqi > 0 ? `${item.humidity.toFixed(0)}%` : '--'}</strong>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
