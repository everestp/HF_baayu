/*
 * =====================================================================
 *   BAAYU.XYZ // NODE_001 // ESP32 INTEGRATED FIRMWARE
 *   OLED + DHT11 + MQ135 + WIFI + HTTP/HTTPS API + LAT/LNG CLOCK + REWARDS
 * =====================================================================
 *
 *  HARDWARE
 *    OLED SDA       -> GPIO 21
 *    OLED SCL       -> GPIO 22
 *    DHT11 DATA     -> GPIO 4
 *    MQ135 AO       -> GPIO 34 (through voltage divider)
 *    GREEN LED      -> GPIO 25
 *    RED LED        -> GPIO 26
 *    ACTIVE BUZZER  -> GPIO 27
 *    BOOT BUTTON    -> GPIO 0
 *
 *  BACKEND & CLOCK
 *    POST /api/v1/node/ingest
 *    GET  /api/v1/map/nodes/NODE_001/reward
 *    GET  https://timeapi.io/api/Time/current/coordinate (lat/lng sync)
 *
 *  API ingest interval: 10 seconds, reward refreshed right after each ingest
 *  GREEN LED blinks twice on EVERY API call (ingest + reward)
 *  OLED screen hold:    10 seconds per screen
 *
 *  AQI (0-500, MQ135 CO2-equivalent based, approximate, final value / 2)
 *    > 250  -> buzzer beeps (double beep every second)
 *    > 400  -> buzzer continuous
 *
 *  MQ135 CALIBRATION
 *    Auto: 30 s after power-on (first run only), averaged over 30 s.
 *    Manual: hold BOOT 3 s or send 'c' on serial - do it in FRESH air.
 *    Old saved R0 (key "r0") is ignored; new key is "r0v2".
 * =====================================================================
 */

#include <Wire.h>
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <time.h>
#include <sys/time.h>
#include <Preferences.h>
#include <DHT.h>
#include <math.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>
#include <Fonts/FreeSansBold18pt7b.h>
#include <Fonts/FreeSansBold12pt7b.h>
#include <Fonts/FreeSansBold9pt7b.h>

// =====================================================================
// SETTINGS
// =====================================================================

const bool USE_WIFI = true;

const char* WIFI_SSID = "Office_wifi";
const char* WIFI_PASS = "office123";

const char* API_BASE_URL =
  "https://baayu-server-working.onrender.com";

const char* INGEST_ENDPOINT =
  "/api/v1/node/ingest";

const char* REWARD_ENDPOINT =
  "/api/v1/map/nodes/NODE_001/reward";

// Node identity
const char* NODE_ID = "NODE_001";
const char* NODE_NAME = "LTU";

const char* SIGNATURE =
  "KJXG3pULqQnKhDPk3RgoRWz2XoWUcEfCrEM6z5uFM64fHcBPqLpywuzMP6UgmxGjGsfzDmJYH2c6UHVuXGYSsFb";

const char* DEVICE_PUBLIC_KEY =
  "5BbFWTmFnEo7W4R2Xw6TyuCowT9RHRJCBnkhtCL18ZyK";

const char* NODE_ACCOUNT =
  "DSdskWLimvw2GkgxybZh67qCbi3knWQLYhh6B5GCzgNP";

// Coordinates used for backend ingest AND coordinate clock sync
const double LATITUDE  = 28.050733;
const double LONGITUDE = 81.612764;

// Nepal UTC+5:45
const long GMT_OFFSET_SEC = 20700;

// =====================================================================
// MQ135 SETTINGS
// =====================================================================

const float MQ_VCC = 5.0f;
const float MQ_RL_KOHM = 1.0f;
const float DIVIDER_RATIO = 1.5f;
const float DIVIDER_KOHM = 30.0f;
const float ATMO_CO2_PPM = 425.0f;

// Halves the gas rise above clean air (fresh air stays ~425 ppm).
// 1.0 = original sensor curve, 0.5 = half, lower = even less sensitive.
const float MQ_RESPONSE_SCALE = 0.5f;

// FINAL AQI is divided by this (2.0 = show half of the calculated AQI).
// Set to 1.0 to turn it off.
const float AQI_DIVISOR = 4.0f;

const float MQ_PPM_RAW_MAX = 50000.0f;      // clamp for the raw curve value
const float ADC_SATURATION_MV = 3000.0f;    // ESP32 ADC tops out ~3100 mV

const unsigned long WARMUP_MS = 30000;           // 30 s heater warm-up
const unsigned long AUTO_CAL_AFTER_MS = 30000;   // first auto-cal at 30 s
const int CAL_SAMPLES = 30;                      // 30 x 1 s averaged

// New key so a bad R0 saved by the old firmware is NOT reused
const char* R0_KEY = "r0v2";

// =====================================================================
// AQI ALERT THRESHOLDS
// =====================================================================

const int AQI_BEEP_ON = 250;    // buzzer beeps above this
const int AQI_BEEP_OFF = 240;   // stops below this (hysteresis)
const int AQI_CONT_ON = 400;    // buzzer continuous above this
const int AQI_CONT_OFF = 390;
const int AQI_SCREEN_ON = 250;  // jump to AIR screen above this
const int AQI_SCREEN_OFF = 240;

// =====================================================================
// PINS
// =====================================================================

const int GREEN_LED = 25;
const int RED_LED = 26;
const int BUZZER = 27;

const int PIN_BOOT_BTN = 0;
const int PIN_DHT11 = 4;
const int PIN_MQ135 = 34;

#define OLED_SDA 21
#define OLED_SCL 22
#define OLED_ADDR 0x3C

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64

// =====================================================================
// TIMING
// =====================================================================

const unsigned long FRAME_MS = 40;
const unsigned long SCREEN_HOLD_MS = 10000;      // 10 seconds per screen
const unsigned long SLIDE_MS = 300;

const unsigned long DHT_MS = 2000;
const unsigned long MQ_MS = 1000;

const unsigned long API_INTERVAL_MS = 10000;     // sensor ingest every 10s
const unsigned long REWARD_INTERVAL_MS = 30000;  // reward refresh once received
const unsigned long REWARD_RETRY_MS = 10000;     // retry while no reward yet
const unsigned long WIFI_RETRY_MS = 15000;

const unsigned long LOG_MS = 2000;
const uint16_t HTTP_TIMEOUT_MS = 10000;

// =====================================================================
// OBJECTS
// =====================================================================

Adafruit_SSD1306 display(
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  &Wire,
  -1
);

DHT dht(PIN_DHT11, DHT11);
Preferences prefs;

// =====================================================================
// DISPLAY STATE
// =====================================================================

const uint16_t FG = SSD1306_WHITE;
const uint16_t BG = SSD1306_BLACK;

enum {
  SCR_CLOCK,
  SCR_AIR,
  SCR_REWARDS,
  SCR_COUNT
};

int currentScreen = SCR_CLOCK;
int prevScreen = SCR_CLOCK;

bool sliding = false;

unsigned long slideStartMs = 0;
unsigned long lastScreenSwitch = 0;
unsigned long lastFrameMs = 0;

// =====================================================================
// CLOCK STATE
// =====================================================================

unsigned long lastClockMs = 0;

int yearVal;
int monthVal;
int dayVal;
int weekdayIdx;
int hourVal;
int minuteVal;
int secondVal;

const char* DAYS[] = {
  "SUN", "MON", "TUE", "WED",
  "THU", "FRI", "SAT"
};

const char* MONTHS[] = {
  "", "JAN", "FEB", "MAR", "APR",
  "MAY", "JUN", "JUL", "AUG",
  "SEP", "OCT", "NOV", "DEC"
};

// =====================================================================
// SENSOR STATE
// =====================================================================

float tempC = NAN;
float humidity = NAN;

bool dhtOk = false;
int dhtFails = 0;

unsigned long lastDhtMs = 0;

