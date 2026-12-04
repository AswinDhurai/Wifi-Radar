import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

let lastSample: { rxBytes: number; txBytes: number; timestamp: number } | null = null
let smoothedDown = 0
let smoothedUp = 0
const ALPHA = 0.45

export default defineEventHandler(async () => {
  if (process.platform !== 'win32') {
    return { downloadMbps: 0, uploadMbps: 0, timestamp: Date.now() }
  }

  try {
    // Query only active physical network adapters (excludes loopback & virtual switches)
    const { stdout } = await execFileAsync(
      'powershell',
      [
        '-NoProfile',
        '-Command',
        "Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' } | Get-NetAdapterStatistics | Measure-Object -Property ReceivedBytes,SentBytes -Sum | Select-Object Property,Sum | ConvertTo-Json -Compress"
      ],
      { timeout: 2500, windowsHide: true }
    )

    const parsed = JSON.parse(stdout.trim())
    const items = Array.isArray(parsed) ? parsed : [parsed]
    const rxEntry = items.find((i: { Property: string }) => i.Property === 'ReceivedBytes')
    const txEntry = items.find((i: { Property: string }) => i.Property === 'SentBytes')

    if (!rxEntry || !txEntry) {
      return { downloadMbps: 0, uploadMbps: 0, timestamp: Date.now() }
    }

    const rxBytes = Number(rxEntry.Sum) || 0
    const txBytes = Number(txEntry.Sum) || 0
    const now = Date.now()

    if (lastSample && now - lastSample.timestamp >= 400) {
      const dtSec = (now - lastSample.timestamp) / 1000
      const dRx = Math.max(0, rxBytes - lastSample.rxBytes)
      const dTx = Math.max(0, txBytes - lastSample.txBytes)

      const instantDown = (dRx * 8) / dtSec / 1_000_000
      const instantUp = (dTx * 8) / dtSec / 1_000_000

      smoothedDown = ALPHA * instantDown + (1 - ALPHA) * smoothedDown
      smoothedUp = ALPHA * instantUp + (1 - ALPHA) * smoothedUp

      lastSample = { rxBytes, txBytes, timestamp: now }
    } else if (!lastSample) {
      lastSample = { rxBytes, txBytes, timestamp: now }
    }

    return {
      downloadMbps: Math.round(smoothedDown * 100) / 100,
      uploadMbps: Math.round(smoothedUp * 100) / 100,
      timestamp: now
    }
  } catch {
    return { downloadMbps: 0, uploadMbps: 0, timestamp: Date.now() }
  }
})
