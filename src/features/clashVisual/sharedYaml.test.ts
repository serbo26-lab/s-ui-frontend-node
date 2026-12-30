import { expect, it } from 'vitest'
import { setValue, deleteValue, moveValue, readConfig } from './model'
import { insertRule } from './operations'

it.each([
  'dns: {enable: &state true}\ntun: {enable: *state}',
  'dns: &common {enable: true}\ntun: *common',
  'dns: &common {enable: true}\ntun: {<<: *common}',
])('leaves consumers of shared YAML untouched in %s', (s) => {
  expect(() => setValue(s, ['dns', 'enable'], false)).toThrow()
  expect(() => deleteValue(s, ['dns', 'enable'])).toThrow()
  expect(readConfig(setValue(s, ['ipv6'], true)).tun).toEqual({ enable: true })
})

it('keeps unused anchors editable and protects a shared sequence from reordering', () => {
  const source = 'rules: &shared ["DOMAIN,example.test,REJECT","MATCH,DIRECT"]'
  expect(readConfig(deleteValue(source, ['rules', 0])).rules).toEqual(['MATCH,DIRECT'])
  const linked = source + '\nsub-rules: {Other: *shared}'
  expect(() => moveValue(linked, ['rules'], 0, 1)).toThrow()
  expect(() => insertRule(linked, ['rules'], 'DOMAIN,example.test,DIRECT')).toThrow()
})
