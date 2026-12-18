import type { Client } from './clients'

export function usagePercent({ up, down, volume }: Pick<Client, 'up' | 'down' | 'volume'>): number {
  if (volume <= 0) return 0
  const used = up + down
  const rounded = Math.round(used * 100 / volume)
  // Only show 100% once the quota is exhausted. Keep higher percentages for overages.
  return used < volume ? Math.min(rounded, 99) : rounded
}

export function usageColor(percent: number) {
  if (percent >= 100) return 'error'
  return percent > 90 ? 'warning' : 'success'
}
