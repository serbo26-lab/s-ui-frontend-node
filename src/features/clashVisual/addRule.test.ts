import { describe, it, expect } from 'vitest'
import { insertRule } from './operations'
import { readConfig } from './model'
describe('add rule', () => {
  it('inserts before MATCH and preserves unrelated fields and comments', () => {
    const source =
      '# keep\nmode: rule\nrules:\n  - DOMAIN,a.test,DIRECT # keep rule\n  - MATCH,Proxy\nunknown: {keep: true}\n'
    const result = insertRule(source, ['rules'], 'DOMAIN-SUFFIX,b.test,Proxy')
    expect(result.index).toBe(1)
    expect(readConfig(result.source)).toEqual({
      ...readConfig(source),
      rules: ['DOMAIN,a.test,DIRECT', 'DOMAIN-SUFFIX,b.test,Proxy', 'MATCH,Proxy'],
    })
    expect(result.source).toContain('# keep rule')
  })
  it('appends when no MATCH and supports existing sub-rules', () => {
    const source = 'sub-rules: {A: ["NETWORK,tcp,DIRECT"], B: ["MATCH,DIRECT"]}\nrules: []\n'
    const result = insertRule(source, ['sub-rules', 'A'], 'NETWORK,udp,DIRECT')
    expect(result.index).toBe(1)
    expect(readConfig(result.source)).toEqual({
      rules: [],
      'sub-rules': { A: ['NETWORK,tcp,DIRECT', 'NETWORK,udp,DIRECT'], B: ['MATCH,DIRECT'] },
    })
  })
  it('creates only rules when missing', () => {
    expect(readConfig(insertRule('mode: rule\n', ['rules'], 'MATCH,DIRECT').source)).toEqual({
      mode: 'rule',
      rules: ['MATCH,DIRECT'],
    })
    expect(readConfig(insertRule('', ['rules'], 'DOMAIN,a.test,DIRECT').source)).toEqual({
      rules: ['DOMAIN,a.test,DIRECT'],
    })
  })
  it('does not insert an additional MATCH or create groups/sub-rules', () => {
    expect(() => insertRule('rules: ["MATCH,DIRECT"]', ['rules'], 'MATCH,REJECT')).toThrow()
    expect(() => insertRule('{}', ['proxy-groups'], 'MATCH,DIRECT')).toThrow()
    expect(() => insertRule('{}', ['sub-rules', 'A'], 'MATCH,DIRECT')).toThrow()
  })
  it('rejects invalid and alias-backed lists', () => {
    expect(() => insertRule('rules: wrong', ['rules'], 'MATCH,DIRECT')).toThrow()
    expect(() =>
      insertRule('saved: &r ["MATCH,DIRECT"]\nrules: *r\n', ['rules'], 'DOMAIN,a.test,DIRECT'),
    ).toThrow()
    expect(() => insertRule('{}', ['rules'], 'DOMAIN,,DIRECT')).toThrow()
  })
})
