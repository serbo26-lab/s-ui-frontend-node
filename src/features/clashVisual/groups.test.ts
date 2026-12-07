import { describe, it, expect } from 'vitest'
import {
  availableGroupFields,
  changeGroupType,
  groupIssues,
  groupMemberChoices,
} from './groupModel'
import { saveGroup } from './operations'
import { readConfig, asList, asMap, type Mapping } from './model'
import { checkConfig } from './checks'
const config = readConfig(
  'proxy-groups: [{name: A,type: select,proxies: [DIRECT]}, {name: B,type: select,proxies: [A]}]\nproxy-providers: {source: {type: inline}}\nrules: ["MATCH,B"]',
)
const group = (type = 'select'): Mapping => ({ name: 'C', type, proxies: ['DIRECT'] })
const errors = (g: Mapping, c = config, index = -1) =>
  groupIssues(c, index, g, true, false).filter((i) => i.level === 'error')
describe('group constructor', () => {
  it('offers fields by type without inventing fields on edit', () => {
    expect(availableGroupFields(group(), config)).toContain('default-selected')
    expect(availableGroupFields(group(), config)).not.toContain('strategy')
    expect(availableGroupFields(group('url-test'), config)).toContain('tolerance')
    expect(availableGroupFields(group('load-balance'), config)).toContain('strategy')
    expect(
      availableGroupFields({ ...group('load-balance'), strategy: 'round-robin' }, config),
    ).not.toContain('hash-key')
    expect(
      changeGroupType(
        { ...group('url-test'), tolerance: 60, url: 'https://example.test', hidden: true },
        'select',
      ),
    ).toEqual({ ...group(), url: 'https://example.test', hidden: true })
  })
  it('checks empty groups, duplicate names, providers and cycles', () => {
    expect(errors({ name: 'C', type: 'select' }).map((x) => x.term)).toContain('emptyGroup')
    expect(errors({ ...group(), name: 'DIRECT' }).map((x) => x.term)).toContain('duplicateName')
    expect(errors({ ...group(), name: 'A' }).map((x) => x.term)).toContain('duplicateName')
    expect(errors({ ...group(), use: ['missing'] }).map((x) => x.term)).toContain('missingProvider')
    expect(
      errors({ name: 'A', type: 'select', proxies: ['B'] }, config, 0).map((x) => x.term),
    ).toContain('cycle')
    expect(
      groupMemberChoices(config, 0, { name: 'A', type: 'select', proxies: [] }, true, false),
    ).not.toContain('B')
    expect(
      groupMemberChoices(config, 0, { name: 'A', type: 'select', proxies: [] }, true, false),
    ).not.toContain('A')
    expect(errors({ name: 'C', type: 'select', 'include-all-proxies': true })).toEqual([])
  })
  it('checks strategy, fallback, numeric ranges and HTTP status', () => {
    expect(
      errors({ ...group('load-balance'), strategy: 'round-robin', 'hash-key': 'in-user' }).map(
        (x) => x.detail,
      ),
    ).toContain('hash-key')
    expect(errors({ ...group(), 'empty-fallback': 'A' }).map((x) => x.detail)).toContain(
      'empty-fallback',
    )
    expect(
      errors({
        ...group('url-test'),
        tolerance: 65536,
        interval: -1,
        'expected-status': '503-400',
      }).map((x) => x.detail),
    ).toEqual(expect.arrayContaining(['tolerance', 'interval', 'expected-status']))
    expect(
      errors({ ...group('url-test'), tolerance: 20, 'expected-status': '200/204/400-503' }),
    ).toEqual([])
    expect(
      errors({ ...group('load-balance'), strategy: 'sticky-sessions', 'hash-key': 'in-user' }),
    ).toEqual([])
  })
  it('adds, edits and moves only groups, preserving unchanged YAML nodes', () => {
    const source =
      '# keep\nproxy-groups:\n  - name: A\n    type: select\n    proxies:\n      - DIRECT # direct note\n      - REJECT # reject note\n    unknown:\n      x: 1 # x note\n      y: 2 # y note\n  - {name: B, type: select, proxies: [A]}\nrules: ["MATCH,B"]\n'
    const original = asMap(asList(readConfig(source)['proxy-groups'])[0])
    expect(saveGroup(source, 0, 1, original)).toBe(source)
    const changed = saveGroup(source, 0, 2, {
      ...original,
      proxies: ['REJECT', 'DIRECT'],
      unknown: { x: 3, y: 2 },
    })
    expect(changed).toContain('# reject note')
    expect(changed).toContain('# direct note')
    expect(changed).toContain('# y note')
    const parsed = readConfig(changed)
    expect(parsed.rules).toEqual(['MATCH,B'])
    expect(asMap(asList(parsed['proxy-groups'])[1]).proxies).toEqual(['REJECT', 'DIRECT'])
    const added = readConfig(saveGroup(changed, -1, 1, group()))
    expect(asMap(asList(added['proxy-groups'])[0]).name).toBe('C')
    expect(readConfig(saveGroup('{}', -1, 1, group()))['proxy-groups']).toEqual([group()])
  })
  it('does not silently edit alias-backed or merged group fields', () => {
    const source =
      'base: &g {name: A,type: select,proxies: [DIRECT]}\nproxy-groups: [*g]\nrules: ["MATCH,A"]'
    const g = asMap(asList(readConfig(source)['proxy-groups'])[0])
    expect(saveGroup(source, 0, 1, g)).toBe(source)
    expect(() => saveGroup(source, 0, 1, { ...g, name: 'B' })).toThrow()
  })
  it('shared diagnostics report group mistakes without changing rules', () => {
    const c = {
      ...config,
      'proxy-groups': [
        { name: 'A', type: 'select', proxies: ['B'] },
        { name: 'B', type: 'select', proxies: ['A'] },
      ],
    }
    expect(checkConfig(c, true, false).filter((f) => f.term === 'cycle')).toHaveLength(2)
  })
})
