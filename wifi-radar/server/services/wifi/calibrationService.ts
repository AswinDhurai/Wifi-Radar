import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import type { WifiBand } from '~/types/wifi'
import type { Environment } from './distanceEstimator'

export interface CalibrationSample {
  distance: number
  rssi: number
}

export interface FittedCalibration {
  A: number
  n: number
  rmse: number
  sampleCount: number
}

export interface StoredCalibrationProfile extends FittedCalibration {
  band: WifiBand
  environment: Environment
  adapter?: string
  apModel?: string
  updatedAt: number
}

const CALIBRATION_FILE = resolve(process.cwd(), 'data/calibration.json')

/**
 * Fit the log-distance path-loss model:
 *   RSSI = A - 10 * n * log10(d)
 */
export function fitCalibration(samples: CalibrationSample[]): FittedCalibration {
  if (samples.length < 3) {
    throw new Error('At least 3 samples are required')
  }

  const valid = samples.filter(
    s =>
      Number.isFinite(s.distance) &&
      Number.isFinite(s.rssi) &&
      s.distance > 0
  )

  if (valid.length < 3) {
    throw new Error('Insufficient valid samples')
  }

  const x = valid.map(s => Math.log10(s.distance))
  const y = valid.map(s => s.rssi)

  const meanX = x.reduce((a, b) => a + b, 0) / x.length
  const meanY = y.reduce((a, b) => a + b, 0) / y.length

  const numerator = x.reduce(
    (sum, value, i) => sum + (value - meanX) * (y[i] - meanY),
    0
  )

  const denominator = x.reduce(
    (sum, value) => sum + Math.pow(value - meanX, 2),
    0
  )

  if (denominator === 0) {
    throw new Error('Insufficient distance variation')
  }

  const slope = numerator / denominator
  const A = meanY - slope * meanX
  const n = -slope / 10

  if (n <= 0) {
    throw new Error('Invalid path-loss exponent')
  }

  const residuals = valid.map((sample, i) => y[i] - (A + slope * x[i]))

  const rmse = Math.sqrt(
    residuals.reduce((sum, error) => sum + error ** 2, 0) / valid.length
  )

  return {
    A,
    n,
    rmse,
    sampleCount: valid.length
  }
}

export function loadCalibrationProfiles(): Record<string, StoredCalibrationProfile> {
  if (!existsSync(CALIBRATION_FILE)) {
    return {}
  }

  try {
    const raw = readFileSync(CALIBRATION_FILE, 'utf-8')
    const parsed = JSON.parse(raw)
    return typeof parsed === 'object' && parsed !== null ? parsed : {}
  } catch {
    return {}
  }
}

export function saveCalibrationProfile(
  profile: Omit<StoredCalibrationProfile, 'updatedAt'>
): StoredCalibrationProfile {
  const profiles = loadCalibrationProfiles()
  const key = `${profile.environment}:${profile.band}:${profile.apModel ?? 'default'}`

  const entry: StoredCalibrationProfile = {
    ...profile,
    updatedAt: Date.now()
  }

  profiles[key] = entry

  const dir = dirname(CALIBRATION_FILE)
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }

  writeFileSync(CALIBRATION_FILE, JSON.stringify(profiles, null, 2), 'utf-8')
  return entry
}
