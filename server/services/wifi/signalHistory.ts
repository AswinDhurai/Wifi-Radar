export interface SignalHistoryEntry {
  timestamp: number
  rawRssi: number
  filteredRssi: number | null
  distance: number | null
  frequency: number | null
}

const MAX_HISTORY_PER_AP = 30
const historyStore = new Map<string, SignalHistoryEntry[]>()

export function recordSignalHistory(
  id: string,
  entry: SignalHistoryEntry
): void {
  const list = historyStore.get(id) ?? []
  list.push(entry)
  if (list.length > MAX_HISTORY_PER_AP) {
    list.shift()
  }
  historyStore.set(id, list)
}

export function getSignalHistory(id?: string): Record<string, SignalHistoryEntry[]> {
  if (id) {
    return { [id]: historyStore.get(id) ?? [] }
  }
  return Object.fromEntries(historyStore.entries())
}
