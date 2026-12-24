import { useState, useEffect } from 'react'
import { getAQIInfo } from '../lib/aqi'
import { LivePill, PageHeader } from '../components/ui/UI'
import AQIHeroCard from '../components/dashboard/AQIHeroCard'
import MetricsGrid from '../components/dashboard/MetricsGrid'
import HistoryWeek from '../components/dashboard/HistoryWeek'
import styles from './DashboardPage.module.css'

export default function DashboardPage() {
  const [selectedDevice, setSelectedDevice] = useState(null)
  const [mockDevices, setMockDevices] = useState([])
  const [mockHistory, setMockHistory] = useState([])
  const [mockError, setMockError] = useState('')
  const [history, setHistory] = useState([])

  useEffect(() => {
    let cancelled = false
    async function loadMockData() {
      try {
        const response = await fetch('/dashboard.mock.json')
        if (!response.ok) {
          throw new Error(`Could not load dashboard.mock.json (${response.status})`)
        }

        const data = await response.json()
        if (!Array.isArray(data.devices) || data.devices.length === 0 || !Array.isArray(data.history)) {
          throw new Error('The local dashboard demo file has an invalid format.')
        }

        if (cancelled) return
        setMockDevices(data.devices)
        setMockHistory(data.history)
        setSelectedDevice(data.devices[0])
        setMockError('')
      } catch (error) {
        console.error('Dashboard mock data error:', error)
        if (!cancelled) setMockError(error.message)
      }
    }

    loadMockData()
    return () => {
      cancelled = true
    }
  }, [])

  // Refresh history when the selected node changes.
  useEffect(() => {
    if (!selectedDevice?.nodeId) return

    setHistory(mockHistory.map(item => ({
      ...item,
      info: item.aqi > 0
        ? getAQIInfo(item.aqi)
        : { label: 'No Data', color: '#94A3B8' }
    })))
  }, [selectedDevice?.nodeId, mockHistory])

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="Network · Demo"
        title="Live Dashboard"
        description="Sample air-quality data for the hackathon demo. Select a demo node to inspect its telemetry and seven-day history."
        actions={<LivePill label="Demo data" />}
      />

      {mockError && (
        <p role="alert" className={styles.mockError}>
          Could not load local dashboard demo data: {mockError}
        </p>
      )}

      {mockDevices.length > 0 && (
        <section className={styles.mockPicker} aria-label="Demo device selection">
          <strong>Demo devices</strong>
          <div className={styles.mockDeviceList}>
            {mockDevices.map(device => (
              <button
                key={device.nodeId}
                type="button"
                className={styles.mockDeviceButton}
                aria-pressed={selectedDevice?.nodeId === device.nodeId}
                onClick={() => setSelectedDevice(device)}
              >
                <span>{device.cityLabel}</span>
                <span>{device.nodeId}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className={styles.mainGrid}>
        <AQIHeroCard
          cityName={selectedDevice?.cityLabel}
          nodeId={selectedDevice?.nodeId}
          aqi={selectedDevice?.aqi}
          pm25={selectedDevice?.telemetry?.pm25}
          sensorData={selectedDevice}
          info={getAQIInfo(selectedDevice?.aqi)}
        />
        <MetricsGrid
          telemetry={selectedDevice?.telemetry}
          status={selectedDevice?.connectivity}
        />
      </div>

      <HistoryWeek
        history={history}
        loading={!selectedDevice && !mockError}
      />
    </div>
  )
}
