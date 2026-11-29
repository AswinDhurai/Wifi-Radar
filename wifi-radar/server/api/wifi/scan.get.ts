import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

interface RawNetwork {
  ssid: string
  bssid: string
  signal: number
  frequency: number
  channel: number
  security: string
  connected: boolean
}

// Parse Windows netsh output
async function scanWindows(): Promise<RawNetwork[]> {
  const networks: RawNetwork[] = []

  try {
    // Get current connection info
    let connectedBssid = ''
    try {
      const { stdout: ifaceOut } = await execAsync('netsh wlan show interfaces', {
        encoding: 'utf8',
        timeout: 5000,
      })
      const bssidMatch = ifaceOut.match(/BSSID\s*:\s*([0-9a-fA-F:]+)/i)
      if (bssidMatch) connectedBssid = bssidMatch[1].toLowerCase().trim()
    } catch {}

    // Get all visible networks
    const { stdout } = await execAsync('netsh wlan show networks mode=bssid', {
      encoding: 'utf8',
      timeout: 15000,
    })

    // Split into SSID blocks
    const ssidPattern = /SSID \d+ : (.+)/g
    const lines = stdout.split('\n')

    let currentSSID = ''
    let currentBSSID = ''
    let currentSignal = 0
    let currentChannel = 0
    let currentAuth = ''
    let inBSSID = false

    for (const line of lines) {
      const trimmed = line.trim()

      const ssidMatch = trimmed.match(/^SSID \d+ : (.*)/)
      if (ssidMatch) {
        currentSSID = ssidMatch[1].trim()
        inBSSID = false
        continue
      }

      const bssidMatch = trimmed.match(/^BSSID \d+\s*:\s*([0-9a-fA-F:]+)/i)
      if (bssidMatch) {
        // Save previous BSSID if exists
        if (inBSSID && currentBSSID) {
          const freq = channelToFreq(currentChannel)
          networks.push({
            ssid: currentSSID,
            bssid: currentBSSID,
            signal: percentToDbm(currentSignal),
            frequency: freq,
            channel: currentChannel,
            security: currentAuth,
            connected: currentBSSID === connectedBssid,
          })
        }
        currentBSSID = bssidMatch[1].toLowerCase().trim()
        inBSSID = true
        continue
      }

      if (inBSSID) {
        const sigMatch = trimmed.match(/^Signal\s*:\s*(\d+)%/i)
        if (sigMatch) {
          currentSignal = parseInt(sigMatch[1])
          continue
        }

        const chanMatch = trimmed.match(/^Channel\s*:\s*(\d+)/i)
        if (chanMatch) {
          currentChannel = parseInt(chanMatch[1])
          continue
        }

        const authMatch = trimmed.match(/^Authentication\s*:\s*(.*)/i)
        if (authMatch) {
          currentAuth = authMatch[1].trim()
          continue
        }
      }
    }

    // Push last BSSID
    if (inBSSID && currentBSSID) {
      const freq = channelToFreq(currentChannel)
      networks.push({
        ssid: currentSSID,
        bssid: currentBSSID,
        signal: percentToDbm(currentSignal),
        frequency: freq,
        channel: currentChannel,
        security: currentAuth,
        connected: currentBSSID === connectedBssid,
      })
    }
  } catch (err: any) {
    console.error('Windows scan error:', err.message)
  }

  return networks
}

