import { expect, it } from 'vitest'
import { usageColor, usagePercent } from './clientUsage'

const gib = 2 ** 30

it.each([
  { used: gib, volume: 0, percent: 0, color: 'success' },
  { used: 1, volume: 3, percent: 33, color: 'success' },
  { used: 2, volume: 3, percent: 67, color: 'success' },
  { used: 90, volume: 100, percent: 90, color: 'success' },
  { used: 91, volume: 100, percent: 91, color: 'warning' },
  { used: gib - 1, volume: gib, percent: 99, color: 'warning' },
  { used: gib, volume: gib, percent: 100, color: 'error' },
  { used: gib + 1, volume: gib, percent: 100, color: 'error' },
  { used: 2 * gib, volume: gib, percent: 200, color: 'error' },
])('shows $percent% and $color for $used bytes with quota $volume', ({ used, volume, percent, color }) => {
  const up = Math.floor(used / 2)
  const actual = usagePercent({ up, down: used - up, volume })
  expect(actual).toBe(percent)
  expect(usageColor(actual)).toBe(color)
})
