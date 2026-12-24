import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMultiCityAQI } from '../../../../../../HF_baayu/frontend/src/hooks/useAirQuality'
import { getActiveDeviceCityKeys } from '../../../../../../HF_baayu/frontend/src/lib/tokenizationApi'
import { LivePill } from '../../../../../../HF_baayu/frontend/src/components/ui/UI'
import { Activity, ArrowRight } from 'lucide-react'
import { BRAND_NAME, BRAND_SHORT } from '../../../../../../HF_baayu/frontend/src/lib/brand'
import { THEME_EVENT } from '../../../../../../HF_baayu/frontend/src/lib/theme'
import styles from './Hero.module.css'

const CITY_LABELS = { ktm: 'Kathmandu', patan: 'Patan', del: 'Delhi' }

const cityLabel = (key) => (key ? CITY_LABELS[key] ?? key.toUpperCase() : '—')

const fmt = (v, digits = 0) =>
  typeof v === 'number' && Number.isFinite(v) ? v.toFixed(digits) : '—'

/* One city reading: status on top, big number, place name underneath. */
function AQICell({ cityKey, data }) {
  const info = data?.info
  const tone = info ? info.color : 'var(--t3)'

  return (
    <div className={styles.cityCell}>
      <span className={styles.aqiPill} style={{ '--c': tone }}>
        {info ? info.label.split(' ')[0] : 'Listening'}
      </span>
      <div className={styles.cityAQI} style={{ '--c': tone }}>
        {data ? data.aqi : '··'}
      </div>
      <div className={styles.cityName}>{cityLabel(cityKey)}</div>
    </div>
  )
}

/*
 * Wind drifting over a hill ridge, with a node pinned on the ridge for
 * every active city. Each node sends out a rising signal ring.
 * Colour comes from the theme's --canvas-ink, same as before.
 */
function NetworkCanvas({ labels }) {
  const canvasRef = useRef(null)
  const labelsRef = useRef(labels)
  labelsRef.current = labels

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let raf
    let tick = 0
    let w = 0
    let h = 0
    let gusts = []

    const ridgeY = (x) => {
      const t = x / (w || 1)
      return (
        h * 0.72 -
        Math.sin(t * Math.PI * 2.2 + 0.6) * h * 0.07 -
        Math.sin(t * Math.PI * 5.3 + 1.7) * h * 0.035 -
        Math.max(0, Math.sin(t * Math.PI * 1.1)) * h * 0.13
      )
    }

    const newGust = (x) => ({
      x,
      y: h * (0.14 + Math.random() * 0.4),
      len: 18 + Math.random() * 46,
      speed: 0.35 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
    })

    function draw() {
      const ink =
        getComputedStyle(document.documentElement).getPropertyValue('--canvas-ink').trim() ||
        '184,243,107'
      ctx.clearRect(0, 0, w, h)

      // Wind streams
      ctx.lineCap = 'round'
      ctx.lineWidth = 1.2
      ctx.strokeStyle = `rgba(${ink},0.16)`
      gusts.forEach((g, i) => {
        const sway = Math.sin(tick * 0.02 + g.phase) * 6
        ctx.beginPath()
        for (let s = 0; s <= g.len; s += 4) {
          const px = g.x - s
          const py = g.y + sway + Math.sin((px + tick) * 0.03 + g.phase) * 3
          if (s === 0) ctx.moveTo(px, py)
          else ctx.lineTo(px, py)
        }
        ctx.stroke()
        if (!reduceMotion) {
          g.x += g.speed
          if (g.x - g.len > w) gusts[i] = newGust(-10)
        }
      })

      // Hill ridge
      ctx.beginPath()
      ctx.moveTo(0, h)
      for (let x = 0; x <= w; x += 4) ctx.lineTo(x, ridgeY(x))
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fillStyle = `rgba(${ink},0.06)`
      ctx.fill()

      ctx.beginPath()
      for (let x = 0; x <= w; x += 4) {
        if (x === 0) ctx.moveTo(x, ridgeY(x))
        else ctx.lineTo(x, ridgeY(x))
      }
      ctx.strokeStyle = `rgba(${ink},0.35)`
      ctx.lineWidth = 1.5
      ctx.stroke()

      // Nodes on the ridge
      // labels: [{ name, aqi }]
      const names = labelsRef.current.length ? labelsRef.current : [{ name: 'Node' }]
      ctx.font = '500 9px Geist Mono, monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      names.forEach(({ name, aqi }, i) => {
        const x = w * ((i + 1) / (names.length + 1))
        const y = ridgeY(x)
        const pulse = reduceMotion ? 0.5 : (tick * 0.012 + i * 0.33) % 1

        ctx.beginPath()
        ctx.arc(x, y - 20, 4 + pulse * 24, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(${ink},${(0.5 * (1 - pulse)).toFixed(3)})`
        ctx.lineWidth = 1
        ctx.stroke()

        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x, y - 17)
        ctx.strokeStyle = `rgba(${ink},0.5)`
        ctx.stroke()

        ctx.beginPath()
        ctx.arc(x, y - 20, 3.5, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${ink},0.9)`
        ctx.fill()

        // Live AQI above the pin, city name above that
        ctx.fillStyle = `rgba(${ink},0.95)`
        ctx.font = '600 13px Geist Mono, monospace'
        ctx.fillText(aqi != null ? String(aqi) : '··', x, y - 30)
        ctx.fillStyle = `rgba(${ink},0.6)`
        ctx.font = '500 9px Geist Mono, monospace'
        ctx.fillText(name.toUpperCase(), x, y - 46)
      })

      // Corner caption
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillStyle = `rgba(${ink},0.5)`
      ctx.fillText('AQI · LIVE FROM EACH NODE', 12, 12)

      tick += 1
      if (!reduceMotion) raf = requestAnimationFrame(draw)
    }

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      w = canvas.offsetWidth
      h = canvas.offsetHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      gusts = Array.from({ length: 26 }, () => newGust(Math.random() * w))
      if (reduceMotion) draw()
    }

    resize()
    if (!reduceMotion) draw()

    const onTheme = () => { if (reduceMotion) draw() }
    window.addEventListener('resize', resize)
    window.addEventListener(THEME_EVENT, onTheme)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      window.removeEventListener(THEME_EVENT, onTheme)
    }
  }, [])

  return <canvas ref={canvasRef} className={styles.networkCanvas} />
}