float mqMilliVolts = 0;
float mqRs = 0;
float mqR0 = 0;
float gasPpm = 0;
float gasPpmRaw = 0;

bool mqOk = false;
bool needAutoCal = false;
bool calibrating = false;
int calCount = 0;
float calSum = 0.0f;

unsigned long lastMqMs = 0;

int aqiValue = 0;
bool alertActive = false;

// =====================================================================
// REWARD STATE
// =====================================================================

float rewardsEarned = 0.0f;
bool rewardReceived = false;

unsigned long lastLogMs = 0;
unsigned long lastRewardMs = 0, lastSaveMs = 0;

// =====================================================================
// WIFI STATE
// =====================================================================

enum {
  NET_OFF,
  NET_CONNECTING,
  NET_OK,
  NET_LOST
};

int wifiState = NET_OFF;
bool ntpStarted = false;
unsigned long wifiTryMs = 0;

// =====================================================================
// BACKEND STATE
// =====================================================================

enum {
  BACKEND_UNKNOWN,
  BACKEND_ONLINE,
  BACKEND_OFFLINE
};

int backendState = BACKEND_UNKNOWN;
bool backendEverConnected = false;

unsigned long lastApiMs = 0;
unsigned long lastBackendSuccessMs = 0;

bool apiStarted = false;
bool apiBusy = false;

unsigned long lastBackendWarningMs = 0;
bool backendRecoveryFlash = false;
unsigned long recoveryFlashStartMs = 0;

// =====================================================================
// ALERT STATE
// =====================================================================

bool criticalTemperature = false;
bool previousCriticalTemperature = false;

unsigned long temperatureAlertSince = 0;
unsigned long aqiAlertSince = 0;
bool highAqiConfirmed = false;      // AQI > 250 -> beeping
unsigned long aqiSevereSince = 0;
bool severeAqiConfirmed = false;    // AQI > 400 -> continuous

// =====================================================================
// BUTTON + TOAST
// =====================================================================

bool btnPrev = HIGH;
bool btnLongDone = false;
unsigned long btnDownMs = 0;

char toastMsg[22] = "";
unsigned long toastUntil = 0;

// =====================================================================
// PROTOTYPES
// =====================================================================

void bootSplash();

void setClockFromCompileTime();
int dayOfWeek(int y, int m, int d);
void tickClock();
int daysInMonth(int m, int y);

void readDHT();
void readMQ135();
void calibrateMQ();
void calibrationStep();
void resetCalibration();

int aqiFromPpm(float ppm);
int aqiLevel(int aqi);
float estimatePm25FromMq(int aqi, float ppm);
float estimatePm10FromMq(float pm25, int aqi);

const char* aqiLabel(int aqi);
const char* apiAqiLabel(int aqi);
const char* ingestBlockReason();
bool useHttps();

float tempHumCorrection();

bool warmingUp();
bool mqCalibratedReady();
bool sensorError();
bool apiReady();

void wifiBegin();
void wifiUpdate(unsigned long now);
bool clockValid();
bool syncTimeFromCoordApi();
bool syncTimeFromHttp();
void timeUpdate(unsigned long now);

void updateBackend(unsigned long now);
bool sendSensorData();
bool fetchReward();
void markBackendOnline();
void markBackendOffline(const char* reason);
void blinkGreenTwice();

void updateAlerts(unsigned long now);
void updateLeds(unsigned long now);
void updateBuzzer(unsigned long now);

void handleInput(unsigned long now);
void showToast(const char* msg);
void goToScreen(int s, unsigned long now);

void renderFrame(unsigned long now);
void drawScreen(int s, int ox, unsigned long now);

void drawHeader(int ox, const char* title);
void drawWifiIcon(int x, int y, unsigned long now);

void drawClockScreen(int ox, unsigned long now);
void drawAirScreen(int ox, unsigned long now);
void drawRewardsScreen(int ox);

void drawPager();
void drawToast();

void printAt(int x, int y, const char* s);
void printCenter(int cx, int y, const char* s);
void printRight(int xr, int y, const char* s);
int textWidth(const char* s);

// =====================================================================
// SETUP
// =====================================================================

void setup() {
  Serial.begin(115200);
  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);
  pinMode(PIN_BOOT_BTN, INPUT_PULLUP);
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, LOW);
  digitalWrite(BUZZER, LOW);

  Wire.begin(OLED_SDA, OLED_SCL);
  Wire.setClock(400000);
  if (!display.begin(SSD1306_SWITCHCAPVCC, OLED_ADDR)) {
    Serial.println(F("[OLED] Not found. Check wiring."));
  }
  display.setTextWrap(false);
  display.setTextColor(FG);

  dht.begin();
  analogReadResolution(12);

  prefs.begin("baayu", false);
  mqR0 = prefs.getFloat(R0_KEY, 0);
  needAutoCal = (mqR0 <= 0);

  setClockFromCompileTime();
  bootSplash();

  digitalWrite(GREEN_LED, HIGH);
  digitalWrite(RED_LED, HIGH);
  digitalWrite(BUZZER, HIGH);
  delay(60);
  digitalWrite(BUZZER, LOW);
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, LOW);

  wifiBegin();

  unsigned long now = millis();
  lastClockMs = now;
  lastDhtMs = now;
  lastMqMs = now;
  lastApiMs = now;
  lastScreenSwitch = now;
  lastFrameMs = now;

  readDHT();
  readMQ135();

  Serial.println();
  Serial.println(F("===================================="));
  Serial.println(F("[BAAYU] NODE_001 STARTED"));
  Serial.printf("[BAAYU] Node: %s (%.6f, %.6f)\n", NODE_NAME, LATITUDE, LONGITUDE);
  Serial.println(F("[BAAYU] Backend monitoring enabled"));
  Serial.println(F("[BAAYU] Ingest every 10 s, reward after each ingest, 2x green blink per API call"));
  Serial.println(F("[BAAYU] Serial: r=reward, i=ingest, c=calibrate, x=reset cal, t=sync time, n=screen"));
  Serial.println(F("===================================="));

  if (needAutoCal) {
    Serial.println(F("[MQ135] No saved calibration. Auto calibration at 30 s (keep in fresh air)."));
  }
}

// =====================================================================
// MAIN LOOP
// =====================================================================

