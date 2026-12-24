/**
 * Optional MQTT -> HTTP Bridge Relay for brokers without native HTTP webhooks.
 *
 * Usage:
 *   npm install mqtt
 *   MQTT_BROKER_URL=mqtts://... MQTT_BRIDGE_USERNAME=... MQTT_BRIDGE_PASSWORD=... \
 *   INGEST_URL=https://yourapp.in/api/iot/ingest IOT_INGEST_HMAC_SECRET=... \
 *   node iot/bridge/index.mjs
 */
import crypto from "node:crypto";
import mqtt from "mqtt";

const brokerUrl = process.env.MQTT_BROKER_URL;
const username = process.env.MQTT_BRIDGE_USERNAME;
const password = process.env.MQTT_BRIDGE_PASSWORD;
const ingestUrl = process.env.INGEST_URL || "http://localhost:3000/api/iot/ingest";
const hmacSecret = process.env.IOT_INGEST_HMAC_SECRET;

if (!brokerUrl || !hmacSecret) {
  console.error("Set MQTT_BROKER_URL and IOT_INGEST_HMAC_SECRET.");
  process.exit(1);
}

const client = mqtt.connect(brokerUrl, { username, password });

client.on("connect", () => {
  console.log("[bridge] Connected to MQTT broker");
  client.subscribe("shops/+/bins/+/telemetry", { qos: 1 });
});

client.on("message", async (topic, payloadBuf) => {
  const rawBody = payloadBuf.toString("utf8");
  const signature = crypto
    .createHmac("sha256", hmacSecret)
    .update(rawBody, "utf8")
    .digest("hex");

  try {
    const res = await fetch(ingestUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-iot-signature": signature,
      },
      body: rawBody,
    });
    console.log(`[bridge] ${topic} -> HTTP ${res.status}`);
  } catch (err) {
    console.error(`[bridge] Relay failed for ${topic}:`, err.message);
  }
});

