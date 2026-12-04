# WiFi Radar

A Windows-native Wi-Fi RF telemetry, radial distance-estimation, and internet speed-testing dashboard built with **Nuxt 3**, **Vue 3**, and **Three.js**.

![WiFi Radar Dashboard](public/screenshots/dashboard.png)

## Features

- **Windows Native Wi-Fi Scanner (`wlanapi.dll`)**: Reads genuine BSS RSSI (dBm), center frequency (MHz), channel, security, and connection state via a compiled C# helper (`server/native/wifi-scanner/bin/wifi-scanner.exe`), with automatic `netsh` fallback.
- **Calibrated Log-Distance Path Loss Estimator**: Estimates radial distance in meters (`RSSI = A - 10n log10(d)`) with separate `Indoor` and `Outdoor` profiles and EMA signal smoothing (`RSSIFilter`).
- **360° Radial Network Graph**: Interactive Three.js visualization showing your device at the center, active connection edge + distance badge, and click-to-inspect AP edges.
- **Live 1s Throughput**: Polls active physical Windows network adapters (`Get-NetAdapterStatistics`) every second for real-time Download & Upload Mbps.
- **SSE Streaming Speed Test & Activity Scores**:
  - Dual 60fps non-linear speedometers (`0–1000 Mbps`) for Download and Upload + Ping.
  - **Browsing**, **Streaming**, and **Gaming** performance scores (`0–100`) with metric-impact explanations.
  - Persistent **Table / Chart** speed test history.

![Internet Speed Test Modal](public/screenshots/speedtest.png)

- **Path-Loss Calibration & Evaluation**: Capture ground-truth `{ distance, rssi }` samples in the UI, fit `A` and `n`, save profiles to `data/calibration.json`, and inspect `MAE`, `RMSE`, `MAPE`, and `±1m` accuracy.

## Quick Start (Windows)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Project Structure

```text
├── components/
│   ├── CalibrationPanel.vue   # Ground-truth sample collector & evaluation metrics
│   ├── DistanceMap.vue        # Band distribution & radial distance bars
│   ├── NetworkDetailCard.vue  # Selected AP telemetry overlay
│   ├── NetworkListItem.vue    # AP row with Calibrated/Uncalibrated badge
│   ├── SignalChart.vue        # Signal strength comparison bars
│   ├── SpeedTestModal.vue     # Dual speedometers, activity scores & history
│   └── ThreeRadarView.vue     # Three.js 360° radial graph
├── composables/
│   ├── useThreeGraph.ts       # Radial graph layout & node/edge state
│   └── useWifiScanner.ts      # Scanner state, stats & environment toggle
├── pages/
│   └── index.vue              # Main telemetry dashboard & terminology drawer
├── server/
│   ├── api/wifi/              # scan, history, calibration, throughput, speedtest
│   ├── native/wifi-scanner/   # C# wlanapi.dll P/Invoke helper
│   └── services/wifi/         # windowsScanner, rssiFilter, distanceEstimator, calibrationService
└── types/
    └── wifi.ts                # Normalized RawWifiNetwork & WifiNetwork types
```

## Limitations

- **Cloud / Vercel Demo Mode**: Web browsers and cloud servers (such as Vercel on Linux) cannot access your local Windows Wi-Fi adapter (`wlanapi.dll` / `netsh`). When deployed to the cloud, the app automatically switches to **Cloud Demo Mode** with simulated Wi-Fi networks; run locally on Windows (`npm run dev`) for live hardware scanning.
- **Single-Adapter Radial Estimation**: A single Windows Wi-Fi adapter measures scalar RSSI only—it cannot determine physical direction or 3D coordinates, so the radar angle is arbitrary.
- **Unknown Router Transmit Power**: Arbitrary routers have unknown transmit power; calibrate against a known AP for accurate physical distances.