void loop() {
  unsigned long now = millis();
  handleInput(now);
  wifiUpdate(now);
  timeUpdate(now);

  if (now - lastClockMs >= 1000) {
    lastClockMs += 1000;
    tickClock();
  }

  if (now - lastDhtMs >= DHT_MS) {
    lastDhtMs = now;
    readDHT();
  }

  if (now - lastMqMs >= MQ_MS) {
    lastMqMs = now;
    readMQ135();
    if (calibrating) {
      calibrationStep();
    }
  }

  if (
    needAutoCal &&
    !calibrating &&
    mqOk &&
    now >= AUTO_CAL_AFTER_MS
  ) {
    Serial.println(F("[MQ135] Automatic calibration started (30 s average)"));
    calibrateMQ();
  }

  updateAlerts(now);
  updateBackend(now);

  bool aqiValid = mqCalibratedReady();
  if (!alertActive && aqiValid && aqiValue > AQI_SCREEN_ON) {
    alertActive = true;
    goToScreen(SCR_AIR, now);
  } else if (
    alertActive &&
    (!aqiValid || aqiValue < AQI_SCREEN_OFF)
  ) {
    alertActive = false;
  }

  if (
    !sliding &&
    now - lastScreenSwitch >= SCREEN_HOLD_MS
  ) {
    goToScreen((currentScreen + 1) % SCR_COUNT, now);
  }

  updateLeds(now);
  updateBuzzer(now);

  if (now - lastLogMs >= LOG_MS) {
    lastLogMs = now;
    const char* sensorState =
      !mqOk ? "MQ135 ERROR" :
      warmingUp() ? "WARMING UP" :
      calibrating ? "CALIBRATING" :
      needAutoCal ? "NOT CALIBRATED" :
      !dhtOk ? "DHT ERROR" :
      "READY";

    float estPm25 = mqCalibratedReady() ? estimatePm25FromMq(aqiValue, gasPpm) : 0.0f;
    float estPm10 = mqCalibratedReady() ? estimatePm10FromMq(estPm25, aqiValue) : 0.0f;

    Serial.printf(
      "[SENSOR] %.0f mV | %.2f V | Rs %.2f | R0 %.2f | "
      "CO2e raw %.0f -> %.0f ppm | AQI %d | PM2.5~%.1f | PM10~%.1f | %s\n",
      mqMilliVolts,
      mqMilliVolts / 1000.0f * DIVIDER_RATIO,
      mqRs,
      mqR0,
      gasPpmRaw,
      gasPpm,
      aqiValue,
      estPm25,
      estPm10,
      sensorState
    );
    if (mqMilliVolts >= ADC_SATURATION_MV) {
      Serial.println(F("[MQ135] WARNING: GPIO34 near 3.1 V max - ADC saturated. "
                       "Check divider (needs ~10k top / 20k bottom) and DIVIDER_RATIO."));
    }
    Serial.printf(
      "[DHT11] %s | T %.1f C | H %.0f %%\n",
      dhtOk ? "OK" : "ERROR",
      tempC,
      humidity
    );
    Serial.printf(
      "[WIFI] %s | [BACKEND] %s\n",
      wifiState == NET_OK ? "CONNECTED" :
      wifiState == NET_CONNECTING ? "CONNECTING" :
      "DISCONNECTED",
      backendState == BACKEND_ONLINE ? "ONLINE" :
      backendState == BACKEND_OFFLINE ? "OFFLINE" :
      "NOT CHECKED"
    );
  }

  if (now - lastFrameMs >= FRAME_MS) {
    lastFrameMs = now;
    renderFrame(now);
  }
}

// =====================================================================
// SENSORS
// =====================================================================

void readDHT() {
  float t = dht.readTemperature();
  float h = dht.readHumidity();
  if (isnan(t) || isnan(h)) {
    if (++dhtFails >= 3) {
      dhtOk = false;
    }
    return;
  }
  dhtFails = 0;
  dhtOk = true;
  tempC = t;
  humidity = h;
}

const float PARA = 116.6020682f;
const float PARB = 2.769034857f;

const float CORA = 0.00035f;
const float CORB = 0.02718f;
const float CORC = 1.39538f;
const float CORD = 0.0018f;

float tempHumCorrection() {
  if (!dhtOk || isnan(tempC) || isnan(humidity)) {
    return 1.0f;
  }
  float corr =
    CORA * tempC * tempC -
    CORB * tempC +
    CORC -
    (humidity - 33.0f) * CORD;
  if (!isfinite(corr) || corr < 0.25f) return 0.25f;
  if (corr > 2.5f) return 2.5f;
  return corr;
}

void readMQ135() {
  uint32_t sum = 0;
  for (int i = 0; i < 16; i++) {
    sum += analogReadMilliVolts(PIN_MQ135);
  }
  mqMilliVolts = sum / 16.0f;
  float vSensor = mqMilliVolts / 1000.0f * DIVIDER_RATIO;

  mqOk = mqMilliVolts > 40;
  if (!mqOk) {
    return;
  }
  if (vSensor > MQ_VCC - 0.05f) {
    vSensor = MQ_VCC - 0.05f;
  }
  if (vSensor <= 0.01f) {
    mqOk = false;
    return;
  }

  float rlEff =
    MQ_RL_KOHM * DIVIDER_KOHM /
    (MQ_RL_KOHM + DIVIDER_KOHM);
  mqRs = rlEff * (MQ_VCC - vSensor) / vSensor;

  if (mqR0 > 0.01f && isfinite(mqRs)) {
    float corr = tempHumCorrection();
    float rsCorr = mqRs / corr;
    float raw = PARA * powf(rsCorr / mqR0, -PARB);
    if (isfinite(raw) && raw > 0.0f) {
      if (raw > MQ_PPM_RAW_MAX) raw = MQ_PPM_RAW_MAX;
      gasPpmRaw = raw;
      // Keep clean air at ~425, scale only the rise above it
      float ppm = ATMO_CO2_PPM + (raw - ATMO_CO2_PPM) * MQ_RESPONSE_SCALE;
      if (ppm < 300.0f) ppm = 300.0f;
      gasPpm = (gasPpm <= 0.0f)
        ? ppm
        : (gasPpm * 0.75f + ppm * 0.25f);
      aqiValue = aqiFromPpm(gasPpm);
    }
  }
}

// Starts a 30 s averaged calibration. The air at this moment is taken
// as clean air (425 ppm), so run it with a window open / outdoors.
void calibrateMQ() {
  if (!mqOk) {
    Serial.println(F("[MQ135] Cannot calibrate: sensor unavailable"));
    showToast("MQ135 NOT FOUND");
    return;
  }
  if (calibrating) {
    return;
  }
  calibrating = true;
  calCount = 0;
  calSum = 0.0f;
  showToast("CALIBRATING 30s");
  Serial.println(F("[MQ135] Calibrating: averaging 30 readings, keep air fresh"));
}

// Called once per MQ135 reading (1 s) while calibrating
void calibrationStep() {
  if (!mqOk || !isfinite(mqRs) || mqRs <= 0.0f) {
    return;
  }
  calSum += mqRs / tempHumCorrection();
  calCount++;
  if (calCount < CAL_SAMPLES) {
    return;
  }

  float rsAvg = calSum / calCount;
  float newR0 = rsAvg * powf(ATMO_CO2_PPM / PARA, 1.0f / PARB);
  calibrating = false;

  if (!isfinite(newR0) || newR0 <= 0.01f) {
    Serial.println(F("[MQ135] Calibration failed"));
    showToast("CAL FAILED");
    return;
  }
  mqR0 = newR0;
  needAutoCal = false;
  prefs.putFloat(R0_KEY, mqR0);
  gasPpm = 0.0f;
  gasPpmRaw = 0.0f;
  aqiValue = 0;
  readMQ135();
  showToast("CALIBRATED");
  Serial.printf("[MQ135] Calibrated R0 = %.2f kOhm (avg Rs %.2f)\n", mqR0, rsAvg);
}

void resetCalibration() {
  prefs.putFloat(R0_KEY, 0.0f);
  mqR0 = 0.0f;
  gasPpm = 0.0f;
  gasPpmRaw = 0.0f;
  aqiValue = 0;
  calibrating = false;
  needAutoCal = true;
  Serial.println(F("[MQ135] Saved R0 cleared; auto-calibrates again (30 s after boot)"));
}

// =====================================================================
// AQI & MQ135-DERIVED PARTICULATE ESTIMATES
// =====================================================================

