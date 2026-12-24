import { useState, useEffect } from 'react'
import { getAQIInfo } from '../lib/aqi'
import { LivePill, PageHeader } from '../components/ui/UI'
import AQIHeroCard from '../components/dashboard/AQIHeroCard'
import MetricsGrid from '../components/dashboard/MetricsGrid'
import HistoryWeek from '../components/dashboard/HistoryWeek'
import LiveMap from '../components/dashboard/LiveMap'
import styles from './DashboardPage.module.css'
import { getWeeklyHistory } from '../api/dashboard.api'
import { socket } from '../sockets/socket.client'

export default function DashboardPage() {
  const useMockData = import.meta.env.VITE_USE_DASHBOARD_MOCKS === 'true'
  const [selectedDevice, setSelectedDevice] = useState(null)
  const [mockDevices, setMockDevices] = useState([])
  const [mockHistory, setMockHistory] = useState([])
  const [mockError, setMockError] = useState('')
  const [history, setHistory] = useState([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)

  useEffect(() => {
    if (!useMockData) return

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
  }, [useMockData])

  // Refresh history when the selected node changes.
  useEffect(() => {
    if (!selectedDevice?.nodeId) return

    if (useMockData) {
      setHistory(mockHistory.map(item => ({
        ...item,
        info: item.aqi > 0
          ? getAQIInfo(item.aqi)
          : { label: 'No Data', color: '#94A3B8' }
      })))
      return
    }

    const fetchHistory = async () => {
      try {
        setIsLoadingHistory(true)
        const result = await getWeeklyHistory(selectedDevice.nodeId)

        if (result?.history && Array.isArray(result.history)) {
          setHistory(result.history.map(item => ({
            ...item,
            info: item.aqi > 0
              ? getAQIInfo(item.aqi)
              : { label: 'No Data', color: '#94A3B8' }
          })))
        } else {
          setHistory([])
        }
      } catch (error) {
        console.error('History fetch error:', error)
        setHistory([])
      } finally {
        setIsLoadingHistory(false)
      }
    }

    fetchHistory()
  }, [selectedDevice?.nodeId, mockHistory, useMockData])

  // Keep the existing real-time flow unchanged outside demo mode.
  useEffect(() => {
    if (useMockData) return

    socket.emit('join:map')
    const handleSocketUpdate = updatedNode => {
      setSelectedDevice(previous => {
        if (!previous || updatedNode.nodeId !== previous.nodeId) return previous
        return {
          ...previous,
          aqi: updatedNode.aqi,
          telemetry: {
            pm25: updatedNode.pm25,
            temperature: updatedNode.temperature,
            humidity: updatedNode.humidity || 0,
            mq135: updatedNode.pm10
          },
          connectivity: 'online',
          lastSeen: 'just now'
        }
      })
    }
    socket.on('node:update', handleSocketUpdate)
    return () => socket.off('node:update', handleSocketUpdate)
  }, [useMockData])

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="Network · Real-time"
        title="Live Dashboard"
        description={useMockData
          ? 'Sample air-quality data for the hackathon demo. Select a demo node to inspect its telemetry and seven-day history.'
          : 'Street-level air quality from community-operated BAAYU devices. Pick a node on the map to inspect its live telemetry and seven-day history.'}
        actions={<LivePill label={useMockData ? 'Demo data' : 'Live feed'} />}
      />

      {mockError && (
        <p role="alert" className={styles.mockError}>
          Could not load local dashboard demo data: {mockError}
        </p>
      )}

      {useMockData && mockDevices.length > 0 && (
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

      {!useMockData && (
        <LiveMap
          mode="panel"
          onNodeSelect={device => setSelectedDevice(device)}
        />
      )}

      <HistoryWeek
        history={history}
        loading={isLoadingHistory || (useMockData && !selectedDevice && !mockError)}
      />
    </div>
  )
}
