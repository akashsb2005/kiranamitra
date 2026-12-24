# IoT MQTT Broker & Per-Device Security Setup

## Recommended Cloud MQTT Brokers (Free Tier Available)
- **HiveMQ Cloud Serverless** (TLS port `8883`)
- **EMQX Serverless** (TLS port `8883`, supports HTTP webhook rules natively)

## Topic Naming Convention
```text
shops/{shop_id}/bins/{device_code}/telemetry
```

## Per-Device Authentication & ACLs
1. Register each bin inside the app at **`/iot`** (owner only).
2. Copy the one-time `device_secret_once` (`km_...`) — the database only stores its SHA-256 hash.
3. Create a unique MQTT user in your broker matching `mqtt_username` (e.g. `dev_bin-rice-01`) and restrict its ACL strictly to:
   - **PUBLISH ONLY:** `shops/{shop_id}/bins/{device_code}/telemetry`
   - **SUBSCRIBE:** deny
4. Forward broker messages to `POST https://yourapp.in/api/iot/ingest`:
   - **Option A (EMQX/HiveMQ webhook):** Set webhook header `x-iot-signature` signed with HMAC-SHA256 using `IOT_INGEST_HMAC_SECRET`.
   - **Option B (Bridge script):** Run `iot/bridge/index.mjs` on a small VPS / Raspberry Pi / Railway worker.
   - **Option C (Testing / Simulator):** Run `iot/simulator/simulate.mjs` directly against `/api/iot/ingest` using `Authorization: Bearer km_...`.