int aqiFromPpm(float c) {
  if (!isfinite(c) || c <= 0.0f) return 0;

  struct Band {
    float cLo;
    float cHi;
    int iLo;
    int iHi;
  };

  // CO2-equivalent ppm -> 0..500 index (approximate, not official EPA AQI)
  static const Band bands[] = {
    {    0.0f,   600.0f,   0,  50 },  // GOOD: fresh air ~425 -> ~35
    {  600.0f,  1000.0f,  51, 100 },  // MODERATE: normal occupied room
    { 1000.0f,  1500.0f, 101, 150 },  // SENSITIVE: stuffy room
    { 1500.0f,  2500.0f, 151, 200 },  // UNHEALTHY: poor ventilation / fumes
    { 2500.0f,  5000.0f, 201, 300 },  // SEVERE: smoke / gas (>250 beeps)
    { 5000.0f, 10000.0f, 301, 500 },  // HAZARDOUS
    {10000.0f, 20000.0f, 501, 750 },  // extended so AQI 400 is still
    {20000.0f, 25000.0f, 751, 1000 }  // reachable after dividing by 2
  };
  const int bandCount = sizeof(bands) / sizeof(bands[0]);

  for (int i = 0; i < bandCount; i++) {
    if (c <= bands[i].cHi) {
      float span = bands[i].cHi - bands[i].cLo;
      if (span <= 0.0f) return bands[i].iLo;
      float t = (c - bands[i].cLo) / span;
      float val = bands[i].iLo + t * (bands[i].iHi - bands[i].iLo);
      val /= AQI_DIVISOR;                  // final AQI divided by 2
      if (val < 0.0f) val = 0.0f;
      if (val > 500.0f) val = 500.0f;
      return (int)(val + 0.5f);
    }
  }
  float top = 1000.0f / AQI_DIVISOR;
  return (int)((top > 500.0f ? 500.0f : top) + 0.5f);
}

int aqiLevel(int aqi) {
  if (aqi <= 50) return 0;
  if (aqi <= 100) return 1;
  if (aqi <= 150) return 2;
  if (aqi <= 200) return 3;
  if (aqi <= 300) return 4;
  return 5;
}

float estimatePm25FromMq(int aqi, float ppm) {
  if (!mqCalibratedReady() || aqi <= 0) return 0.0f;
  float fromAqi = aqi * 0.42f;
  float ppmFrac = fminf(fmaxf((ppm - 400.0f) / 4000.0f, 0.0f), 1.0f);
  float pm25 = fromAqi * (0.90f + 0.25f * ppmFrac);
  if (!isfinite(pm25) || pm25 < 0.0f) return 0.0f;
  if (pm25 > 250.0f) pm25 = 250.0f;
  return roundf(pm25 * 10.0f) / 10.0f;
}

float estimatePm10FromMq(float pm25, int aqi) {
  if (!mqCalibratedReady() || pm25 <= 0.0f) return 0.0f;
  float ratio = (aqi > 150) ? 1.55f : 1.35f;
  float pm10 = pm25 * ratio;
  if (!isfinite(pm10) || pm10 < pm25) pm10 = pm25;
  if (pm10 > 400.0f) pm10 = 400.0f;
  return roundf(pm10 * 10.0f) / 10.0f;
}

const char* aqiLabel(int aqi) {
  static const char* labels[] = {
    "GOOD",
    "MODERATE",
    "SENSITIVE",
    "UNHEALTHY",
    "SEVERE",
    "HAZARDOUS"
  };
  return labels[aqiLevel(aqi)];
}

const char* apiAqiLabel(int aqi) {
  static const char* labels[] = {
    "GOOD",
    "MODERATE",
    "UNHEALTHY",
    "VERY BAD",
    "HAZARDOUS",
    "HAZARDOUS+"
  };
  return labels[aqiLevel(aqi)];
}

bool useHttps() {
  return strncmp(API_BASE_URL, "https://", 8) == 0;
}

const char* ingestBlockReason() {
  if (!USE_WIFI) return "Wi-Fi disabled";
  if (wifiState != NET_OK) return "Wi-Fi not connected";
  if (warmingUp()) return "MQ135 warming up (first 30 s)";
  if (!mqOk) return "MQ135 not detected (< 40 mV on GPIO34)";
  if (calibrating) return "MQ135 calibrating (30 s)";
  if (needAutoCal || mqR0 <= 0.01f) return "MQ135 not calibrated yet (auto at 30 s)";
  if (!dhtOk || !isfinite(tempC) || !isfinite(humidity)) return "DHT11 read failing (check GPIO4)";
  if (time(nullptr) < 1700000000) return "Waiting for NTP time";
  return nullptr;
}

// =====================================================================
// SENSOR READINESS
// =====================================================================

bool warmingUp() {
  return millis() < WARMUP_MS;
}

bool mqCalibratedReady() {
  return !warmingUp() && mqOk && !needAutoCal && !calibrating && mqR0 > 0.01f;
}

bool sensorError() {
  return !dhtOk || !mqOk;
}

bool apiReady() {
  return
    USE_WIFI &&
    wifiState == NET_OK &&
    mqCalibratedReady() &&
    !sensorError() &&
    isfinite(tempC) &&
    isfinite(humidity);
}

// =====================================================================
// WIFI
// =====================================================================

void wifiBegin() {
  if (!USE_WIFI) {
    wifiState = NET_OFF;
    return;
  }
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  wifiState = NET_CONNECTING;
  wifiTryMs = millis();
  Serial.println(F("[WiFi] Connecting..."));
}

void wifiUpdate(unsigned long now) {
  if (!USE_WIFI) {
    return;
  }
  bool connected = WiFi.status() == WL_CONNECTED;
  if (connected) {
    if (wifiState != NET_OK) {
      wifiState = NET_OK;
      Serial.print(F("[WiFi] Connected: "));
      Serial.println(WiFi.localIP());
      if (!ntpStarted) {
        configTzTime(
          "<+0545>-5:45",
          "pool.ntp.org",
          "time.google.com",
          "time.cloudflare.com"
        );
        ntpStarted = true;
      }
    }
    return;
  }
  if (wifiState == NET_OK) {
    wifiState = NET_LOST;
    wifiTryMs = now;
    Serial.println(F("[WiFi] Connection lost"));
  }
  if (wifiState == NET_CONNECTING && now - wifiTryMs > 20000) {
    wifiState = NET_LOST;
    wifiTryMs = now;
  }
  if (wifiState == NET_LOST && now - wifiTryMs >= WIFI_RETRY_MS) {
    Serial.println(F("[WiFi] Reconnecting..."));
    WiFi.reconnect();
    wifiTryMs = now;
  }
}

// =====================================================================
// TIME SYNC (NTP + LAT/LNG CLOCK API + HTTP DATE FALLBACK)
// =====================================================================

const char* TIME_URL = "http://www.google.com/generate_204";

bool timeFromHttpDone = false;
unsigned long lastTimeTryMs = 0;

bool clockValid() {
  return time(nullptr) >= 1700000000;
}

static long daysFromCivil(int y, int m, int d) {
  y -= m <= 2;
  long era = (y >= 0 ? y : y - 399) / 400;
  unsigned yoe = (unsigned)(y - era * 400);
  unsigned doy = (153 * (m + (m > 2 ? -3 : 9)) + 2) / 5 + d - 1;
  unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  return era * 146097 + (long)doe - 719468;
}

bool syncTimeFromCoordApi() {
  WiFiClientSecure tls;
  tls.setInsecure();
  HTTPClient http;
  http.setTimeout(6000);
  http.setConnectTimeout(6000);

  char url[160];
  snprintf(
    url,
    sizeof(url),
    "https://timeapi.io/api/Time/current/coordinate?latitude=%.6f&longitude=%.6f",
    LATITUDE,
    LONGITUDE
  );

  if (!http.begin(tls, url)) {
    return false;
  }

  int code = http.GET();
  String body = (code > 0) ? http.getString() : "";
  http.end();

  if (code != 200 || body.length() == 0) {
    Serial.printf("[TIME] Coord clock API failed (HTTP %d)\n", code);
    return false;
  }

  DynamicJsonDocument doc(512);
  DeserializationError err = deserializeJson(doc, body);
  if (err) {
    Serial.printf("[TIME] Coord clock JSON error: %s\n", err.c_str());
    return false;
  }

  int yr = doc["year"] | 0;
  int mo = doc["month"] | 0;
  int dy = doc["day"] | 0;
  int hr = doc["hour"] | -1;
  int mi = doc["minute"] | -1;
  int se = doc["seconds"] | 0;

  if (yr < 2024 || mo < 1 || mo > 12 || dy < 1 || dy > 31 || hr < 0 || hr > 23 || mi < 0 || mi > 59) {
    return false;
  }

  time_t localAsEpoch =
    (time_t)daysFromCivil(yr, mo, dy) * 86400L +
    hr * 3600L + mi * 60L + se;
  time_t utcEpoch = localAsEpoch - (time_t)GMT_OFFSET_SEC;

  struct timeval tv = { utcEpoch, 0 };
  settimeofday(&tv, nullptr);
  Serial.printf(
    "[TIME] Clock set from Coord API (%.6f, %.6f): %04d-%02d-%02d %02d:%02d:%02d\n",
    LATITUDE, LONGITUDE, yr, mo, dy, hr, mi, se
  );
  return true;
}

