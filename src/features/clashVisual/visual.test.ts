import { describe, it, expect } from 'vitest'
import { readConfig, moveValue, deleteValue, parseRule } from './model'
import { changeExisting, duplicateEntry } from './operations'
import { checkConfig } from './checks'
const raw =
  '# original\nproxy-groups:\n  - name: A\n    type: select\n    proxies: [DIRECT]\n    interval: 300 # keep comment\n  - name: B\n    type: select\n    proxies: [A]\nrules:\n  - DOMAIN-SUFFIX,example.invalid,A # first\n  - DOMAIN,x.example.invalid,B\n  - MATCH,B\nunknown: {keep: true}\n'
describe('visual editor only', () => {
  it('refuses numeric values that cannot survive a visual edit without loss', () => {
    for (const value of ['.nan', '.inf', '-.inf', '9007199254740993'])
      expect(() => readConfig('custom: ' + value)).toThrow()
  })
  it('does not inject defaults into empty input', () => expect(readConfig('')).toEqual({}))
  it('keeps exact original on no-op and refuses missing fields', () => {
    expect(changeExisting(raw, ['proxy-groups', 0, 'interval'], 300)).toBe(raw)
    expect(() => changeExisting(raw, ['proxy-groups', 0, 'url'], 'test')).toThrow()
  })
  it('changes only the existing scalar, preserving surrounding values and comments', () => {
    const edited = changeExisting(raw, ['proxy-groups', 0, 'interval'], 600)
    const expected = readConfig(raw)
    ;(expected['proxy-groups'] as Record<string, unknown>[])[0]!.interval = 600
    expect(readConfig(edited)).toEqual(expected)
    expect(edited).toContain('# keep comment')
    expect(edited).toContain('# original')
  })
  it('duplicates a rule without modifying the original', () => {
    const edited = duplicateEntry(raw, ['rules'], 0, true)
    expect(readConfig(edited).rules).toEqual([
      'DOMAIN-SUFFIX,example.invalid,A',
      'DOMAIN-SUFFIX,example.invalid,A',
      'DOMAIN,x.example.invalid,B',
      'MATCH,B',
    ])
  })
  it('duplicates a group with unique name and existing fields only', () => {
    const edited = duplicateEntry(raw, ['proxy-groups'], 0, true)
    const groups = readConfig(edited)['proxy-groups'] as Record<string, unknown>[]
    expect(groups[1]).toEqual({ ...groups[0], name: 'A (2)' })
    expect(readConfig(edited).rules).toEqual(readConfig(raw).rules)
  })
  it('moves and deletes entries retaining other data', () => {
    const edited = moveValue(raw, ['rules'], 1, 0)
    expect((readConfig(edited).rules as string[])[0]).toBe('DOMAIN,x.example.invalid,B')
    expect(readConfig(deleteValue(edited, ['rules', 0])).rules).toEqual([
      'DOMAIN-SUFFIX,example.invalid,A',
      'MATCH,B',
    ])
  })
  it('refuses alias or anchor duplication and merged field editing', () => {
    const a = 'proxy-groups:\n  - &a {name: A,type: select}\n  - *a\n'
    expect(() => duplicateEntry(a, ['proxy-groups'], 0, true)).toThrow()
    expect(() => duplicateEntry(a, ['proxy-groups'], 1, true)).toThrow()
    expect(() => changeExisting(a, ['proxy-groups', 1, 'name'], 'B')).toThrow()
  })
  it('keeps comma-containing logical expression together', () => {
    expect(parseRule('AND,((NETWORK,udp),(DOMAIN-SUFFIX,example.invalid)),A').target).toBe('A')
  })
  it('reports static overlap, duplicates, unknown targets and cycles', () => {
    const c = readConfig(raw)
    const findings = checkConfig(c, true, false)
    expect(findings.some((f) => f.term === 'covered' && f.path[1] === 1)).toBe(true)
    expect(
      checkConfig(readConfig(duplicateEntry(raw, ['rules'], 0, true)), true, false).some(
        (f) => f.term === 'duplicateRule',
      ),
    ).toBe(true)
    const cycle = readConfig(
      'proxy-groups: [{name: A,type: select,proxies: [B]},{name: B,type: select,proxies: [A]}]\nrules: ["MATCH,Missing"]',
    )
    expect(checkConfig(cycle, true, false).map((f) => f.term)).toEqual(
      expect.arrayContaining(['cycle', 'dynamicReference']),
    )
  })
  it('does not report coverage from PASS or SUB-RULE', () => {
    const c = readConfig(
      'rules: ["DOMAIN-SUFFIX,example.invalid,PASS","DOMAIN,a.example.invalid,DIRECT"]',
    )
    expect(checkConfig(c, true, false).some((f) => f.term === 'covered')).toBe(false)
  })
})