// Parse Linux nmcli / iwlist output
async function scanLinux(): Promise<RawNetwork[]> {
  const networks: RawNetwork[] = []

  try {
    const { stdout } = await execAsync(
      'nmcli -t -f SSID,BSSID,SIGNAL,FREQ,CHAN,SECURITY,ACTIVE dev wifi list --rescan yes',
      { encoding: 'utf8', timeout: 15000 }
    )

    const lines = stdout.trim().split('\n')
    for (const line of lines) {
      // nmcli -t uses : as separator, but BSSID also has colons
      // Format: SSID:AA\:BB\:CC\:DD\:EE\:FF:SIGNAL:FREQ:CHAN:SECURITY:ACTIVE
      const parts = line.split(':')
      if (parts.length < 7) continue

      const ssid = parts[0].replace(/\\:/g, ':')
      // Reconstruct BSSID (6 hex pairs with escaped colons)
      const bssidParts = []
      let idx = 1
      for (let j = 0; j < 6 && idx < parts.length; j++, idx++) {
        bssidParts.push(parts[idx].replace(/\\/g, ''))
      }
      const bssid = bssidParts.join(':').toLowerCase()

      const signal = parseInt(parts[idx]) || 50
      const freq = parseInt(parts[idx + 1]) || 2412
      const channel = parseInt(parts[idx + 2]) || 1
      const security = parts[idx + 3] || 'Open'
      const active = (parts[idx + 4] || '').trim().toLowerCase() === 'yes'

      // nmcli signal is 0-100, convert to dBm
      const signalDbm = percentToDbm(signal)

      networks.push({ ssid, bssid, signal: signalDbm, frequency: freq, channel, security, connected: active })
    }
  } catch {
    // Try iwlist fallback
    try {
      const { stdout } = await execAsync(
        'sudo iwlist wlan0 scan 2>/dev/null || iwlist wlan0 scan',
        { encoding: 'utf8', timeout: 15000 }
      )

      const cells = stdout.split(/Cell \d+/)
      for (const cell of cells) {
        const bm = cell.match(/Address:\s*([0-9A-Fa-f:]+)/)
        const sm = cell.match(/ESSID:"([^"]*)"/)
        const sg = cell.match(/Signal level[=:]\s*(-?\d+)/)
        const fm = cell.match(/Frequency:\s*([\d.]+)/)
        const cm = cell.match(/Channel:\s*(\d+)/)
        if (!bm) continue

        networks.push({
          ssid: sm?.[1] || '',
          bssid: bm[1].toLowerCase(),
          signal: sg ? parseInt(sg[1]) : -70,
          frequency: fm ? Math.round(parseFloat(fm[1]) * 1000) : 2412,
          channel: cm ? parseInt(cm[1]) : 1,
          security: cell.includes('WPA2') ? 'WPA2' : cell.includes('WPA') ? 'WPA' : cell.includes('WEP') ? 'WEP' : 'Open',
          connected: false,
        })
      }
    } catch (err: any) {
      console.error('Linux scan error:', err.message)
    }
  }

  return networks
}

// Parse macOS airport output
async function scanMacOS(): Promise<RawNetwork[]> {
  const networks: RawNetwork[] = []

  try {
    const { stdout } = await execAsync(
      '/System/Library/PrivateFrameworks/Apple80211.framework/Versions/Current/Resources/airport -s',
      { encoding: 'utf8', timeout: 15000 }
    )

    const lines = stdout.trim().split('\n').slice(1) // Skip header
    for (const line of lines) {
      const match = line.match(/^\s*(.+?)\s+([0-9a-f:]+)\s+(-?\d+)\s+(\d+)\s+/)
      if (!match) continue

      const channel = parseInt(match[4])
      const frequency = channelToFreq(channel)

      networks.push({
        ssid: match[1].trim(),
        bssid: match[2].toLowerCase(),
        signal: parseInt(match[3]),
        frequency,
        channel,
        security: line.includes('WPA2') ? 'WPA2' : line.includes('WPA3') ? 'WPA3' : line.includes('WPA') ? 'WPA' : 'Open',
        connected: false,
      })
    }
  } catch (err: any) {
    console.error('macOS scan error:', err.message)
  }

  return networks
}

// Helper: convert channel number to approximate frequency in MHz
function channelToFreq(channel: number): number {
  // 2.4 GHz band
  if (channel >= 1 && channel <= 14) {
    if (channel === 14) return 2484
    return 2407 + channel * 5
  }
  // 5 GHz band
  if (channel >= 36 && channel <= 177) {
    return 5000 + channel * 5
  }
  // 6 GHz band (Wi-Fi 6E)
  if (channel >= 1 && channel <= 233) {
    return 5950 + channel * 5
  }
  return 2412 // fallback
}

// Helper: convert signal percentage to dBm
function percentToDbm(percent: number): number {
  // Windows reports signal as 0-100%
  // Common mapping: dBm ≈ (quality / 2) - 100
  return Math.round((percent / 2) - 100)
}

export default defineEventHandler(async () => {
  const platform = process.platform
  let networks: RawNetwork[]

  switch (platform) {
    case 'win32':
      networks = await scanWindows()
      break
    case 'linux':
      networks = await scanLinux()
      break
    case 'darwin':
      networks = await scanMacOS()
      break
    default:
      networks = []
  }

  // Add unique IDs
  const result = networks.map((net, idx) => ({
    id: `${net.bssid}-${idx}`,
    ...net,
  }))

  let deviceName = 'Unknown'
  try {
    const { stdout } = await execAsync(platform === 'win32' ? 'hostname' : 'hostname')
    deviceName = stdout.trim()
  } catch {}

  return {
    timestamp: Date.now(),
    networks: result,
    deviceName,
    platform,
  }
})