bool syncTimeFromHttp() {
  WiFiClient plain;
  HTTPClient http;
  http.setTimeout(5000);
  http.setConnectTimeout(5000);
  if (!http.begin(plain, TIME_URL)) {
    return false;
  }
  const char* keys[] = { "Date" };
  http.collectHeaders(keys, 1);
  int code = http.GET();
  String date = http.header("Date");
  http.end();
  if (code <= 0 || date.length() < 20) {
    Serial.printf("[TIME] HTTP time failed (code %d)\n", code);
    return false;
  }
  char wd[4], mon[4];
  int day, year, hh, mm, ss;
  if (sscanf(date.c_str(), "%3s, %d %3s %d %d:%d:%d",
             wd, &day, mon, &year, &hh, &mm, &ss) != 7) {
    Serial.println("[TIME] Could not parse Date: " + date);
    return false;
  }
  static const char months[] = "JanFebMarAprMayJunJulAugSepOctNovDec";
  const char* mp = strstr(months, mon);
  if (!mp) {
    return false;
  }
  int month = (mp - months) / 3 + 1;
  time_t epoch =
    (time_t)daysFromCivil(year, month, day) * 86400L +
    hh * 3600L + mm * 60L + ss;
  struct timeval tv = { epoch, 0 };
  settimeofday(&tv, nullptr);
  Serial.println("[TIME] Clock set from HTTP: " + date);
  return true;
}

void timeUpdate(unsigned long now) {
  if (!USE_WIFI || wifiState != NET_OK || !ntpStarted) {
    return;
  }
  static bool announced = false;
  if (clockValid()) {
    if (!announced) {
      announced = true;
      struct tm t;
      if (getLocalTime(&t, 0)) {
        Serial.printf(
          "[TIME] Clock OK: %04d-%02d-%02d %02d:%02d:%02d (Nepal)\n",
          t.tm_year + 1900, t.tm_mon + 1, t.tm_mday,
          t.tm_hour, t.tm_min, t.tm_sec
        );
      }
      showToast("TIME SYNCED");
    }
    return;
  }
  if (now - lastTimeTryMs < (timeFromHttpDone ? 10000UL : 3000UL)) {
    return;
  }
  lastTimeTryMs = now;
  timeFromHttpDone = true;
  Serial.println(F("[TIME] NTP not ready, syncing by lat/lng clock API..."));
  if (!syncTimeFromCoordApi()) {
    syncTimeFromHttp();
  }
}

void markBackendOnline() {
  bool wasOffline = backendState == BACKEND_OFFLINE;
  backendState = BACKEND_ONLINE;
  backendEverConnected = true;
  lastBackendSuccessMs = millis();
  if (wasOffline) {
    Serial.println(F("[BACKEND] Connection recovered"));
    backendRecoveryFlash = true;
    recoveryFlashStartMs = millis();
    digitalWrite(BUZZER, HIGH);
    delay(60);
    digitalWrite(BUZZER, LOW);
  }
}

void markBackendOffline(const char* reason) {
  bool newlyOffline = backendState != BACKEND_OFFLINE;
  backendState = BACKEND_OFFLINE;
  if (newlyOffline) {
    Serial.print(F("[BACKEND] OFFLINE: "));
    Serial.println(reason);
  }
}

// Blocking double blink BEFORE each HTTP call. The HTTP call itself
// blocks the loop, so a timer-based blink would never be seen.
void blinkGreenTwice() {
  for (int i = 0; i < 2; i++) {
    digitalWrite(GREEN_LED, HIGH);
    delay(120);
    digitalWrite(GREEN_LED, LOW);
    delay(120);
  }
}

// =====================================================================
// API: SENSOR INGESTION
// =====================================================================

bool sendSensorData() {
  const char* blocked = ingestBlockReason();
  if (blocked) {
    Serial.printf("[API] Ingest skipped: %s\n", blocked);
    return false;
  }
  time_t timestamp = time(nullptr);

  WiFiClientSecure secureClient;
  secureClient.setInsecure();
  WiFiClient plainClient;
  WiFiClient& client = useHttps() ? (WiFiClient&)secureClient : plainClient;

  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.setConnectTimeout(HTTP_TIMEOUT_MS);

  String url = String(API_BASE_URL) + INGEST_ENDPOINT;
  if (!http.begin(client, url)) {
    markBackendOffline("HTTP initialization failed");
    return false;
  }

  http.addHeader("Content-Type", "application/json");
  http.addHeader("ngrok-skip-browser-warning", "true");

  float estPm25 = estimatePm25FromMq(aqiValue, gasPpm);
  float estPm10 = estimatePm10FromMq(estPm25, aqiValue);

  DynamicJsonDocument doc(768);
  doc["nodeId"] = NODE_ID;
  doc["signature"] = SIGNATURE;
  doc["timestamp"] = (long long)timestamp;

  JsonObject payload = doc.createNestedObject("payload");
  payload["temperature"] = roundf(tempC * 10.0f) / 10.0f;
  payload["humidity"] = roundf(humidity * 10.0f) / 10.0f;
  payload["pm25"] = estPm25;
  payload["pm10"] = estPm10;
  payload["aqi"] = aqiValue;
  payload["aqiLevel"] = apiAqiLabel(aqiValue);

  JsonObject location = payload.createNestedObject("location");
  location["lat"] = serialized(String(LATITUDE, 6));
  location["lng"] = serialized(String(LONGITUDE, 6));

  String json;
  serializeJson(doc, json);

  // Blink GREEN_LED twice on every ingest call
  blinkGreenTwice();

  Serial.println();
  Serial.println(F("[API] Sending sensor data"));
  Serial.println(json);

  int code = http.POST(json);
  String response = "";
  if (code > 0) {
    response = http.getString();
  }
  http.end();

  Serial.printf("[API] Ingest HTTP status: %d\n", code);
  if (response.length() > 0) {
    Serial.println("[API] Response: " + response);
  }

  if (code >= 200 && code < 300) {
    Serial.println(F("[API] Ingest ACCEPTED"));
    markBackendOnline();
    return true;
  }
  if (code > 0) {
    Serial.printf(
      "[API] Ingest REJECTED by server (HTTP %d) - read the response above\n",
      code
    );
    return false;
  }

  Serial.printf(
    "[API] Ingest connection error: %s\n",
    http.errorToString(code).c_str()
  );
  markBackendOffline("Ingestion request failed or timed out");
  return false;
}

// =====================================================================
// API: FETCH REWARD
// =====================================================================

