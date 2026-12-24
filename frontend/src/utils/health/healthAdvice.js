export function getOneLineAdvice(sensorData) {
  if (!sensorData) {
    return "Environmental sensors are not providing live data at the moment.";
  }

  // =========================================================
  // SAFE EXTRACTION
  // =========================================================
  const { aqi = 0, telemetry = {} } = sensorData;

  const {
    pm25 = 0,
    temperature = 0,
    humidity = 0,
    mq135 = 0,
    co2 = telemetry.mq135 || 0,
    pressure = 1013,
    wind = 0,
    noise = 0,
    light = 0,
  } = telemetry;

  // =========================================================
  // UTILITIES
  // =========================================================
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  const severityWeightPick = (bank) => {
    const r = Math.random();
    if (r < 0.2) return pick(bank.low);
    if (r < 0.5) return pick(bank.mid);
    if (r < 0.8) return pick(bank.high);
    return pick(bank.extreme);
  };

  // =========================================================
  // BASE SCORE ENGINE (ENHANCED MULTI FACTOR)
  // =========================================================
  let score = 0;

  // AQI
  if (aqi <= 50) score += 0;
  else if (aqi <= 100) score += 1;
  else if (aqi <= 150) score += 2;
  else if (aqi <= 200) score += 3;
  else if (aqi <= 300) score += 5;
  else score += 7;

  // PM2.5
  if (pm25 <= 12) score += 0;
  else if (pm25 <= 35) score += 1;
  else if (pm25 <= 55) score += 2;
  else if (pm25 <= 100) score += 3;
  else if (pm25 <= 200) score += 5;
  else score += 7;

  // CO2
  if (co2 <= 800) score += 0;
  else if (co2 <= 1200) score += 1;
  else if (co2 <= 2000) score += 3;
  else if (co2 <= 3000) score += 5;
  else score += 7;

  // MQ135 gas
  if (mq135 <= 80) score += 0;
  else if (mq135 <= 120) score += 1;
  else if (mq135 <= 200) score += 3;
  else if (mq135 <= 300) score += 5;
  else score += 7;

  // Temperature stress
  if (temperature >= 18 && temperature <= 28) score += 0;
  else if (temperature > 32 && temperature <= 38) score += 2;
  else if (temperature > 38) score += 4;
  else if (temperature < 10) score += 3;
  else if (temperature < 0) score += 5;

  // Humidity stress
  if (humidity >= 40 && humidity <= 70) score += 0;
  else if (humidity < 30) score += 2;
  else if (humidity > 80) score += 3;
  else if (humidity > 90) score += 5;

  // Wind factor (air circulation)
  if (wind < 2) score += 1;
  else if (wind < 5) score += 0;
  else score -= 1;

  score = clamp(score, 0, 30);

  // =========================================================
  // COMFORT INDEX (NEW INTELLIGENCE LAYER)
  // =========================================================
  const comfortTemp = Math.abs(24 - temperature);
  const comfortHumidity = Math.abs(55 - humidity);

  const comfortIndex = clamp((comfortTemp + comfortHumidity) / 2, 0, 100);

  const isComfortable = comfortIndex < 20 && score < 5;

  // =========================================================
  // EMERGENCY OVERRIDE
  // =========================================================
  if (aqi > 250 || mq135 > 300 || co2 > 3500) {
    const emergency = [
      "Critical environmental hazard — immediate evacuation recommended.",
      "Severe air toxicity detected — avoid exposure completely.",
      "Dangerous atmospheric conditions — stay indoors with filtration.",
      "Emergency pollution alert — respiratory danger is extreme.",
      "Life-threatening air quality detected — act immediately.",
    ];
    return pick(emergency);
  }

  // =========================================================
  // EXTREME CONDITIONS
  // =========================================================
  if (score >= 22) {
    const extreme = [
      "Extreme environmental stress — prolonged exposure is unsafe.",
      "Air conditions are critically polluted — avoid all activity outside.",
      "Severe toxicity detected in air — respiratory risk is high.",
      "Hazardous environment — protective equipment strongly advised.",
      "Unstable atmosphere — health impact likely with exposure.",
      "Critical pollution levels — indoor shelter recommended.",
    ];
    return pick(extreme);
  }

  // =========================================================
  // VERY UNHEALTHY
  // =========================================================
  if (score >= 16) {
    const veryUnhealthy = [
      "Very unhealthy air — limit outdoor exposure significantly.",
      "Pollution levels are dangerously high for sensitive groups.",
      "Air quality is poor — breathing discomfort expected.",
      "High contamination detected — masks strongly recommended.",
      "Unsafe air conditions for prolonged outdoor activity.",
      "Environmental stress high — avoid physical exertion outdoors.",
    ];
    return pick(veryUnhealthy);
  }

  // =========================================================
  // UNHEALTHY
  // =========================================================
  if (score >= 11) {
    const unhealthy = [
      "Unhealthy air quality — reduce time outdoors.",
      "Pollution detected — sensitive individuals should be cautious.",
      "Air is not clean — prolonged exposure not advised.",
      "Moderate health risk from air pollution present.",
      "Breathing conditions slightly degraded — stay aware.",
      "Outdoor activity should be limited today.",
    ];
    return pick(unhealthy);
  }

  // =========================================================
  // MODERATE
  // =========================================================
  if (score >= 6) {
    const moderate = [
      "Moderate air quality — generally acceptable conditions.",
      "Some pollution detected — no immediate health risk.",
      "Air is fair but not fully clean — be mindful outdoors.",
      "Conditions are stable with minor environmental stress.",
      "Outdoor activity is safe but not ideal.",
      "Average air quality — sensitive groups should monitor.",
    ];
    return pick(moderate);
  }

  // =========================================================
  // GOOD + COMFORTABLE
  // =========================================================
  if (isComfortable) {
    const perfect = [
      "Perfect environmental balance — ideal comfort detected.",
      "Fresh, clean, and comfortable air conditions.",
      "Optimal atmospheric conditions for outdoor activity.",
      "Environment is highly stable and refreshing.",
      "Breathable and pleasant air — excellent conditions.",
      "Natural balance achieved — safe and comfortable.",
      "Air quality is excellent with perfect comfort index.",
    ];
    return pick(perfect);
  }

  // =========================================================
  // TEMPERATURE INTELLIGENCE
  // =========================================================
  if (temperature > 40) {
    const hotExtreme = [
      "Extreme heatwave conditions — risk of heatstroke.",
      "Dangerous temperature levels — avoid sun exposure.",
      "Severe heat stress possible — stay hydrated.",
      "High thermal risk environment — remain indoors.",
    ];
    return pick(hotExtreme);
  }

  if (temperature > 32) {
    const hot = [
      "Hot weather detected — hydration is important.",
      "High temperature environment — reduce physical activity.",
      "Warm conditions — avoid prolonged outdoor exposure.",
      "Heat buildup present — stay cool and rested.",
    ];
    return pick(hot);
  }

  if (temperature < 5) {
    const cold = [
      "Extreme cold detected — protect against frost exposure.",
      "Low temperature environment — wear warm layers.",
      "Cold stress possible — limit outdoor duration.",
      "Freezing conditions — take proper precautions.",
    ];
    return pick(cold);
  }

  // =========================================================
  // CO2 INTELLIGENCE
  // =========================================================
  if (co2 > 2500) {
    const co2High = [
      "Severe CO₂ accumulation — immediate ventilation required.",
      "Air is stagnant — oxygen comfort significantly reduced.",
      "Dangerous indoor air — open windows immediately.",
      "Poor air circulation detected — evacuate enclosed space.",
    ];
    return pick(co2High);
  }

  if (co2 > 1200) {
    const co2Mid = [
      "Elevated CO₂ levels — improve ventilation.",
      "Indoor air feels heavy — fresh airflow recommended.",
      "Breathing comfort reduced — open space advised.",
      "Air circulation is weak — increase ventilation.",
    ];
    return pick(co2Mid);
  }

  // =========================================================
  // PM2.5 INTELLIGENCE
  // =========================================================
  if (pm25 > 150) {
    const pmExtreme = [
      "Severe particulate pollution — hazardous breathing conditions.",
      "Dangerous PM2.5 levels — mask required outdoors.",
      "Air filled with fine dust — avoid outdoor activity.",
    ];
    return pick(pmExtreme);
  }

  if (pm25 > 55) {
    const pmHigh = [
      "High particulate matter detected — air quality reduced.",
      "Dust pollution present — breathing discomfort possible.",
      "Moderate-to-high PM2.5 — caution recommended.",
    ];
    return pick(pmHigh);
  }

  // =========================================================
  // GAS POLLUTION
  // =========================================================
  if (mq135 > 250) {
    const gasExtreme = [
      "Toxic gas concentration detected — avoid exposure.",
      "Hazardous chemical presence in air — leave area.",
      "Air contamination is severe — respiratory risk high.",
    ];
    return pick(gasExtreme);
  }

  if (mq135 > 120) {
    const gasMid = [
      "Chemical pollutants detected — ventilation required.",
      "Air quality compromised by gas emissions.",
      "Elevated toxic gases — caution advised.",
    ];
    return pick(gasMid);
  }

  // =========================================================
  // HUMIDITY INTELLIGENCE
  // =========================================================
  if (humidity > 85) {
    const humid = [
      "Very high humidity — discomfort and fatigue possible.",
      "Moist air conditions — ventilation recommended.",
      "Sticky atmospheric conditions — low comfort detected.",
    ];
    return pick(humid);
  }

  if (humidity < 25) {
    const dry = [
      "Very dry air — hydration is important.",
      "Low humidity — dryness in skin and throat possible.",
      "Dry environment detected — drink water frequently.",
    ];
    return pick(dry);
  }

  // =========================================================
  // DEFAULT GOOD CONDITIONS
  // =========================================================
  const good = [
    "Air quality is clean and stable — safe environment.",
    "Fresh atmospheric conditions detected.",
    "Balanced environment — no significant pollution.",
    "Healthy air quality suitable for all activities.",
    "Environment is stable and breathable.",
    "Clean and safe air detected — enjoy outdoors.",
    "Natural air balance maintained — good conditions.",
  ];

  return pick(good);
}
