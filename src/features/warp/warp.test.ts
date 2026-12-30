import { expect, it } from 'vitest'
import { languages, i18n } from '@/locales'
import { warpMessages } from './locales'
import { splitDNS, numeric, rangeValid, setTargets } from './types'

it('retains the order and empty slots of custom DNS input for validation', () => {
  expect(splitDNS(' 192.0.2.1, 2001:db8::1 ,192.0.2.2 ')).toEqual(['192.0.2.1', '2001:db8::1', '192.0.2.2'])
  expect(splitDNS('  ')).toEqual([])
  expect(splitDNS('192.0.2.1,,')).toEqual(['192.0.2.1', '', ''])
})
it('enforces interval and integer bounds', () => {
  for (const bad of ['5-4', '-1-5', '5- 6', '1.2-3', '5-', '0-2147483648']) expect(rangeValid(bad)).toBe(false)
  expect(rangeValid('')).toBe(true)
  expect(rangeValid(' ')).toBe(false)
  expect(rangeValid('0-0')).toBe(true)
  expect(rangeValid('27-97')).toBe(true)
  for (const bad of [0, -1, 65536, '1.5', '1e2', '15s', '']) expect(numeric(bad, 1, 65535)).toBe(false)
  expect(numeric('65535', 1, 65535)).toBe(true)
})
it('groups node selections by profile and removes only selected rows', () => {
  const saved = [{ profile_id: 2, node_id: 1 }]
  const next = setTargets(saved, 1, [5, 1, 5], [1, 1])
  expect(next).toEqual([{ profile_id: 1, inbound_id: 1 }, { profile_id: 1, node_id: 1 }, { profile_id: 1, node_id: 5 }, ...saved])
  expect(setTargets(next, 1, [], [])).toEqual(saved)
  expect(saved).toHaveLength(1)
})
it('reuses one WARP profile for ten nodes and local inbounds without duplicate pairs', () => {
  const initial = setTargets([], 1, [], [1])
  const nodes = Array.from({ length: 10 }, (_, i) => i + 1)
  const next = setTargets(initial, 1, [...nodes, 1], [1, 2, 1])
  expect(next).toEqual(setTargets([], 1, nodes, [1, 2]))
  expect(setTargets(next, 1, [], [1])).toEqual(initial)
  expect(initial).toEqual([{ profile_id: 1, inbound_id: 1 }])
})
function messageKeys(item: object, prefix: string): string[] {
  return Object.entries(item).flatMap(([key, value]) =>
    typeof value === 'string' ? [prefix + key] : messageKeys(value, prefix + key + '.'))
}

it('provides labels and errors in all six languages', () => {
  expect(Object.keys(warpMessages).sort()).toEqual(languages.map(item => item.value).sort())
  const keys = messageKeys(warpMessages.en.warp, 'warp.')
  for (const value of Object.keys(warpMessages) as (keyof typeof warpMessages)[]) {
    for (const key of keys) {
      expect(i18n.global.te(key, value), key).toBe(true)
      expect(i18n.global.t(key, {}, { locale: value }).trim(), key).not.toBe('')
    }
  }
})