bool fetchReward() {
  if (!USE_WIFI || wifiState != NET_OK) {
    return false;
  }

  WiFiClientSecure secureClient;
  secureClient.setInsecure();
  WiFiClient plainClient;
  WiFiClient& client = useHttps() ? (WiFiClient&)secureClient : plainClient;

  HTTPClient http;
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.setConnectTimeout(HTTP_TIMEOUT_MS);

  String url = String(API_BASE_URL) + REWARD_ENDPOINT;
  if (!http.begin(client, url)) {
    markBackendOffline("Reward HTTP initialization failed");
    return false;
  }
  http.addHeader("ngrok-skip-browser-warning", "true");

  // Blink GREEN_LED twice on every reward call
  blinkGreenTwice();

  Serial.printf(
    "[API] GET %s  (free heap %u)\n",
    url.c_str(),
    (unsigned)ESP.getFreeHeap()
  );

  int code = http.GET();
  String response = "";
  if (code > 0) {
    response = http.getString();
  }
  http.end();

  Serial.printf("[API] Reward HTTP status: %d\n", code);
  if (response.length() > 0) {
    Serial.println("[API] Reward response: " + response);
  }

  if (code <= 0) {
    Serial.printf(
      "[API] Reward connection error: %s\n",
      http.errorToString(code).c_str()
    );
    markBackendOffline("Reward request failed or timed out");
    return false;
  }
  if (code < 200 || code >= 300) {
    markBackendOffline("Reward endpoint returned HTTP error");
    return false;
  }

  DynamicJsonDocument doc(1024);
  DeserializationError error = deserializeJson(doc, response);
  if (error) {
    Serial.printf("[API] Reward reply is not JSON (%s)\n", error.c_str());
    if (response.indexOf("ngrok") >= 0) {
      Serial.println(F("[API] -> This is an ngrok page, not your backend. Is the tunnel running?"));
    }
    markBackendOffline("Invalid reward JSON");
    return false;
  }
  if (!doc["success"].as<bool>()) {
    markBackendOffline("Backend returned unsuccessful response");
    return false;
  }

  JsonVariant rewardValue = doc["data"]["reward"];
  if (rewardValue.isNull()) {
    markBackendOffline("Reward field missing");
    return false;
  }

  float newReward = rewardValue.as<float>();
  if (!isfinite(newReward) || newReward < 0) {
    markBackendOffline("Invalid reward value");
    return false;
  }

  rewardsEarned = newReward;
  rewardReceived = true;
  markBackendOnline();
  Serial.printf("[REWARD] Backend balance: %.3f\n", rewardsEarned);
  return true;
}

// =====================================================================
// API SCHEDULER
// =====================================================================

void updateBackend(unsigned long now) {
  if (!USE_WIFI || wifiState != NET_OK || apiBusy) {
    return;
  }
  static bool rewardTried = false;
  static unsigned long lastBlockLogMs = 0;
  apiBusy = true;

  unsigned long rewardWait =
    rewardReceived ? REWARD_INTERVAL_MS : REWARD_RETRY_MS;
  if (!rewardTried || now - lastRewardMs >= rewardWait) {
    rewardTried = true;
    lastRewardMs = now;
    Serial.println();
    Serial.println(F("---------- REWARD ----------"));
    fetchReward();
  }

  const char* blocked = ingestBlockReason();
  if (blocked) {
    if (now - lastBlockLogMs >= 10000) {
      lastBlockLogMs = now;
      Serial.printf("[API] Ingest waiting: %s\n", blocked);
    }
  } else if (!apiStarted || now - lastApiMs >= API_INTERVAL_MS) {
    apiStarted = true;
    lastApiMs = now;
    Serial.println();
    Serial.println(F("========== INGEST =========="));
    if (sendSensorData()) {
      // Refresh reward right after every accepted ingest
      lastRewardMs = millis();
      Serial.println(F("---------- REWARD (after ingest) ----------"));
      fetchReward();
    }
    Serial.println(F("============================"));
  }

  apiBusy = false;
}

// =====================================================================
// LOCAL ALERTS
// =====================================================================

void updateAlerts(unsigned long now) {
  bool tempHigh = dhtOk && !isnan(tempC) && tempC >= 50.0f;
  if (tempHigh) {
    if (temperatureAlertSince == 0) {
      temperatureAlertSince = now;
    }
    if (now - temperatureAlertSince >= 3000) {
      criticalTemperature = true;
    }
  } else {
    temperatureAlertSince = 0;
    criticalTemperature = false;
  }

  bool ready = mqCalibratedReady();

  // AQI > 250 for 3 s -> beeping
  if (ready && aqiValue > AQI_BEEP_ON) {
    if (aqiAlertSince == 0) {
      aqiAlertSince = now;
    }
    if (now - aqiAlertSince >= 3000) {
      highAqiConfirmed = true;
    }
  } else if (!ready || aqiValue < AQI_BEEP_OFF) {
    aqiAlertSince = 0;
    highAqiConfirmed = false;
  }

  // AQI > 400 for 3 s -> continuous
  if (ready && aqiValue > AQI_CONT_ON) {
    if (aqiSevereSince == 0) {
      aqiSevereSince = now;
    }
    if (now - aqiSevereSince >= 3000) {
      severeAqiConfirmed = true;
    }
  } else if (!ready || aqiValue < AQI_CONT_OFF) {
    aqiSevereSince = 0;
    severeAqiConfirmed = false;
  }
}

// =====================================================================
// LED STATE MACHINE
// =====================================================================

void updateLeds(unsigned long now) {
  bool g = false;
  bool r = false;

  if (criticalTemperature) {
    bool phase = (now / 100) % 2;
    g = false;
    r = phase;
  } else if (sensorError()) {
    g = r = (now / 150) % 2;
  } else if (warmingUp() || needAutoCal || calibrating) {
    g = (now / 500) % 2;
    r = !g;
  } else if (wifiState == NET_CONNECTING) {
    g = (now / 500) % 2;
  } else if (wifiState == NET_LOST) {
    unsigned long phase = now % 3000;
    g =
      (phase < 300) &&
      (phase < 80 || (phase >= 160 && phase < 240));
    r = false;
  } else {
    int lvl = aqiLevel(aqiValue);
    if (lvl == 0) {
      g = true;
    } else if (lvl == 1) {
      g = true;
      r = true;
    } else if (lvl == 2) {
      r = true;
    } else if (lvl == 3) {
      r = (now / 500) % 2;
    } else {
      r = (now / 120) % 2;
    }

    if (backendState == BACKEND_OFFLINE) {
      unsigned long phase = now % 3000;
      r =
        (phase < 400) &&
        (phase < 100 || (phase >= 200 && phase < 300));
      if (highAqiConfirmed) {
        r = (now / 120) % 2;
      }
    }

    if (backendRecoveryFlash) {
      unsigned long elapsed = now - recoveryFlashStartMs;
      if (elapsed < 1200) {
        unsigned long phase = elapsed % 400;
        g =
          phase < 80 ||
          (phase >= 140 && phase < 220) ||
          (phase >= 280 && phase < 360);
      } else {
        backendRecoveryFlash = false;
      }
    }
  }

  digitalWrite(GREEN_LED, g ? HIGH : LOW);
  digitalWrite(RED_LED, r ? HIGH : LOW);
}

// =====================================================================
// BUZZER PRIORITY
// =====================================================================

void updateBuzzer(unsigned long now) {
  bool beep = false;

  if (severeAqiConfirmed) {
    // AQI > 400: continuous
    beep = true;
  } else if (criticalTemperature) {
    unsigned long phase = now % 1500;
    beep = phase < 250 || (phase >= 450 && phase < 700);
  } else if (highAqiConfirmed) {
    // AQI > 250: double beep every second
    unsigned long phase = now % 1000;
    beep = phase < 120 || (phase >= 240 && phase < 360);
  } else if (backendState == BACKEND_OFFLINE) {
    if (lastBackendWarningMs == 0 || now - lastBackendWarningMs >= 30000) {
      unsigned long phase = now % 30000;
      if (phase < 120) {
        beep = true;
        lastBackendWarningMs = now;
      }
    }
  }

  digitalWrite(BUZZER, beep ? HIGH : LOW);
}

// =====================================================================
// INPUT
// =====================================================================

