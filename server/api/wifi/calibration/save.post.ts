import {
  fitCalibration,
  saveCalibrationProfile,
  type CalibrationSample
} from '~/server/services/wifi/calibrationService'
import type { Environment } from '~/server/services/wifi/distanceEstimator'
import type { WifiBand } from '~/types/wifi'

interface SaveCalibrationBody {
  band: WifiBand
  environment: Environment
  adapter?: string
  apModel?: string
  samples: CalibrationSample[]
}

export default defineEventHandler(async (event) => {
  const body = await readBody<SaveCalibrationBody>(event)

  if (!body || !Array.isArray(body.samples)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Request body must include samples array'
    })
  }

  const environment: Environment =
    body.environment === 'outdoor' ? 'outdoor' : 'indoor'
  const band: WifiBand = body.band || '2.4GHz'

  try {
    const fitted = fitCalibration(body.samples)
    const saved = saveCalibrationProfile({
      ...fitted,
      band,
      environment,
      adapter: body.adapter,
      apModel: body.apModel
    })

    return {
      ok: true,
      profile: saved
    }
  } catch (error) {
    throw createError({
      statusCode: 400,
      statusMessage:
        error instanceof Error ? error.message : 'Invalid calibration samples'
    })
  }
})
