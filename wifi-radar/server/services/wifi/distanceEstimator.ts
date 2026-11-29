
import type { RawWifiNetwork } from '~/types/wifi'

export type Environment = 'indoor' | 'outdoor'

interface CalibrationProfile {
  A: number
  n: number
  maxDistance: number
}

const calibrationProfiles: Record<
  Environment,
  Record<string, CalibrationProfile>
> = {
  indoor: {
    '2.4GHz': { A: -40, n: 2.4, maxDistance: 30 },
    '5GHz': { A: -42, n: 2.7, maxDistance: 30 },
    '6GHz': { A: -43, n: 2.9, maxDistance: 30 }
  },

  outdoor: {
    '2.4GHz': { A: -40, n: 2.0, maxDistance: 100 },
    '5GHz': { A: -42, n: 2.1, maxDistance: 100 },
    '6GHz': { A: -43, n: 2.2, maxDistance: 100 }
  }
}

export function getBand(frequency: number | null) {
  if (frequency === null) return 'Unknown'

  if (frequency >= 2400 && frequency < 2500) {
    return '2.4GHz'
  }

  if (frequency >= 4900 && frequency < 5925) {
    return '5GHz'
  }

  if (frequency >= 5925 && frequency <= 7125) {
    return '6GHz'
  }

  return 'Unknown'
}

export function estimateDistance(
  rssi: number | null,
  frequency: number | null,
  environment: Environment
): number | null {

  if (
    rssi === null ||
    frequency === null ||
    !Number.isFinite(rssi) ||
    rssi > -10 ||
    rssi < -100
  ) {
    return null
  }

  const band = getBand(frequency)

  if (band === 'Unknown') return null

  const profile = calibrationProfiles[environment][band]

  const distance = Math.pow(
    10,
    (profile.A - rssi) / (10 * profile.n)
  )

  if (!Number.isFinite(distance)) return null

  return Math.round(
    Math.min(distance, profile.maxDistance) * 100
  ) / 100
}

export function estimateNetworkDistance(
  network: RawWifiNetwork,
  environment: Environment
) {

  if (network.signalUnit !== 'dBm') {
    return {
      distance: null,
      method: 'unavailable',
      confidence: 'unavailable' as const
    }
  }

  const distance = estimateDistance(
    network.signal,
    network.frequency,
    environment
  )

  return {
    distance,
    method: 'calibrated-log-distance',
    // Confidence must eventually be calculated from
    // validation error, not merely RSSI strength.
    confidence: distance === null
      ? 'unavailable' as const
      : 'low' as const
  }
}
