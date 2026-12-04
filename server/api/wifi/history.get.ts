import { getSignalHistory } from '~/server/services/wifi/signalHistory'

export default defineEventHandler((event) => {
  const query = getQuery(event)
  const id = typeof query.id === 'string' ? query.id : undefined

  return {
    history: getSignalHistory(id)
  }
})
