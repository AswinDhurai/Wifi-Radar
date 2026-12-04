
import { ref, computed } from 'vue'
import type { Ref } from 'vue'

export interface WifiNetwork {
  id: string
  ssid: string
  bssid: string
  signal: number
  frequency: number
  channel: number
  security: string
  distance: number
  band: '2.4GHz' | '5GHz' | '6GHz'
  connected: boolean
  lastSeen: number
  color: string
}

export interface ScanResult {
  timestamp: number
  networks: WifiNetwork[]
  deviceName: string
}

type Environment = 'indoor' | 'outdoor'

interface Calibration {
  A: number
  n: number
}

interface ScannerOptions {
  environment?: Environment
  smoothingAlpha?: number
}

// IMPORTANT:
// These are initial placeholders.
// Replace A with measured 1-meter RSSI for each band/device.
// Tune n using your calibration dataset.

const CALIBRATION: Record<
  Environment,
  Record<WifiNetwork['band'], Calibration>
> = {
  indoor: {
    '2.4GHz': { A: -40, n: 2.2 },
    '5GHz':   { A: -42, n: 2.4 },
    '6GHz':   { A: -43, n: 2.5 }
  },

  outdoor: {
    '2.4GHz': { A: -40, n: 2.0 },
    '5GHz':   { A: -42, n: 2.0 },
    '6GHz':   { A: -43, n: 2.0 }
  }
}

const MIN_RSSI = -100
const MAX_RSSI = -10

function isValidMeasurement(
  rssi: number,
  frequency: number
): boolean {
  return (
    Number.isFinite(rssi) &&
    Number.isFinite(frequency) &&
    rssi >= MIN_RSSI &&
    rssi <= MAX_RSSI &&
    frequency > 0
  )
}

function getFrequencyBand(
  frequency: number
): WifiNetwork['band'] {
  if (frequency < 3000) return '2.4GHz'
  if (frequency < 5925) return '5GHz'
  return '6GHz'
}

// Calibrated Log-Distance Path Loss Model
export function rssiToDistance(
  rssi: number,
  frequency: number,
  environment: Environment = 'indoor'
): number {
  if (!isValidMeasurement(rssi, frequency)) {
    return NaN
  }

  const band = getFrequencyBand(frequency)
  const { A, n } = CALIBRATION[environment][band]

  const distance = Math.pow(
    10,
    (A - rssi) / (10 * n)
  )

  return Math.round(distance * 100) / 100
}

// Exponential Moving Average
function smoothRSSI(
  current: number,
  previous: number | undefined,
  alpha: number
): number {
  if (previous === undefined) return current

  return alpha * current + (1 - alpha) * previous
}

function getSignalColor(signal: number): string {
  if (signal >= -50) return '#00ff88'
  if (signal >= -60) return '#00f5ff'
  if (signal >= -70) return '#0088ff'
  if (signal >= -80) return '#ff6600'
  return '#ff3366'
}

function getSignalQuality(signal: number | null): number {
  if (signal === null || !Number.isFinite(signal)) return 0
  return Math.min(100, Math.max(0, 2 * (signal + 100)))
}

export function useWifiScanner() {
  const networks = ref<WifiNetwork[]>([])
  const isScanning = ref(false)
  const lastScan = ref(0)
  const scanCount = ref(0)
  const error = ref<string | null>(null)

  const environment = ref<'indoor' | 'outdoor'>('indoor')

  const sortedNetworks = computed(() =>
    [...networks.value].sort((a, b) => {
      // Strongest signal first.
      return (b.signal ?? -120) - (a.signal ?? -120)
    })
  )

  const connectedNetwork = computed(() =>
    networks.value.find(n => n.connected) ?? null
  )

  const networkStats = computed(() => {
    const nets = networks.value

    const validDistances = nets
      .map(n => n.distance)
      .filter((d): d is number => d !== null)

    const validSignals = nets
      .map(n => n.signal)
      .filter((s): s is number => s !== null && Number.isFinite(s))

    const avgSignal = validSignals.length
      ? Math.round(
          validSignals.reduce((sum, s) => sum + s, 0) / validSignals.length
        )
      : null

    return {
      total: nets.length,
      estimated: validDistances.length,
      unavailable: nets.length - validDistances.length,
      avgSignal,

      nearest: validDistances.length
        ? Math.min(...validDistances)
        : null,

      farthest: validDistances.length
        ? Math.max(...validDistances)
        : null
    }
  })

  async function scan() {
    if (isScanning.value) return

    isScanning.value = true
    error.value = null

    try {
      const result = await $fetch<ScanResult>(
        '/api/wifi/scan',
        {
          query: {
            environment: environment.value
          }
        }
      )

      networks.value = result.networks
      lastScan.value = result.timestamp
      scanCount.value++

    } catch (e: unknown) {
      error.value = e instanceof Error
        ? e.message
        : 'Wi-Fi scan failed'
    } finally {
      isScanning.value = false
    }
  }

  return {
    networks,
    sortedNetworks,
    connectedNetwork,
    networkStats,
    isScanning,
    lastScan,
    scanCount,
    error,
    environment,
    scan,
    getSignalQuality
  }
}
