import { loadCalibrationProfiles } from '~/server/services/wifi/calibrationService'

export default defineEventHandler(() => {
  return {
    profiles: loadCalibrationProfiles()
  }
})
