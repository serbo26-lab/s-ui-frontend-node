import { expect, it } from 'vitest'
import { actions, exclusionKind, memberCatalog, memberOptions, networkTypes, replaceExclusions, serviceAdapters, groupAdapters } from './domain'

it('keeps protocols, service adapters and group mechanisms in separate namespaces', () => {
  expect(Object.keys(networkTypes)).toHaveLength(24)
  expect(serviceAdapters).toHaveLength(8)
  expect(groupAdapters).toHaveLength(5)
  for (const name of [...serviceAdapters, ...groupAdapters, 'Future']) expect(exclusionKind(name)).toBe('technical')
  expect(exclusionKind('vLeSs')).toBe('protocol')
  expect(actions).toContain('PASS-RULE')
})

it('classifies by definitions instead of names and loads only actual generated connections', () => {
  const config = { proxies: [{ name: 'Auto', type: 'vless' }, { name: 'VLESS', type: 'reject' }], 'proxy-groups': [{ name: 'DIRECT copy', type: 'select' }] }
  const catalog = memberCatalog(config, true, [{ name: 'Client edge', type: 'hysteria2' }])
  expect(catalog.find(member => member.name === 'Auto')?.kind).toBe('connection')
  expect(catalog.find(member => member.name === 'VLESS')?.kind).toBe('action')
  expect(catalog.find(member => member.name === 'DIRECT copy')?.kind).toBe('group')
  expect(catalog.find(member => member.name === 'Client edge')?.kind).toBe('connection')
  expect(catalog.some(member => member.name === 'GLOBAL')).toBe(false)
  expect(catalog.some(member => member.name === 'Proxy')).toBe(false)
  expect(memberCatalog({}, false).filter(member => member.kind === 'group').map(member => member.name)).toEqual(['Proxy', 'Auto'])
})

it('blocks ancestor cycles while allowing valid explicit actions and an independent Proxy group', () => {
  const config = { 'proxy-groups': [{ name: 'A', proxies: ['B'] }, { name: 'B', proxies: ['DIRECT'] }, { name: 'C', proxies: ['A'] }, { name: 'Proxy', proxies: ['DIRECT'] }, { name: 'Auto', proxies: ['DIRECT'] }] }
  const catalog = memberCatalog(config, false)
  const allowed = memberOptions(catalog, config, 'B', false).map(member => member.name)
  for (const name of ['A', 'B', 'C']) expect(allowed).not.toContain(name)
  expect(allowed).toContain('DIRECT')
  expect(memberOptions(catalog, config, 'Auto', false).map(member => member.name)).toContain('Proxy')
  expect(memberCatalog({ proxies: [{ name: 'DIRECT', type: 'vless' }] }, true).find(member => member.name === 'DIRECT')?.kind).toBe('unresolved')
})

it('edits protocol exclusions without discarding other kinds, duplicates or casing', () => {
  const original = 'Direct|vless|Selector|VLESS|Future|Http'
  expect(replaceExclusions(original, ['vless', 'Trojan'], 'protocol')).toBe('Direct|vless|Selector|VLESS|Future|Trojan')
  expect(replaceExclusions(original, ['Selector'], 'technical')).toBe('vless|Selector|VLESS|Http')
})
