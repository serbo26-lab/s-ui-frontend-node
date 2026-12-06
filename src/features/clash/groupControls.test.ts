import { expect, it } from 'vitest'
import { behaviorControls, groupControls, initialMemberOptions, managedControlKeys, protocolChoices, replaceMemberKind, supportedControl } from './groupControls'

it('covers configured behavior and checks without treating them as arbitrary extension fields', () => {
  const group = { type: 'select', 'default-selected': 'Pool', 'exclude-type': 'Http|Trojan', 'expected-status': 204, hidden: true, lazy: false, timeout: 8000, 'max-failed-times': 5, 'empty-fallback': 'REJECT' }
  const keys = managedControlKeys(group)
  for (const key of Object.keys(group).filter(key => key !== 'type')) expect(keys).toContain(key)
  expect(supportedControl(groupControls.find(field => field.key === 'timeout')!, '8000')).toBe(false)
  expect(managedControlKeys({ type: 'url-test', 'default-selected': 'Pool' })).not.toContain('default-selected')
  expect(behaviorControls.some(field => field.key === 'default-selected')).toBe(true)
})

it('keeps the other member kind, interleaved order and duplicates while editing one picker', () => {
  const groups = new Set(['G', 'H'])
  expect(replaceMemberKind(['A', 'G', 'B', 'H', 'B'], ['G'], groups, true)).toEqual(['A', 'G', 'B', 'B'])
  expect(replaceMemberKind(['A', 'G', 'B', 'H'], ['B', 'C'], groups, false)).toEqual(['G', 'B', 'H', 'C'])
  expect(replaceMemberKind(['A', 'G', 'A'], ['A', 'A'], groups, false)).toEqual(['A', 'G', 'A'])
})

it('offers the initial selection only from explicit members and included static proxies', () => {
  const config = { 'proxy-groups': [{ name: 'Unselected' }], proxies: [{ name: 'Edge' }] }
  expect(initialMemberOptions({ proxies: ['Pool', 'DIRECT'] }, config)).toEqual(['Pool', 'DIRECT'])
  expect(initialMemberOptions({ proxies: ['Pool'], 'include-all-proxies': true }, config)).toEqual(['Pool', 'Edge'])
})

it('preserves existing protocol spelling while offering readable protocol names', () => {
  const choices = protocolChoices('HTTP|vless|Future')
  expect(choices.find(item => item.title === 'HTTP')?.value).toBe('HTTP')
  expect(choices.find(item => item.title === 'VLESS')?.value).toBe('vless')
  expect(choices.find(item => item.value === 'Future')).toEqual({ value: 'Future', title: 'Future' })
})
