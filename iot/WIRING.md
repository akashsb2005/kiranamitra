# Wiring Guide — ESP32 + HX711 + Load Cell Storage Bin

> **IMPORTANT SAFETY & COMPLIANCE NOTICE**
> This bin scale is **strictly for internal inventory / low-stock alerts**.
> **Do NOT use it to weigh goods sold to customers** (commercial billing scales require Legal Metrology certification).

## Bill of Materials (per storage bin)
- 1 × ESP32 DevKit v1 (30-pin or 38-pin)
- 1 × HX711 24-bit Load Cell Amplifier Module
- 1 × Bar/Platform Load Cell (20 kg, 40 kg, or 50 kg rated; or 4 × half-bridge 50 kg cells + combinator board)
- 1 × Rigid flat wooden/acrylic base plate (sits on top of load cell under the rice/dal drum)
- 1 × 5V 1A USB phone charger adapter (clean regulated supply)
- Jumper wires + heat-shrink / plastic enclosure (keep away from flour/rice dust & moisture)

## Pin Connections

| Load Cell Wire | HX711 Pin |
| --- | --- |
| Red (E+) | `E+` |
| Black (E-) | `E-` |
| White (A-) | `A-` |
| Green (A+) | `A+` |

| HX711 Pin | ESP32 Pin |
| --- | --- |
| `VCC` | `3V3` (recommended) or `5V` |
| `GND` | `GND` |
| `DT` (DOUT) | `GPIO 16` |
| `SCK` (CLK) | `GPIO 4` |

## Mechanical Mounting
1. Mount the load cell rigidly to the bottom support frame with spacers so the sensing body can flex freely.
2. Mount the flat bin platform on the opposite side of the load cell.
3. Place the empty storage drum on the platform and record its weight — enter this as **Tare (kg)** in `/iot`.

## Calibration
1. Flash `kirana_bin_scale.ino` with `CALIBRATION_FACTOR = 1.0`.
2. Place a known weight (e.g. a sealed 5 kg rice bag) on the empty bin.
3. Read raw units from Serial Monitor (`115200` baud) and set:
   `CALIBRATION_FACTOR = raw_reading / 5.0`
4. Reflash and verify accuracy within ±50g (plenty accurate for low-stock alerts).