export default function Hero() {
  const navigate = useNavigate()
  const heroCities = getActiveDeviceCityKeys()
  const cityData = useMultiCityAQI(heroCities)
  const leadKey = heroCities[0]
  const leadCity = cityData[leadKey]
  const liveCount = heroCities.filter((key) => cityData[key]).length

  return (
    <section className={styles.hero}>
      <div className={styles.heroBg} />

      <div className={`${styles.heroContent} fade-up d1`}>
        <h1 className={styles.h1}>
          Every breath,{' '}
          <span className={styles.skyText}>on the record.</span>{' '}
          <span className={styles.dimText}>Air quality measured by the neighbourhoods that breathe it.</span>
        </h1>

        <p className={styles.heroP}>
          {BRAND_NAME}, from वायु, the word for air, is a community sensor network for
          South Asia. Neighbours host small nodes on rooftops and balconies. Readings go
          live on an open map, and hosts earn on Solana for every verified one.
        </p>

        <div className={styles.heroBtns}>
          <button className={styles.btnSky} onClick={() => navigate('/dashboard')}>
            <Activity size={16} />
            See today's air
          </button>
          <button className={styles.btnGhost} onClick={() => navigate('/map')}>
            Find a node near you
            <ArrowRight size={15} />
          </button>
          <button className={styles.btnText} onClick={() => navigate('/tokenization')}>
            Host a node and earn
          </button>
        </div>

        <dl className={styles.heroFacts}>
          <div><dt>Nodes reporting</dt><dd>{liveCount} of {heroCities.length} live now</dd></div>
          <div><dt>Rewards</dt><dd>Solana, per verified reading</dd></div>
          <div><dt>Data</dt><dd>Open map · REST API</dd></div>
        </dl>
      </div>

      <div className={`${styles.aqiPanel} fade-up d3`}>
        <div className={styles.aqiCard}>
          <div className={styles.aqiCardHeader}>
            <span className={styles.aqiCardTitle}>{BRAND_SHORT} network · right now</span>
            <LivePill />
          </div>

          <div className={styles.networkViz}>
            <NetworkCanvas
              labels={heroCities.map((key) => ({ name: cityLabel(key), aqi: cityData[key]?.aqi }))}
            />
          </div>

          <div className={styles.cityGrid}>
            {heroCities.map((key) => (
              <AQICell key={key} cityKey={key} data={cityData[key]} />
            ))}
          </div>

          <div className={styles.pollutantBar}>
            {[
              { label: `${cityLabel(leadKey)} AQI`, value: fmt(leadCity?.aqi) },
              { label: 'PM2.5 µg/m³', value: fmt(leadCity?.pm25, 1) },
              { label: 'Air today', value: leadCity?.info?.label?.split(' ')[0] ?? '—' },
            ].map((item) => (
              <div className={styles.pChip} key={item.label}>
                <span className={styles.pVal}>{item.value}</span>
                <span className={styles.pName}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
