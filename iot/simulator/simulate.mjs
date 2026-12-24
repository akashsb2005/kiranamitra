/**
 * KiranaMitra — Software Simulator for ESP32 + HX711 Storage Bins
 * Simulates realistic grain drain, noise, restock spikes, and low-stock alerts.
 *
 * Usage (HTTP direct to API):
 *   INGEST_URL=http://localhost:3000/api/iot/ingest \
 *   DEVICE_CODE=BIN-RICE-01 \
 *   DEVICE_SECRET=km_... \
 *   START_KG=18 INTERVAL_MS=4000 \
 *   node iot/simulator/simulate.mjs
 */

const ingestUrl = process.env.INGEST_URL || "http://localhost:3000/api/iot/ingest";
const deviceCode = process.env.DEVICE_CODE || "BIN-RICE-01";
const deviceSecret = process.env.DEVICE_SECRET || "";
const intervalMs = Number(process.env.INTERVAL_MS || 4000);
let grossKg = Number(process.env.START_KG || 18);
const tareKg = Number(process.env.TARE_KG || 1);
const maxKg = Number(process.env.MAX_KG || 25);

if (!deviceSecret) {
  console.error("Missing DEVICE_SECRET env var (copy the one-time token from /iot).");
  process.exit(1);
}

console.log(
  `[sim] Starting ${deviceCode} -> ${ingestUrl} (start=${grossKg}kg, interval=${intervalMs}ms)`
);

async function sendTick() {
  // Simulate gradual drain of 0.3–1.1 kg with small sensor noise; restock when nearly empty
  const drain = 0.3 + Math.random() * 0.8;
  const noise = (Math.random() - 0.5) * 0.04;
  grossKg = Math.max(tareKg, grossKg - drain + noise);

  if (grossKg <= tareKg + 1.5) {
    console.log("[sim] Restocking bin back to near full!");
    grossKg = maxKg + tareKg - 1.5;
  }

  const payload = {
    device_code: deviceCode,
    gross_weight_kg: Number(grossKg.toFixed(3)),
    rssi: -52 - Math.floor(Math.random() * 18),
  };

  try {
    const res = await fetch(ingestUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${deviceSecret}`,
      },
      body: JSON.stringify(payload),
    });
    const text = await res.text();
    console.log(`[sim] ${payload.gross_weight_kg} kg -> HTTP ${res.status} ${text}`);
  } catch (err) {
    console.error("[sim] Error:", err.message);
  }
}

sendTick();
setInterval(sendTick, intervalMs);

