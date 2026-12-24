
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { useEffect, useState } from "react";

import {
  MapContainer,
  Marker,
  TileLayer,
  ZoomControl,
} from "react-leaflet";

import {
  Activity,
} from "lucide-react";

import { fetchMapNodes } from "../../services/map.service";
import { socket } from "../../sockets/socket.client";
import styles from "./LiveMap.module.css";

import SensorPanel from "../SensorPanel";

const DEFAULT_CENTER = [27.7007, 85.3001];

const AQI_LEGEND = [
  { label: "Good", color: "#4ADE80" },
  { label: "Moderate", color: "#FCD34D" },
  { label: "Sensitive", color: "#FB923C" },
  { label: "Unhealthy", color: "#F87171" },
  { label: "Very unhealthy", color: "#E879F9" },
];

const localityCache = {};

export function getMarkerColor(aqi) {
  if (aqi <= 50) return "#4ADE80";
  if (aqi <= 100) return "#FCD34D";
  if (aqi <= 150) return "#FB923C";
  if (aqi <= 200) return "#F87171";
  if (aqi <= 300) return "#E879F9";
  return "#EF4444";
}

async function getLocality(lat, lng, nodeId) {
  if (localityCache[nodeId]) return localityCache[nodeId];

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      {
        headers: { "User-Agent": "aqi-map-app" },
      }
    );

    const data = await res.json();

    const locality =
      data.address?.suburb ||
      data.address?.neighbourhood ||
      data.address?.village ||
      data.address?.town ||
      data.address?.city ||
      "Unknown Area";

    localityCache[nodeId] = locality;

    return locality;
  } catch (err) {
    return "Unknown Area";
  }
}

function mapNodeToDevice(node, locality = "Unknown Area") {
  const lat = node.lat ?? node.location?.lat;
  const lng = node.lng ?? node.location?.lng;

  return {
    cityKey: node.nodeId,
    cityLabel: locality,
    coords: [lat, lng],
    nodeId: node.nodeId,
    aqi: node.aqi,
    status: node.aqiLevel,
    color: getMarkerColor(node.aqi),
    connectivity: getConnectivityStatus(node.lastSeen),
    lastSeen: getTimeAgo(node.lastSeen),
    telemetry: {
      pm25: node.pm25,
      temperature: node.temperature,
      humidity: node.humidity || 0,
      mq135: node.pm10,
    },
  };
}

