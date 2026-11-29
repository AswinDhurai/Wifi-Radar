import { ref, computed } from 'vue'

export interface WifiNetwork {
  id: string
  ssid: string
  bssid: string
  signal: number       // dBm
  frequency: number    // MHz
  channel: number
  security: string
  distance: number     // meters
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

const networks = ref<WifiNetwork[]>([])
const isScanning = ref(false)
const lastScan = ref<number>(0)
const error = ref<string | null>(null)
const scanCount = ref(0)

// FSPL-based distance estimation (same approach as DEDSEC_WI-FIDAR)
// d = 10^((27.55 - 20*log10(freq_MHz) + abs(signal_dBm)) / 20)
function rssiToDistance(rssi: number, frequency: number): number {
  const exp = (27.55 - (20 * Math.log10(frequency)) + Math.abs(rssi)) / 20
  const distance = Math.pow(10, exp)
  return Math.round(distance * 100) / 100
}

function getFrequencyBand(freq: number): '2.4GHz' | '5GHz' | '6GHz' {
  if (freq < 3000) return '2.4GHz'
  if (freq < 6000) return '5GHz'
  return '6GHz'
}

function getSignalColor(signal: number): string {
  if (signal >= -50) return '#00ff88'       // Excellent - green
  if (signal >= -60) return '#00f5ff'       // Good - cyan
  if (signal >= -70) return '#0088ff'       // Fair - blue
  if (signal >= -80) return '#ff6600'       // Weak - orange
  return '#ff3366'                           // Very weak - red
}

function getSignalQuality(signal: number): number {
  return Math.min(100, Math.max(0, 2 * (signal + 100)))
}

export function useWifiScanner() {
  const sortedNetworks = computed(() => {
    return [...networks.value].sort((a, b) => b.signal - a.signal)
  })

  const connectedNetwork = computed(() => {
    return networks.value.find(n => n.connected)
  })

  const networkStats = computed(() => {
    const nets = networks.value
    if (nets.length === 0) return { total: 0, avgSignal: 0, nearest: 0, farthest: 0, bands: {} as Record<string, number> }

    const signals = nets.map(n => n.signal)
    const distances = nets.map(n => n.distance)

    const bands: Record<string, number> = {}
    nets.forEach(n => {
      bands[n.band] = (bands[n.band] || 0) + 1
    })

    return {
      total: nets.length,
      avgSignal: Math.round(signals.reduce((a, b) => a + b, 0) / signals.length),
      nearest: Math.min(...distances),
      farthest: Math.max(...distances),
      bands,
    }
  })

  async function scan() {
    if (isScanning.value) return

    isScanning.value = true
    error.value = null

    try {
      const response = await $fetch<ScanResult>('/api/wifi/scan')

      networks.value = response.networks.map((net: any) => ({
        ...net,
        distance: rssiToDistance(net.signal, net.frequency),
        band: getFrequencyBand(net.frequency),
        color: getSignalColor(net.signal),
        lastSeen: Date.now(),
      }))

      lastScan.value = Date.now()
      scanCount.value++
    } catch (e: any) {
      error.value = e.message || 'Failed to scan networks'
      console.error('Scan error:', e)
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
    scan,
    rssiToDistance,
    getSignalColor,
    getSignalQuality,
  }
}
