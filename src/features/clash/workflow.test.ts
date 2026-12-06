import { expect, it } from 'vitest'
import { applicableFields, choiceTerm, fieldChoices, fieldTerm, referenceOptions } from './workflow'
import { schema } from './schema'

it('keeps reference suggestions within their entity and excludes group loops', () => {
  const config = { 'proxy-groups': [{ name: 'A', proxies: ['B'] }, { name: 'B', proxies: ['DIRECT'] }, { name: 'C', proxies: ['A'] }], 'proxy-providers': { source: {} }, proxies: [{ name: 'Leaf' }] }
  const targets = ['DIRECT', 'A', 'B', 'C', 'Leaf']
  expect(referenceOptions(['proxy-groups', 1, 'proxies', 0], config, targets)).toEqual(['DIRECT', 'Leaf'])
  expect(referenceOptions(['proxy-groups', 0, 'use', 0], config, targets)).toEqual(['source'])
  expect(referenceOptions(['proxy-groups', 0, 'empty-fallback'], config, targets)).toEqual(['DIRECT', 'Leaf'])
  expect(referenceOptions(['dns', 'nameserver', 0], config, targets)).toBeUndefined()
})

it('does not suggest incompatible provider encodings or reuse group labels for rule content', () => {
  const field = { key: 'behavior', kind: 'string' as const, choices: ['domain', 'ipcidr', 'classical'] }
  const config = { 'rule-providers': { source: { format: 'mrs', behavior: 'classical' } } }
  expect(fieldChoices(['rule-providers','source','behavior'],field,config)).toEqual(['domain','ipcidr'])
  expect(config['rule-providers'].source.behavior).toBe('classical')
  expect(choiceTerm(['rule-providers','source'],'behavior','domain')).toBe('domainEntries')
  expect(choiceTerm(['proxy-groups',0],'type','domain')).toBeUndefined()
})

it('uses distinct labels and options for groups, providers and protocols', () => {
  expect(fieldTerm(['proxy-groups', 0], 'type')).toBe('groupType')
  expect(fieldTerm(['rule-providers', 'source'], 'type')).toBe('providerType')
  expect(fieldTerm(['proxies', 0], 'type')).toBe('proxyProtocol')
  expect(choiceTerm(['proxies', 0], 'type', 'http')).toBeUndefined()
  expect(choiceTerm(['rule-providers', 'source'], 'type', 'http')).toBe('urlSource')
  expect(fieldTerm(['proxies', 0, 'ws-opts'], 'path')).toBeUndefined()
  expect(fieldTerm(['proxies', 0], 'url')).toBeUndefined()
  expect(fieldTerm(['proxy-groups', 0], 'url')).toBe('probeUrl')
  expect(fieldTerm(['rule-providers', 'source'], 'url')).toBe('sourceUrl')
  expect(fieldTerm(['proxy-providers', 'source', 'health-check'], 'url')).toBe('probeUrl')
  expect(fieldTerm(['proxy-providers', 'source', 'health-check'], 'interval')).toBe('checkInterval')
  expect(fieldTerm(['proxy-providers', 'source', 'health-check'], 'timeout')).toBe('checkTimeout')
  expect(fieldTerm(['proxies', 0, 'custom-opts'], 'type')).toBe('type')
  const inline = applicableFields(['rule-providers', 'source'], schema.RuleProvider!, { type: 'inline' })
  expect(inline.some(field => field.key === 'payload')).toBe(true)
  expect(inline.some(field => field.key === 'url')).toBe(false)
  expect(applicableFields(['proxy-groups', 0], schema.Group!, { type: 'select' }).some(field => field.key === 'tolerance')).toBe(false)
})
