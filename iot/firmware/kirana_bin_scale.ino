/*
 * KiranaMitra — ESP32 + HX711 Storage Bin Weight Sensor Firmware
 *
 * IMPORTANT:
 *   This device is for INVENTORY LOW-STOCK MONITORING ONLY.
 *   Do NOT use this scale for weighing goods sold to customers.
 *
 * Hardware:
 *   - ESP32 DevKit v1
 *   - HX711 24-bit Load Cell Amplifier
 *   - 40kg/50kg Load Cell (under storage bin platform)
 *
 * Libraries (PlatformIO / Arduino Library Manager):
 *   - HX711 (bogde/HX711)
 *   - PubSubClient (knolleary/PubSubClient)
 *   - ArduinoJson (bblanchon/ArduinoJson)
 */

#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <PubSubClient.h>
#include <HX711.h>
#include <ArduinoJson.h>

// ===================== CONFIGURE PER DEVICE =====================
// Never commit real credentials to git!
const char* WIFI_SSID     = "YOUR_SHOP_WIFI";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

const char* MQTT_HOST     = "YOUR_BROKER.s1.eu.hivemq.cloud";
const int   MQTT_PORT     = 8883; // TLS
const char* MQTT_USER     = "dev_bin-rice-01";
const char* MQTT_PASS     = "YOUR_PER_DEVICE_MQTT_PASSWORD";
const char* DEVICE_CODE   = "BIN-RICE-01";
const char* SHOP_ID       = "YOUR_SHOP_UUID";

// Pins (see iot/WIRING.md)
const int HX711_DOUT_PIN  = 16;
const int HX711_SCK_PIN   = 4;

// Set this after running calibration with a known weight (e.g. 5kg bag)
const float CALIBRATION_FACTOR = 21450.0f;

// Report interval (ms) — 60s saves power & broker quota
const unsigned long REPORT_INTERVAL_MS = 60000UL;
// ================================================================

HX711 scale;
WiFiClientSecure wifiClient;
PubSubClient mqtt(wifiClient);
unsigned long lastReportMs = 0;

String telemetryTopic() {
  return String("shops/") + SHOP_ID + "/bins/" + DEVICE_CODE + "/telemetry";
}

void connectWifi() {
  if (WiFi.status() == WL_CONNECTED) return;
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(400);
  }
}

void connectMqtt() {
  if (mqtt.connected()) return;
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  // Production: load your broker's Root CA with wifiClient.setCACert(ROOT_CA_PEM)
  wifiClient.setInsecure(); // Replace with Root CA PEM in production!
  String clientId = String("kirana-") + DEVICE_CODE;
  mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS);
}

void publishWeight() {
  if (!scale.is_ready()) return;
  // Average 10 samples to reduce floor vibration noise
  float grossKg = scale.get_units(10);
  if (grossKg < 0.0f) grossKg = 0.0f;

  StaticJsonDocument<192> doc;
  doc["device_code"] = DEVICE_CODE;
  doc["gross_weight_kg"] = roundf(grossKg * 1000.0f) / 1000.0f;
  doc["rssi"] = WiFi.RSSI();

  char payload[192];
  serializeJson(doc, payload);
  mqtt.publish(telemetryTopic().c_str(), payload, false);
}

void setup() {
  Serial.begin(115200);
  scale.begin(HX711_DOUT_PIN, HX711_SCK_PIN);
  scale.set_scale(CALIBRATION_FACTOR);
  // Do NOT call scale.tare() on boot if the bin already has stock inside!
  // Tare weight is subtracted server-side using iot_devices.tare_weight_kg.

  connectWifi();
  connectMqtt();
  publishWeight();
  lastReportMs = millis();
}

void loop() {
  if (WiFi.status() != WL_CONNECTED) connectWifi();
  if (WiFi.status() == WL_CONNECTED && !mqtt.connected()) connectMqtt();
  mqtt.loop();

  if (millis() - lastReportMs >= REPORT_INTERVAL_MS) {
    lastReportMs = millis();
    if (mqtt.connected()) {
      publishWeight();
    }
  }
  delay(200);
}

