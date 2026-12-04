import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { promisify } from 'node:util'
import type { RawWifiNetwork } from '~/types/wifi'

const execFileAsync = promisify(execFile)

const NATIVE_SCANNER_PATH = resolve(
  process.cwd(),
  'server/native/wifi-scanner/bin/wifi-scanner.exe'
)

/**
 * Scan nearby Wi-Fi networks on Windows using the Native Wi-Fi API helper
 * (`wlanapi.dll` via `wifi-scanner.exe`), falling back to `netsh` if the
 * native helper is unavailable or fails.
 */
export async function scanWindows(): Promise<RawWifiNetwork[]> {
  if (existsSync(NATIVE_SCANNER_PATH)) {
    try {
      return await scanWindowsNative()
    } catch (error) {
      console.warn(
        '[windowsScanner] Native Wi-Fi scan failed, falling back to netsh:',
        error
      )
    }
  }

  return scanWindowsNetsh()
}

/**
 * Scan using the compiled Native Wi-Fi API helper (`wifi-scanner.exe`).
 * Returns genuine RSSI in dBm and center frequency in MHz.
 */
export async function scanWindowsNative(): Promise<RawWifiNetwork[]> {
  const { stdout } = await execFileAsync(NATIVE_SCANNER_PATH, [], {
    timeout: 10000,
    windowsHide: true
  })

  const parsed = JSON.parse(stdout.trim())
  if (!Array.isArray(parsed)) {
    throw new Error('Native Wi-Fi scanner returned non-array output')
  }

  return parsed as RawWifiNetwork[]
}

/**
 * Fallback scanner using `netsh wlan show networks mode=bssid`.
 * Preserves `signal: null` and `signalUnit: 'percent'` so percentage-based
 * quality is never mislabeled as dBm.
 */
export async function scanWindowsNetsh(): Promise<RawWifiNetwork[]> {
  const [{ stdout: networksOut }, connectedBssid] = await Promise.all([
    execFileAsync('netsh', ['wlan', 'show', 'networks', 'mode=bssid'], {
      timeout: 10000,
      windowsHide: true
    }),
    getConnectedBssidNetsh()
  ])

  return parseNetshOutput(networksOut, connectedBssid)
}

async function getConnectedBssidNetsh(): Promise<string | null> {
  try {
    const { stdout } = await execFileAsync(
      'netsh',
      ['wlan', 'show', 'interfaces'],
      { timeout: 5000, windowsHide: true }
    )
    const match = stdout.match(/^\s*BSSID\s*:\s*([0-9a-fA-F:]{17})/m)
    return match ? match[1].toUpperCase() : null
  } catch {
    return null
  }
}

function parseNetshOutput(
  output: string,
  connectedBssid: string | null
): RawWifiNetwork[] {
  const now = Date.now()
  const results: RawWifiNetwork[] = []
  const lines = output.split(/\r?\n/)

  let currentSsid = ''
  let currentSecurity = 'Unknown'
  let currentBssid: string | null = null
  let currentSignalPercent: number | null = null
  let currentChannel: number | null = null

  const flushBssid = () => {
    if (!currentBssid || currentSignalPercent === null) return

    results.push({
      ssid: currentSsid,
      bssid: currentBssid,
      signal: null,
      rawSignal: currentSignalPercent,
      signalUnit: 'percent',
      frequency: channelToFrequency(currentChannel),
      channel: currentChannel,
      security: currentSecurity,
      connected:
        connectedBssid !== null &&
        currentBssid.toUpperCase() === connectedBssid,
      source: 'netsh',
      timestamp: now
    })

    currentBssid = null
    currentSignalPercent = null
    currentChannel = null
  }

  for (const line of lines) {
    const ssidMatch = line.match(/^SSID\s+\d+\s*:\s*(.*)$/i)
    if (ssidMatch) {
      flushBssid()
      currentSsid = ssidMatch[1].trim()
      currentSecurity = 'Unknown'
      continue
    }

    const authMatch = line.match(/^\s*Authentication\s*:\s*(.+)$/i)
    if (authMatch) {
      currentSecurity = authMatch[1].trim()
      continue
    }

    const bssidMatch = line.match(/^\s*BSSID\s+\d+\s*:\s*([0-9a-fA-F:]{17})/i)
    if (bssidMatch) {
      flushBssid()
      currentBssid = bssidMatch[1].toUpperCase()
      continue
    }

    const signalMatch = line.match(/^\s*Signal\s*:\s*(\d+)%/i)
    if (signalMatch) {
      currentSignalPercent = Number.parseInt(signalMatch[1], 10)
      continue
    }

    const channelMatch = line.match(/^\s*Channel\s*:\s*(\d+)/i)
    if (channelMatch) {
      currentChannel = Number.parseInt(channelMatch[1], 10)
    }
  }

  flushBssid()
  return results
}

function channelToFrequency(channel: number | null): number | null {
  if (channel === null || !Number.isFinite(channel)) return null
  if (channel === 14) return 2484
  if (channel >= 1 && channel <= 13) return 2407 + channel * 5
  if (channel >= 32 && channel <= 177) return 5000 + channel * 5
  return null
}