void handleInput(unsigned long now) {
  bool s = digitalRead(PIN_BOOT_BTN);
  if (s == LOW && btnPrev == HIGH) {
    btnDownMs = now;
    btnLongDone = false;
  }
  if (s == LOW && !btnLongDone && now - btnDownMs > 3000) {
    btnLongDone = true;
    if (warmingUp()) {
      showToast("WAIT: WARMING UP");
    } else {
      calibrateMQ();
    }
  }
  if (s == HIGH && btnPrev == LOW && !btnLongDone && now - btnDownMs > 30) {
    goToScreen((currentScreen + 1) % SCR_COUNT, now);
  }
  btnPrev = s;

  while (Serial.available()) {
    char c = Serial.read();
    if (c == 'n') {
      goToScreen((currentScreen + 1) % SCR_COUNT, now);
    }
    if (c == 'c' && !warmingUp()) {
      calibrateMQ();
    }
    if (c == 'x') {
      resetCalibration();
      showToast("R0 RESET");
    }
    if (c == 't' && wifiState == NET_OK) {
      if (syncTimeFromCoordApi() || syncTimeFromHttp()) {
        showToast("TIME SYNCED");
      } else {
        showToast("TIME ERR");
      }
    }
    if (c == 'r' && wifiState == NET_OK && !apiBusy) {
      apiBusy = true;
      fetchReward();
      apiBusy = false;
    }
    if (c == 'i' && wifiState == NET_OK && !apiBusy) {
      apiBusy = true;
      sendSensorData();
      apiBusy = false;
    }
    if (c == 's') {
      Serial.println(F("[DEBUG] Backend status"));
      Serial.println(
        backendState == BACKEND_ONLINE ? "ONLINE" :
        backendState == BACKEND_OFFLINE ? "OFFLINE" :
        "UNKNOWN"
      );
    }
  }
}

void showToast(const char* msg) {
  strncpy(toastMsg, msg, sizeof(toastMsg) - 1);
  toastMsg[sizeof(toastMsg) - 1] = 0;
  toastUntil = millis() + 2000;
}

void goToScreen(int s, unsigned long now) {
  lastScreenSwitch = now;
  if (s == currentScreen) {
    return;
  }
  prevScreen = currentScreen;
  currentScreen = s;
  sliding = true;
  slideStartMs = now;
}

// =====================================================================
// CLOCK
// =====================================================================

int dayOfWeek(int y, int m, int d) {
  static const int t[] = { 0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4 };
  if (m < 3) {
    y--;
  }
  return (y + y / 4 - y / 100 + y / 400 + t[m - 1] + d) % 7;
}

void setClockFromCompileTime() {
  const char* d = __DATE__;
  const char* t = __TIME__;
  static const char months[] = "JanFebMarAprMayJunJulAugSepOctNovDec";
  char mon[4] = { d[0], d[1], d[2], 0 };
  const char* monthPosition = strstr(months, mon);
  monthVal = (monthPosition == nullptr) ? 1 : ((monthPosition - months) / 3 + 1);
  dayVal = atoi(d + 4);
  yearVal = atoi(d + 7);
  hourVal = atoi(t);
  minuteVal = atoi(t + 3);
  secondVal = atoi(t + 6);
  weekdayIdx = dayOfWeek(yearVal, monthVal, dayVal);
}

int daysInMonth(int m, int y) {
  static const int d[] = { 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31 };
  if (m == 2 && ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0)) {
    return 29;
  }
  return d[m - 1];
}

void tickClock() {
  if (ntpStarted) {
    struct tm t;
    if (getLocalTime(&t, 0)) {
      yearVal = t.tm_year + 1900;
      monthVal = t.tm_mon + 1;
      dayVal = t.tm_mday;
      weekdayIdx = t.tm_wday;
      hourVal = t.tm_hour;
      minuteVal = t.tm_min;
      secondVal = t.tm_sec;
      return;
    }
  }
  if (++secondVal < 60) return;
  secondVal = 0;
  if (++minuteVal < 60) return;
  minuteVal = 0;
  if (++hourVal < 24) return;
  hourVal = 0;
  weekdayIdx = (weekdayIdx + 1) % 7;
  if (++dayVal <= daysInMonth(monthVal, yearVal)) return;
  dayVal = 1;
  if (++monthVal <= 12) return;
  monthVal = 1;
  yearVal++;
}

// =====================================================================
// OLED BOOT SPLASH
// =====================================================================

void bootSplash() {
  for (int y = 0; y <= SCREEN_HEIGHT; y += 4) {
    display.clearDisplay();
    display.setFont(&FreeSansBold18pt7b);
    printCenter(64, 36, "baayu");
    display.setFont(NULL);
    printCenter(64, 46, ".xyz");
    display.fillRect(0, y, SCREEN_WIDTH, SCREEN_HEIGHT - y, BG);
    display.display();
    delay(15);
  }
  delay(1200);
}

// =====================================================================
// OLED RENDERING
// =====================================================================

void renderFrame(unsigned long now) {
  display.clearDisplay();
  if (sliding) {
    float t = (now - slideStartMs) / (float)SLIDE_MS;
    if (t >= 1.0f) {
      sliding = false;
    } else {
      float e = 1.0f - (1.0f - t) * (1.0f - t) * (1.0f - t);
      int off = (int)(e * SCREEN_WIDTH);
      drawScreen(prevScreen, -off, now);
      drawScreen(currentScreen, SCREEN_WIDTH - off, now);
    }
  }
  if (!sliding) {
    drawScreen(currentScreen, 0, now);
  }
  drawPager();
  if (now < toastUntil) {
    drawToast();
  }
  display.display();
}

void drawScreen(int s, int ox, unsigned long now) {
  if (s == SCR_CLOCK) {
    drawClockScreen(ox, now);
  } else if (s == SCR_AIR) {
    drawAirScreen(ox, now);
  } else {
    drawRewardsScreen(ox);
  }
}

void drawHeader(int ox, const char* title) {
  display.setFont(NULL);
  printAt(ox + 2, 1, title);
  display.drawFastHLine(ox, 10, SCREEN_WIDTH, FG);
}

void drawPager() {
  for (int i = 0; i < SCR_COUNT; i++) {
    int x = 56 + i * 8;
    if (i == currentScreen) {
      display.fillCircle(x, 61, 2, FG);
    } else {
      display.drawCircle(x, 61, 1, FG);
    }
  }
}

void drawToast() {
  display.setFont(NULL);
  int w = textWidth(toastMsg) + 12;
  int x = (SCREEN_WIDTH - w) / 2;
  display.fillRoundRect(x - 2, 21, w + 4, 20, 4, BG);
  display.fillRoundRect(x, 23, w, 16, 3, FG);
  display.setTextColor(BG);
  printCenter(64, 27, toastMsg);
  display.setTextColor(FG);
}

// =====================================================================
// WIFI ICON
// =====================================================================

void drawWifiIcon(int x, int y, unsigned long now) {
  if (wifiState == NET_OFF) return;
  bool show = wifiState == NET_OK || ((now / 500) % 2);
  if (!show) return;

  display.fillCircle(x, y, 1, FG);
  display.drawCircleHelper(x, y, 4, 0x1 | 0x2, FG);
  display.drawCircleHelper(x, y, 7, 0x1 | 0x2, FG);
  if (wifiState != NET_OK) {
    display.drawLine(x + 6, y - 2, x + 9, y + 1, FG);
    display.drawLine(x + 9, y - 2, x + 6, y + 1, FG);
  }
}

// =====================================================================
// SCREEN 1: CLOCK
// =====================================================================

