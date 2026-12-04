
import os from 'node:os'
import { estimateNetworkDistance, getBand, type Environment } from
  '~/server/services/wifi/distanceEstimator'

// Replace this import with your normalized Windows scanner.
import { scanWindows } from
  '~/server/services/wifi/windowsScanner'

import { RSSIFilter } from
  '~/server/services/wifi/rssiFilter'
import { recordSignalHistory } from
  '~/server/services/wifi/signalHistory'

import type { WifiNetwork } from '~/types/wifi'

const filter = new RSSIFilter(0.3)

export default defineEventHandler(async (event) => {
  const isDemoMode = process.platform !== 'win32'

  const query = getQuery(event)

  const environment: Environment =
    query.environment === 'outdoor'
      ? 'outdoor'
      : 'indoor'

  try {
    const rawNetworks = isDemoMode
      ? getDemoNetworks()
      : await scanWindows()

    const networks: WifiNetwork[] = rawNetworks.map(net => {
      const filteredSignal =
        net.signalUnit === 'dBm' && net.signal !== null
          ? filter.update(
              `${net.bssid}:${net.frequency}`,
              net.signal
            )
          : null

      const normalized = {
        ...net,
        signal: filteredSignal
      }

      const estimation = estimateNetworkDistance(
        normalized,
        environment
      )

      const id = `${net.bssid}:${net.frequency}`
      recordSignalHistory(id, {
        timestamp: net.timestamp,
        rawRssi: net.rawSignal,
        filteredRssi: filteredSignal,
        distance: estimation.distance,
        frequency: net.frequency
      })

      const quality = net.signalUnit === 'dBm'
        ? Math.max(0, Math.min(
            100,
            2 * ((filteredSignal ?? -100) + 100)
          ))
        : net.rawSignal

      return {
        id: `${net.bssid}:${net.frequency}`,
        ssid: net.ssid || 'Hidden',
        bssid: net.bssid,

        signal: filteredSignal,
        signalQuality: quality,
        signalUnit: net.signalUnit,

        frequency: net.frequency,
        channel: net.channel,
        band: getBand(net.frequency),

        distance: estimation.distance,
        distanceMethod: estimation.method,
        confidence: estimation.confidence,

        security: net.security,
        connected: net.connected,
        lastSeen: net.timestamp,

        color: getSignalColor(
          filteredSignal ?? -100
        )
      }
    })

    return {
      timestamp: Date.now(),
      deviceName: os.hostname(),
      platform: process.platform,
      environment,
      demoMode: isDemoMode,
      networks
    }

  } catch (error) {
    console.error('Wi-Fi scan failed:', error)

    throw createError({
      statusCode: 500,
      statusMessage: 'Unable to scan Wi-Fi networks'
    })
  }
})

function getSignalColor(signal: number) {
  if (signal >= -60) return '#10B981'
  if (signal >= -75) return '#F59E0B'
  return '#EF4444'
}

function getDemoNetworks() {
  const now = Date.now()
  const jitter = () => Math.round((Math.random() - 0.5) * 3)
  return [
    { ssid: 'Studio_5G', bssid: '60:A4:B7:7B:2A:05', signal: -54 + jitter(), rawSignal: -54, signalUnit: 'dBm' as const, frequency: 5745, channel: 149, security: 'WPA2-Personal', connected: true, source: 'native-wifi' as const, timestamp: now },
    { ssid: 'Studio_2.4G', bssid: '60:A4:B7:7B:2A:06', signal: -58 + jitter(), rawSignal: -58, signalUnit: 'dBm' as const, frequency: 2427, channel: 4, security: 'WPA2-Personal', connected: false, source: 'native-wifi' as const, timestamp: now },
    { ssid: 'Office_Mesh', bssid: '28:EE:52:91:52:51', signal: -67 + jitter(), rawSignal: -67, signalUnit: 'dBm' as const, frequency: 2412, channel: 1, security: 'WPA2-Personal', connected: false, source: 'native-wifi' as const, timestamp: now },
    { ssid: 'Guest_WiFi', bssid: 'C6:A2:29:93:24:BD', signal: -74 + jitter(), rawSignal: -74, signalUnit: 'dBm' as const, frequency: 5180, channel: 36, security: 'Open', connected: false, source: 'native-wifi' as const, timestamp: now },
    { ssid: 'Neighbor_Net', bssid: 'C8:E7:D8:82:A2:46', signal: -83 + jitter(), rawSignal: -83, signalUnit: 'dBm' as const, frequency: 2457, channel: 10, security: 'WPA2-Personal', connected: false, source: 'native-wifi' as const, timestamp: now },
  ]
}
