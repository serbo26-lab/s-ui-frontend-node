import { expect, it } from 'vitest'
import { behaviorControls, groupControls, managedControlKeys, protocolChoices, supportedControl } from './groupControls'

it('covers configured behavior and checks without treating them as arbitrary extension fields', () => {
  const group = { type: 'select', 'default-selected': 'Pool', 'exclude-type': 'Http|Trojan', 'expected-status': 204, hidden: true, lazy: false, timeout: 8000, 'max-failed-times': 5, 'empty-fallback': 'REJECT' }
  const keys = managedControlKeys(group)
  for (const key of Object.keys(group).filter(key => key !== 'type')) expect(keys).toContain(key)
  expect(supportedControl(groupControls.find(field => field.key === 'timeout')!, '8000')).toBe(false)
  expect(managedControlKeys({ type: 'url-test', 'default-selected': 'Pool' })).not.toContain('default-selected')
  expect(behaviorControls.some(field => field.key === 'default-selected')).toBe(true)
})

it('preserves existing protocol spelling while offering readable protocol names', () => {
  const choices = protocolChoices('HTTP|vless|Future')
  expect(choices.find(item => item.title === 'HTTP')?.value).toBe('HTTP')
  expect(choices.find(item => item.title === 'VLESS')?.value).toBe('vless')
  expect(choices.some(item => ['Future', 'Direct', 'Selector'].includes(item.value))).toBe(false)
  expect(protocolChoices('HTTP|vless|Future', true).find(item => item.value === 'Future')).toEqual({ value: 'Future', title: 'Future' })
})