void drawClockScreen(int ox, unsigned long now) {
  drawHeader(ox, "baayu.xyz");
  drawWifiIcon(ox + 112, 8, now);
  if (!clockValid()) {
    display.setFont(&FreeSansBold18pt7b);
    printCenter(ox + 64, 38, "--:--");
    display.setFont(NULL);
    printCenter(
      ox + 64,
      49,
      wifiState == NET_OK ? "SYNCING TIME..." : "WAITING FOR WIFI"
    );
    return;
  }

  int h12 = hourVal % 12;
  if (h12 == 0) h12 = 12;
  const char* ampm = hourVal < 12 ? "AM" : "PM";

  char hm[8], ss[4];
  snprintf(hm, sizeof(hm), "%d:%02d", h12, minuteVal);
  snprintf(ss, sizeof(ss), "%02d", secondVal);

  display.setFont(&FreeSansBold18pt7b);
  int wTime = textWidth(hm);
  display.setFont(&FreeSansBold9pt7b);
  int wSec = textWidth("00");
  int x = ox + (SCREEN_WIDTH - (wTime + 8 + wSec)) / 2;
  int colX = x + wTime + 8;

  display.setFont(&FreeSansBold18pt7b);
  printAt(x, 38, hm);
  display.setFont(NULL);
  printCenter(colX + wSec / 2, 15, ampm);
  display.setFont(&FreeSansBold9pt7b);
  printAt(colX, 38, ss);

  const int bx = ox + 4;
  const int bw = 120;
  int fill = (secondVal * bw) / 59;
  for (int i = 0; i < bw; i += 2) {
    display.drawPixel(bx + i, 43, FG);
  }
  display.fillRect(bx, 42, fill, 3, FG);
  for (int q = 0; q <= 4; q++) {
    display.drawFastVLine(bx + q * (bw - 1) / 4, 41, 5, FG);
  }

  char date[24];
  snprintf(date, sizeof(date), "%s, %d %s %d", DAYS[weekdayIdx], dayVal, MONTHS[monthVal], yearVal);
  display.setFont(NULL);
  printCenter(ox + 64, 49, date);
}

// =====================================================================
// SCREEN 2: AIR
// =====================================================================

void drawAirScreen(int ox, unsigned long now) {
  drawHeader(ox, "AIR QUALITY");
  char buf[16];
  bool warm = warmingUp();
  bool ready = mqCalibratedReady();

  display.setFont(NULL);
  if (warm) {
    unsigned long left = (WARMUP_MS - millis()) / 1000;
    snprintf(buf, sizeof(buf), "%lu:%02lu", left / 60, left % 60);
  } else if (calibrating) {
    snprintf(buf, sizeof(buf), "CAL %d/%d", calCount, CAL_SAMPLES);
  } else if (needAutoCal && millis() < AUTO_CAL_AFTER_MS) {
    unsigned long left = (AUTO_CAL_AFTER_MS - millis()) / 1000;
    snprintf(buf, sizeof(buf), "CAL %lu:%02lu", left / 60, left % 60);
  } else if (ready) {
    // CO2-equivalent ppm estimated from the MQ135
    if (gasPpm > 9999) {
      strcpy(buf, "9999+CO2e");
    } else {
      snprintf(buf, sizeof(buf), "%d CO2e", (int)(gasPpm + 0.5f));
    }
  } else {
    snprintf(buf, sizeof(buf), "%dmV", (int)(mqMilliVolts + 0.5f));
  }
  printRight(ox + 127, 1, buf);

  if (ready) {
    snprintf(buf, sizeof(buf), "%d", aqiValue);
    display.setFont(&FreeSansBold18pt7b);
  } else {
    snprintf(buf, sizeof(buf), "%d", (int)(mqMilliVolts + 0.5f));
    display.setFont(mqMilliVolts >= 1000 ? &FreeSansBold12pt7b : &FreeSansBold18pt7b);
  }
  printCenter(ox + 32, 38, buf);

  display.setFont(NULL);
  printAt(ox + 67, 14, ready ? "AQI" : "mV");
  int lvl = ready ? aqiLevel(aqiValue) : -1;
  int warmFill = warm ? (int)(millis() * 6 / WARMUP_MS) : -1;

  for (int i = 0; i < 6; i++) {
    int bx = ox + 87 + i * 7;
    bool on = ready ? (i <= lvl) : (i < warmFill);
    if (on) {
      display.fillRect(bx, 15, 5, 6, FG);
    } else {
      display.drawRect(bx, 15, 5, 6, FG);
    }
  }

  const char* label =
    !mqOk ? "NO MQ135" :
    warm ? "WARM-UP" :
    calibrating ? "CAL..." :
    needAutoCal ? "CALIBRATE" :
    aqiLabel(aqiValue);

  bool blink = (alertActive && ready) || !mqOk;
  bool filled = !blink || ((now / 400) % 2 == 0);
  if (filled) {
    display.fillRoundRect(ox + 67, 24, 60, 13, 3, FG);
    display.setTextColor(BG);
  } else {
    display.drawRoundRect(ox + 67, 24, 60, 13, 3, FG);
  }
  printCenter(ox + 97, 27, label);
  display.setTextColor(FG);

  display.drawFastHLine(ox, 41, SCREEN_WIDTH, FG);
  display.drawFastVLine(ox + 64, 41, 15, FG);

  display.drawRoundRect(ox + 4, 44, 4, 8, 2, FG);
  display.fillCircle(ox + 5, 53, 2, FG);
  if (dhtOk && !isnan(tempC)) {
    snprintf(buf, sizeof(buf), "%.1f", tempC);
  } else {
    strcpy(buf, "--");
  }
  display.setFont(&FreeSansBold9pt7b);
  printAt(ox + 13, 56, buf);
  int dx = display.getCursorX();
  display.drawCircle(dx + 2, 45, 1, FG);
  display.setFont(NULL);
  printAt(dx + 5, 44, "C");

  display.fillCircle(ox + 74, 52, 3, FG);
  display.fillTriangle(ox + 71, 51, ox + 77, 51, ox + 74, 44, FG);
  if (dhtOk && !isnan(humidity)) {
    snprintf(buf, sizeof(buf), "%d", (int)(humidity + 0.5f));
  } else {
    strcpy(buf, "--");
  }
  display.setFont(&FreeSansBold9pt7b);
  printAt(ox + 83, 56, buf);
  int hx = display.getCursorX();
  display.setFont(NULL);
  printAt(hx + 2, 44, "%");
}

// =====================================================================
// SCREEN 3: REWARDS
// =====================================================================

void drawRewardsScreen(int ox) {
  drawHeader(ox, "REWARDS");
  display.setFont(NULL);
  printRight(ox + 127, 1, NODE_NAME);

  display.setFont(NULL);
  printCenter(ox + 64, 14, "TOTAL EARNED");

  char buf[20];
  snprintf(buf, sizeof(buf), "%.3f", rewardsEarned);
  display.setFont(&FreeSansBold18pt7b);
  if (textWidth(buf) > 124) {
    display.setFont(&FreeSansBold12pt7b);
  }
  printCenter(ox + 64, 47, buf);

  char sub[28];
  const char* statusTag =
    rewardReceived ? "BAAYU" :
    wifiState == NET_OK ? "SYNCING..." : "NO WIFI";
  snprintf(sub, sizeof(sub), "%s %s", NODE_ID, statusTag);

  display.setFont(NULL);
  printCenter(ox + 64, 51, sub);
}

// =====================================================================
// HELPERS
// =====================================================================

int textWidth(const char* s) {
  int16_t x1, y1;
  uint16_t w, h;
  display.getTextBounds(s, 0, 0, &x1, &y1, &w, &h);
  return w;
}

void printAt(int x, int y, const char* s) {
  display.setCursor(x, y);
  display.print(s);
}

void printCenter(int cx, int y, const char* s) {
  int16_t x1, y1;
  uint16_t w, h;
  display.getTextBounds(s, 0, y, &x1, &y1, &w, &h);
  display.setCursor(cx - x1 - (int)w / 2, y);
  display.print(s);
}

void printRight(int xr, int y, const char* s) {
  int16_t x1, y1;
  uint16_t w, h;
  display.getTextBounds(s, 0, y, &x1, &y1, &w, &h);
  display.setCursor(xr - x1 - (int)w + 1, y);
  display.print(s);
}
