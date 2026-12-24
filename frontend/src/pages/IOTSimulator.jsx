import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import styles from "./IOTSimulator.module.css";

const API_URL =
  "http://localhost:5002/api/v1/node/ingest";

const FIXED_SIGNATURE =
  "5bK2rKRZcvo3GMr3Z342KV7CbhsGgA8obsRodjMUnuu7r4tCPV53zBkPRZeBhSGRr46ncg1k7E3kFtKBXfN1q1bn";

const NODES = [
  {
    nodeId: "NODE_002",
    region: "Bharatpur Sensor",
    location: {
      lat: 27.150874208741318,
      lng: 84.9475171651497,
    },
  },
  {
    nodeId: "NODE_003",
    region: "Kathmandu Sensor",
    location: {
      lat: 27.673734593061027,
      lng: 85.32786508051252,
    },
  },
  {
    nodeId: "NODE_004",
    region: "BhaktaPur Sensor",
    location: {
      lat: 27.669672808601867,
      lng: 85.42787374199739,
    },


  },
  {
    nodeId: "NODE_005",
    region: "Devdaha Sensor",
    location: {
      lat: 27.651970151710234,
      lng: 83.57203270179183,
    },


  },
];

export default function IoT() {
  const [status, setStatus] = useState({});
  const [logs, setLogs] = useState([]);
  const [running, setRunning] =
    useState(false);

  const [stats, setStats] = useState({
    packets: 0,
    success: 0,
    failed: 0,
  });

  const logRef = useRef(null);

  const nodeIntervals = useRef({});

  const random = (min, max) =>
    +(
      Math.random() * (max - min) +
      min
    ).toFixed(1);

  const generateSensorData = () => {
    const temperature = random(21, 35);

    const humidity = random(35, 80);

    const pm25 = random(8, 140);

    const pm10 = random(20, 190);

    const aqi = Math.round(
      pm25 * 0.85 + pm10 * 0.35
    );

    let aqiLevel = "GOOD";

    if (aqi > 50)
      aqiLevel = "MODERATE";

    if (aqi > 100)
      aqiLevel = "UNHEALTHY";

    if (aqi > 150)
      aqiLevel = "VERY_UNHEALTHY";

    return {
      temperature,
      humidity,
      pm25,
      pm10,
      aqi,
      aqiLevel,
      battery: Math.floor(
        random(60, 100)
      ),
      signal: Math.floor(
        random(70, 100)
      ),
    };
  };

  const addLog = (
    message,
    type = "info"
  ) => {
    setLogs((prev) => [
      {
        id: crypto.randomUUID(),
        message,
        type,
        time: new Date().toLocaleTimeString(),
      },
      ...prev.slice(0, 100),
    ]);
  };

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = 0;
    }
  }, [logs]);

  const updateStatus = (
    nodeId,
    value
  ) => {
    setStatus((prev) => ({
      ...prev,
      [nodeId]: {
        ...prev[nodeId],
        ...value,
      },
    }));
  };

  const sendNodeData = async (
    node
  ) => {
    const sensor =
      generateSensorData();

    const timestamp = Date.now();

    const payload = {
      nodeId: node.nodeId,

      timestamp,

      signature: FIXED_SIGNATURE,

      payload: {
        temperature:
          sensor.temperature,

        humidity: sensor.humidity,

        pm25: sensor.pm25,

        pm10: sensor.pm10,

        aqi: sensor.aqi,

        aqiLevel: sensor.aqiLevel,

        location: {
          lat: Number(
            node.location.lat
          ),

          lng: Number(
            node.location.lng
          ),
        },
      },
    };

    try {
      const res = await fetch(
        API_URL,
        {
          method: "POST",

          headers: {
            "Content-Type":
              "application/json",
          },

          body: JSON.stringify(
            payload
          ),
        }
      );

      setStats((prev) => ({
        ...prev,
        packets: prev.packets + 1,
      }));

      if (!res.ok) {
        throw new Error(
          "Transmission failed"
        );
      }

      updateStatus(node.nodeId, {
        state: "online",
        timestamp,
        ...sensor,
      });

      setStats((prev) => ({
        ...prev,
        success: prev.success + 1,
      }));

      addLog(
        `✅ ${node.nodeId} synced successfully`,
        "success"
      );
    } catch (err) {
      updateStatus(node.nodeId, {
        state: "offline",
        timestamp,
        ...sensor,
      });

      setStats((prev) => ({
        ...prev,
        failed: prev.failed + 1,
      }));

      addLog(
        `❌ ${node.nodeId} transmission failed`,
        "error"
      );
    }
  };

  const startNode = (node) => {
    const existing =
      nodeIntervals.current[
        node.nodeId
      ];

    if (existing) return;

    addLog(
      `🚀 ${node.nodeId} started`,
      "success"
    );

    updateStatus(node.nodeId, {
      nodeRunning: true,
    });

    sendNodeData(node);

    nodeIntervals.current[
      node.nodeId
    ] = setInterval(() => {
      sendNodeData(node);
    }, 30000);
  };

  const stopNode = (nodeId) => {
    clearInterval(
      nodeIntervals.current[nodeId]
    );

    delete nodeIntervals.current[
      nodeId
    ];

    setStatus((prev) => ({
      ...prev,

      [nodeId]: {
        ...prev[nodeId],
        nodeRunning: false,
        state: "offline",
      },
    }));

    addLog(
      `🛑 ${nodeId} stopped`,
      "warning"
    );
  };

  const start = () => {
    if (running) return;

    setRunning(true);

    addLog(
      "🚀 Starting distributed telemetry network...",
      "success"
    );

    NODES.forEach((node) => {
      startNode(node);
    });
  };

  const stop = () => {
    Object.keys(
      nodeIntervals.current
    ).forEach((nodeId) => {
      clearInterval(
        nodeIntervals.current[
          nodeId
        ]
      );
    });

    nodeIntervals.current = {};

    setStatus((prev) => {
      const updated = {};

      Object.keys(prev).forEach(
        (key) => {
          updated[key] = {
            ...prev[key],
            nodeRunning: false,
            state: "offline",
          };
        }
      );

      return updated;
    });

    setRunning(false);

    addLog(
      "🛑 Network stopped",
      "warning"
    );
  };

  const onlineNodes = useMemo(() => {
    return Object.values(status).filter(
      (n) => n.state === "online"
    ).length;
  }, [status]);

  return (
    <div className={styles.page}>
      {/* HERO */}

      <section className={styles.hero}>
        <div className={styles.heroBg} />

        <div className={styles.heroInner}>
          <div className={styles.heroBadge}>
            REALTIME DEPIN TELEMETRY
          </div>

          <h1 className={styles.heroTitle}>
            Distributed
            <span className={styles.sky}>
              {" "}
              IoT Sensor
            </span>
            <br />
            Monitoring Network
          </h1>

          <p className={styles.heroDesc}>
            Global edge telemetry
            streaming infrastructure
            with realtime AQI,
            humidity, and
            environmental data.
          </p>

          <div className={styles.ctaBtns}>
            <button
              className={styles.btnSky}
              onClick={start}
              disabled={running}
            >
              ▶ START NETWORK
            </button>

            <button
              className={styles.btnGhost}
              onClick={stop}
              disabled={!running}
            >
              ⛔ STOP NETWORK
            </button>
          </div>
        </div>
      </section>

      {/* STATS */}

      <section className={styles.section}>
        <div className={styles.statsGrid}>
          <div className={styles.statCard}>
            <span>Packets</span>

            <h2>{stats.packets}</h2>
          </div>

          <div className={styles.statCard}>
            <span>Success</span>

            <h2>{stats.success}</h2>
          </div>

          <div className={styles.statCard}>
            <span>Failed</span>

            <h2>{stats.failed}</h2>
          </div>

          <div className={styles.statCard}>
            <span>Online Nodes</span>

            <h2>
              {onlineNodes}/
              {NODES.length}
            </h2>
          </div>
        </div>
      </section>

      {/* NODE GRID */}

      <section className={styles.section}>
        <div className={styles.nodeGrid}>
          {NODES.map((node) => {
            const data =
              status[node.nodeId];

            const isNodeRunning =
              data?.nodeRunning ??
              false;

            return (
              <div
                key={node.nodeId}
                className={
                  styles.nodeCard
                }
              >
                <div
                  className={
                    styles.nodeTop
                  }
                >
                  <div>
                    <div
                      className={
                        styles.nodeId
                      }
                    >
                      {node.nodeId}
                    </div>

                    <div
                      className={
                        styles.nodeRegion
                      }
                    >
                      {node.region}
                    </div>
                  </div>

                  <div
                    className={
                      data?.state ===
                      "online"
                        ? styles.online
                        : styles.offline
                    }
                  />
                </div>

                {/* NODE CONTROLS */}

                <div
                  className={
                    styles.nodeBtns
                  }
                >
                  <button
                    className={
                      styles.nodeStartBtn
                    }
                    disabled={
                      isNodeRunning
                    }
                    onClick={() =>
                      startNode(node)
                    }
                  >
                    ▶ START
                  </button>

                  <button
                    className={
                      styles.nodeStopBtn
                    }
                    disabled={
                      !isNodeRunning
                    }
                    onClick={() =>
                      stopNode(
                        node.nodeId
                      )
                    }
                  >
                    ⛔ STOP
                  </button>
                </div>

                {data && (
                  <div
                    className={
                      styles.metricsGrid
                    }
                  >
                    <div
                      className={
                        styles.metric
                      }
                    >
                      🌡{" "}
                      {
                        data.temperature
                      }
                      °C
                    </div>

                    <div
                      className={
                        styles.metric
                      }
                    >
                      💧{" "}
                      {data.humidity}
                      %
                    </div>

                    <div
                      className={
                        styles.metric
                      }
                    >
                      🌫 AQI{" "}
                      {data.aqi}
                    </div>

                    <div
                      className={
                        styles.metric
                      }
                    >
                      🔋{" "}
                      {data.battery}%
                    </div>

                    <div
                      className={
                        styles.metric
                      }
                    >
                      📶{" "}
                      {data.signal}%
                    </div>

                    <div
                      className={
                        styles.metric
                      }
                    >
                      {
                        data.aqiLevel
                      }
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* LOGS */}

      <section className={styles.section}>
        <div
          className={styles.logs}
          ref={logRef}
        >
          <div className={styles.logsTitle}>
            Network Logs
          </div>

          {logs.map((log) => (
            <div
              key={log.id}
              className={styles.log}
            >
              [{log.time}]{" "}
              {log.message}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
