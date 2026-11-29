
import os from 'node:os'
import { estimateNetworkDistance, getBand, type Environment } from
  '~/server/services/wifi/distanceEstimator'

// Replace this import with your normalized Windows scanner.
import { scanWindows } from
  '~/server/services/wifi/windowsScanner'

import { RSSIFilter } from
  '~/server/services/wifi/rssiFilter'

import type { WifiNetwork } from '~/types/wifi'

const filter = new RSSIFilter(0.3)

export default defineEventHandler(async (event) => {
  if (process.platform !== 'win32') {
    throw createError({
      statusCode: 400,
      statusMessage: 'This endpoint is configured for Windows'
    })
  }

  const query = getQuery(event)

  const environment: Environment =
    query.environment === 'outdoor'
      ? 'outdoor'
      : 'indoor'

  try {
    const rawNetworks = await scanWindows()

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
  if (signal >= -50) return '#00ff88'
  if (signal >= -60) return '#00f5ff'
  if (signal >= -70) return '#0088ff'
  if (signal >= -80) return '#ff6600'
  return '#ff3366'
}
