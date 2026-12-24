import { useState, useEffect } from 'react'
import { getAQIInfo } from '../lib/aqi'
import { LivePill, PageHeader } from '../components/ui/UI'
import AQIHeroCard from '../components/dashboard/AQIHeroCard'
import MetricsGrid from '../components/dashboard/MetricsGrid'
import HistoryWeek from '../components/dashboard/HistoryWeek'
import LiveMap, { getMarkerColor } from '../components/dashboard/LiveMap'
import styles from './DashboardPage.module.css'
import { getWeeklyHistory } from '../api/dashboard.api'
import { socket } from '../sockets/socket.client'

export default function DashboardPage() {
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [history, setHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // 1. REFRESH HISTORY ON NODE CHANGE
  useEffect(() => {
    if (!selectedDevice?.nodeId) return;

    const fetchHistory = async () => {
      try {
        setIsLoadingHistory(true);
        const result = await getWeeklyHistory(selectedDevice.nodeId);

        if (result?.history && Array.isArray(result.history)) {
          const enriched = result.history.map(item => ({
            ...item,
            info: item.aqi > 0
              ? getAQIInfo(item.aqi)
              : { label: 'No Data', color: '#94A3B8' }
          }));
          setHistory(enriched);
        } else {
          setHistory([]);
        }
      } catch (err) {
        console.error("History fetch error:", err);
        setHistory([]);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    fetchHistory();
  }, [selectedDevice?.nodeId]);

  // 2. REAL-TIME SYNC FOR HERO & METRICS
  useEffect(() => {
    socket.emit("join:map");
    const handleSocketUpdate = (updatedNode) => {
      setSelectedDevice(prev => {
        if (!prev || updatedNode.nodeId !== prev.nodeId) return prev;
        return {
          ...prev,
          aqi: updatedNode.aqi,
          telemetry: {
            pm25: updatedNode.pm25,
            temperature: updatedNode.temperature,
            humidity: updatedNode.humidity || 0,
            mq135: updatedNode.pm10,
          },
          connectivity: 'online',
          lastSeen: 'just now',
        };
      });
    };
    socket.on("node:update", handleSocketUpdate);
    return () => socket.off("node:update", handleSocketUpdate);
  }, []);

  return (
    <div className={styles.page}>
      <PageHeader
        kicker="Network · Real-time"
        title="Live Dashboard"
        description="Street-level air quality from community-operated BAAYU devices. Pick a node on the map to inspect its live telemetry and seven-day history."
        actions={<LivePill label="Live feed" />}
      />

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

      <LiveMap
        mode="panel"
        onNodeSelect={(device) => setSelectedDevice(device)}
      />

      <HistoryWeek history={history} loading={isLoadingHistory} />
    </div>
  );
}
