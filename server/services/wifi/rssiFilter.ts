/**
 * Exponential Moving Average (EMA) filter for RSSI measurements,
 * keyed by BSSID (or BSSID + frequency).
 */
export class RSSIFilter {
  private values = new Map<string, number>()

  constructor(private alpha = 0.3) {}

  update(id: string, measurement: number): number {
    const previous = this.values.get(id)

    const filtered =
      previous === undefined
        ? measurement
        : this.alpha * measurement + (1 - this.alpha) * previous

    this.values.set(id, filtered)

    return filtered
  }

  clear(id?: string) {
    if (id) {
      this.values.delete(id)
    } else {
      this.values.clear()
    }
  }
}
