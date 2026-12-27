/*
  AI Adaptive Multisensor Platform | EDI Group 12 | Original ESP32 DevKit, USB serial
  Print one line of JSON per sample. No network or actuator control.
  See Sketch-guide.md before connecting 5 V modules or uploading.
*/
#include <Arduino.h>
#include <math.h>

// Select ONLY the sensors that are physically connected. Use 1 for on, 0 for off.
#define ENABLE_ULTRASONIC 1
#define ENABLE_FLOAT      0
#define ENABLE_CONTACT    0
#define ENABLE_RAIN       0
#define ENABLE_DS18B20    0

// Check the physical wiring before enabling either analog input.
// 0 = original EDI channel list (float 34, contact 32).
// 1 = ESP32-Water-Monitor-Checked.ckt (float 32, contact 34).
#define USE_CHECKED_CIRCUIT 0

// Keep these unset to forward raw data for calibration in the dashboard.
// Enter your measurements here only if you want this sketch to convert them.
constexpr float EMPTY_DISTANCE_CM = -1.0f;  // Sensor face to bottom of empty tank
constexpr float DEPTH_CM          = -1.0f;  // Usable height from bottom to full
constexpr int FLOAT_EMPTY_ADC = -1;
constexpr int FLOAT_FULL_ADC  = -1;
constexpr int CONTACT_DRY_ADC = -1;
constexpr int CONTACT_WET_ADC = -1;
constexpr int RAIN_DRY_ADC    = -1;
constexpr int RAIN_WET_ADC    = -1;

// Conservative limits for JSN-SR04T pulse mode. Check your exact revision.
constexpr float MIN_ECHO_CM = 25.0f;
constexpr float MAX_ECHO_CM = 450.0f;
constexpr uint8_t PIN_TRIG = 18, PIN_ECHO = 19;
constexpr uint8_t PIN_FLOAT = USE_CHECKED_CIRCUIT ? 32 : 34;
constexpr uint8_t PIN_CONTACT = USE_CHECKED_CIRCUIT ? 34 : 32;
constexpr uint8_t PIN_RAIN = 35;
constexpr uint8_t PIN_TEMP = 4;
constexpr uint32_t PERIOD_MS = 2000;

#if ENABLE_DS18B20
#include <OneWire.h>
#include <DallasTemperature.h>
OneWire temperatureBus(PIN_TEMP);
DallasTemperature thermometer(&temperatureBus);
#endif

float distanceCm() {
#if ENABLE_ULTRASONIC
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(4);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(20);
  digitalWrite(PIN_TRIG, LOW);
  const unsigned long pulseUs = pulseIn(PIN_ECHO, HIGH, 38000UL);
  if (!pulseUs) return NAN;
  const float cm = pulseUs / 58.0f;
  return cm >= MIN_ECHO_CM && cm <= MAX_ECHO_CM ? cm : NAN;
#else
  return NAN;
#endif
}

float ultrasonicLevel(float cm) {
  if (!isfinite(cm) || DEPTH_CM <= 0 || EMPTY_DISTANCE_CM <= 0) return NAN;
  const float level = EMPTY_DISTANCE_CM - cm;
  return level >= 0 && level <= DEPTH_CM ? level : NAN;
}

int medianAdc(uint8_t pin, bool enabled) {
  if (!enabled) return -1;
  int samples[7];
  for (int i = 0; i < 7; ++i) {
    const int reading = analogRead(pin);
    int j = i;
    while (j > 0 && samples[j - 1] > reading) {
      samples[j] = samples[j - 1];
      --j;
    }
    samples[j] = reading;
    delay(2);
  }
  return samples[3];
}

// Endpoints may increase or decrease. Reject missing or indistinct calibration.
float positionRatio(int reading, int a, int b) {
  if (reading < 0 || reading > 4095 || a < 0 || a > 4095 || b < 0 || b > 4095) return NAN;
  if (abs(b - a) < 32) return NAN;
  return float(reading - a) / float(b - a);
}

float floatLevel(int reading) {
  const float ratio = positionRatio(reading, FLOAT_EMPTY_ADC, FLOAT_FULL_ADC);
  if (!isfinite(ratio) || ratio < 0 || ratio > 1 || DEPTH_CM <= 0) return NAN;
  return DEPTH_CM * ratio;
}

// Values in the middle band are inconclusive. Preserve null in that case.
int wetState(int reading, int dry, int wet) {
  const float ratio = positionRatio(reading, dry, wet);
  if (!isfinite(ratio) || ratio < -0.20f || ratio > 1.20f) return -1;
  if (ratio <= 0.35f) return 0;
  if (ratio >= 0.65f) return 1;
  return -1;
}

float waterTemperature() {
#if ENABLE_DS18B20
  // One externally powered three-wire probe on this bus.
  thermometer.requestTemperatures();
  const float c = thermometer.getTempCByIndex(0);
  // 85 C is also the DS18B20 power-on register value. Fail closed here.
  if (c == DEVICE_DISCONNECTED_C || c == 85.0f || c < -55.0f || c > 125.0f) return NAN;
  return c;
#else
  return NAN;
#endif
}

void writeNumber(float v) {
  if (isfinite(v)) Serial.print(v, 2);
  else Serial.print("null");
}

void writeAdc(int v) {
  if (v >= 0 && v <= 4095) Serial.print(v);
  else Serial.print("null");
}

void writeState(int state) {
  Serial.print(state < 0 ? "null" : state ? "true" : "false");
}

void setup() {
  Serial.begin(115200);
  analogReadResolution(12);
#if ENABLE_ULTRASONIC
  pinMode(PIN_TRIG, OUTPUT);
  digitalWrite(PIN_TRIG, LOW);
  pinMode(PIN_ECHO, INPUT_PULLDOWN);
#endif
#if ENABLE_DS18B20
  thermometer.begin();
  thermometer.setWaitForConversion(true);
#endif
}

void loop() {
  const uint32_t started = millis();
  const float temp = waterTemperature();
  const float distance = distanceCm();
  const int position = medianAdc(PIN_FLOAT, ENABLE_FLOAT);
  const int contact = medianAdc(PIN_CONTACT, ENABLE_CONTACT);
  const int rain = medianAdc(PIN_RAIN, ENABLE_RAIN);

  Serial.print("{\"ultrasonic_cm\":");
  writeNumber(ultrasonicLevel(distance));
  Serial.print(",\"float_cm\":");
  writeNumber(floatLevel(position));
  Serial.print(",\"contact\":");
  writeState(wetState(contact, CONTACT_DRY_ADC, CONTACT_WET_ADC));
  Serial.print(",\"rain\":");
  writeState(wetState(rain, RAIN_DRY_ADC, RAIN_WET_ADC));
  Serial.print(",\"temp_c\":");
  writeNumber(temp);
  Serial.print(",\"distance_cm\":");
  writeNumber(distance);
  Serial.print(",\"float_adc\":");
  writeAdc(position);
  Serial.print(",\"contact_adc\":");
  writeAdc(contact);
  Serial.print(",\"rain_adc\":");
  writeAdc(rain);
  Serial.println("}");

  const uint32_t elapsed = millis() - started;
  if (elapsed < PERIOD_MS) delay(PERIOD_MS - elapsed);
}
