
export type SignalUnit = 'dBm' | 'percent'

export type WifiBand =
  | '2.4GHz'
  | '5GHz'
  | '6GHz'
  | 'Unknown'

export interface RawWifiNetwork {
  ssid: string
  bssid: string

  signal: number | null
  rawSignal: number
  signalUnit: SignalUnit

  frequency: number | null
  channel: number | null

  security: string
  connected: boolean

  source: 'native-wifi' | 'netsh'
  timestamp: number
}

export interface WifiNetwork {
  id: string
  ssid: string
  bssid: string

  signal: number | null
  signalQuality: number | null
  signalUnit: SignalUnit

  frequency: number | null
  channel: number | null
  band: WifiBand

  distance: number | null
  distanceMethod: string
  confidence: 'high' | 'medium' | 'low' | 'unavailable'

  security: string
  connected: boolean
  lastSeen: number
  color: string
}

export interface ScanResult {
  timestamp: number
  deviceName: string
  platform: string
  networks: WifiNetwork[]
}