function getTimeAgo(t) {
  const past = new Date(t);
  if (isNaN(past.getTime())) return "just now";

  const diff = Math.floor((new Date() - past) / 1000);

  if (diff < 60) return `${diff}s`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m`;

  return `${Math.floor(diff / 3600)}h`;
}

function getConnectivityStatus(t) {
  if (!t) return "offline";

  const past = new Date(t);
  if (isNaN(past.getTime())) return "offline";

  const diffInSeconds = Math.floor((new Date() - past) / 1000);

  return diffInSeconds <= 300 ? "online" : "offline";
}

function createMarkerIcon(color, isActive) {
  const size = isActive ? 22 : 16;

  return L.divIcon({
    className: "",
    html: `<div class="mapMarkerDot ${isActive ? "mapMarkerDotSelected" : ""}"
      style="--marker-size:${size}px; --marker-color:${color}; --marker-halo:${isActive ? 10 : 4}px;"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

export default function LiveMap({ mode = "panel", onNodeSelect }) {
  const [devices, setDevices] = useState([]);
  const [selectedCityKey, setSelectedCityKey] = useState(null);

  const handleSelection = (device) => {
    setSelectedCityKey(device.cityKey);

    if (onNodeSelect) onNodeSelect(device);

    window.dispatchEvent(
      new CustomEvent("LIVE_NODE_SELECT", { detail: device })
    );
  };

  // Fetch initial nodes
  useEffect(() => {
    const load = async () => {
      const res = await fetchMapNodes();

      const mapped = await Promise.all(
        res.map(async (n) => {
          const locality = await getLocality(
            n.lat ?? n.location?.lat,
            n.lng ?? n.location?.lng,
            n.nodeId
          );

          return mapNodeToDevice(n, locality);
        })
      );

      setDevices(mapped);

      if (mapped.length && !selectedCityKey) {
        handleSelection(mapped[0]);
      }
    };

    load();
  }, []);

  // Real-time socket updates
  useEffect(() => {
    socket.emit("join:map");

    const handleUpdate = (node) => {
      const locality = localityCache[node.nodeId] || "Updating...";

      const updatedDevice = mapNodeToDevice(node, locality);

      // A received update means the node is currently online.
      updatedDevice.connectivity = "online";
      updatedDevice.lastSeen = "just now";

      setDevices((prev) => {
        const idx = prev.findIndex((d) => d.nodeId === node.nodeId);

        if (idx === -1) return [...prev, updatedDevice];

        const copy = [...prev];
        copy[idx] = updatedDevice;

        return copy;
      });

      // Update selected sensor details without moving the map.
      setSelectedCityKey((prevKey) => {
        if (prevKey === node.nodeId) {
          if (onNodeSelect) onNodeSelect(updatedDevice);

          window.dispatchEvent(
            new CustomEvent("LIVE_NODE_SELECT", {
              detail: updatedDevice,
            })
          );
        }

        return prevKey;
      });
    };

    socket.on("node:update", handleUpdate);

    return () => socket.off("node:update", handleUpdate);
  }, []);

  const selectedDevice = devices.find(
    (d) => d.cityKey === selectedCityKey
  );

  const isPageMode = mode === "page";

  const onlineCount = devices.filter(
    (d) => d.connectivity === "online"
  ).length;

  return (
    <section
      className={`${styles.panel} ${
        isPageMode ? styles.panelPage : ""
      }`}
    >
      {!isPageMode && (
        <div className={styles.header}>
          <div>
            <div className={styles.kicker}>Network infrastructure</div>
            <h3 className={styles.title}>Real-time node operations</h3>
          </div>

          <div className={styles.legend}>
            {AQI_LEGEND.map((item) => (
              <span className={styles.legendItem} key={item.label}>
                <i style={{ background: item.color }} /> {item.label}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className={`${styles.layout} ${
          isPageMode ? styles.layoutPage : ""
        }`}
      >
        <div className={styles.mapShell}>
          {/* Selected node details */}
          {selectedDevice && (
            <div
              className={`${styles.floatingPanel} ${
                isPageMode ? styles.floatingPanelPage : ""
              }`}
            >
              <SensorPanel
                telemetry={selectedDevice.telemetry}
                device={selectedDevice}
                variant={isPageMode ? "page" : "floating"}
              />
            </div>
          )}

          {isPageMode && (
            <div className={styles.mapHud}>
              <div className={styles.hudStat}>
                <span className={styles.hudValue}>{devices.length}</span>
                <span className={styles.hudLabel}>Nodes</span>
              </div>

              <div className={styles.hudDivider} />

              <div className={styles.hudStat}>
                <span className={`${styles.hudValue} ${styles.hudOnline}`}>
                  {onlineCount}
                </span>
                <span className={styles.hudLabel}>Online</span>
              </div>

              <div className={styles.hudLegend}>
                {AQI_LEGEND.map((item) => (
                  <span
                    className={styles.legendItem}
                    key={item.label}
                    title={item.label}
                  >
                    <i style={{ background: item.color }} />
                    <span className={styles.hudLegendText}>
                      {item.label}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}

          <MapContainer
            center={DEFAULT_CENTER}
            zoom={11}
            zoomControl={false}
            attributionControl={false}
            className={styles.mapFrame}
          >
            <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" />

            <ZoomControl position="bottomright" />

            {/* No automatic zoom or map movement on node updates. */}
            {devices.map((device) => (
              <Marker
                key={device.cityKey}
                position={device.coords}
                icon={createMarkerIcon(
                  device.color,
                  device.cityKey === selectedCityKey
                )}
                eventHandlers={{
                  click: () => handleSelection(device),
                }}
              />
            ))}
          </MapContainer>
        </div>

        {!isPageMode && (
          <aside className={styles.nodeRail}>
            <div className={styles.railHeader}>
              <div className={styles.railTitle}>Active nodes</div>
              <div className={styles.mapMeta}>
                {devices.length} devices · {onlineCount} online
              </div>
            </div>

            <div className={styles.nodeList}>
              {devices.length === 0 && (
                <div className={styles.railEmpty}>
                  <Activity size={18} />
                  <span>Waiting for nodes to report…</span>
                </div>
              )}

              {devices.map((device) => {
                const isActive = device.cityKey === selectedCityKey;
                const online = device.connectivity === "online";

                return (
                  <button
                    key={device.cityKey}
                    className={`${styles.nodeCard} ${
                      isActive ? styles.nodeCardActive : ""
                    }`}
                    onClick={() => handleSelection(device)}
                    style={{ "--node": device.color }}
                  >
                    <span className={styles.nodeAqi}>{device.aqi}</span>

                    <span className={styles.nodeBody}>
                      <span className={styles.nodeTop}>
                        <span className={styles.nodeCity}>
                          {device.cityLabel}
                        </span>

                        <span
                          className={`${styles.statusPill} ${
                            online ? styles.online : styles.offline
                          }`}
                        />
                      </span>

                      <span className={styles.nodeId}>
                        {device.nodeId} · {online ? "online" : "offline"} ·{" "}
                        {device.lastSeen}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
