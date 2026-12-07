import { describe, it, expect } from 'vitest'
import { parseRule, parseChildren, formatRule, readConfig } from './model'
import { targetChoices, safeSubTarget, normalizeOptions } from './ruleChoices'
import { validLeaf, coreBalanced } from './ruleValidation'
import { canonicalRule, impossibleConditions, validConditions, toLogical } from './logical'
import { checkConfig } from './checks'
const config = readConfig(
  'rule-providers: {d: {behavior: domain}, ip: {behavior: ipcidr}}\nsub-rules: {A: ["SUB-RULE,(NETWORK,tcp),B"], B: ["MATCH,DIRECT"], C: ["SUB-RULE,(NETWORK,tcp),A"]}',
)
describe('audit fixes', () => {
  it('switches mutually exclusive flags and normalizes case', () => {
    expect(
      normalizeOptions('IP-CIDR', ['NO-RESOLVE', 'src'], config, '192.0.2.0/24', ['no-resolve']),
    ).toEqual(['src'])
    expect(
      normalizeOptions('IP-CIDR', ['src', 'no-resolve'], config, '192.0.2.0/24', ['src']),
    ).toEqual(['no-resolve'])
    expect(normalizeOptions('IP-CIDR', ['SRC', 'SRC'])).toEqual(['src'])
    expect(validLeaf('IP-CIDR', '192.0.2.0/24', ['NO-RESOLVE'])).toBe(false)
    expect(validLeaf('IP-CIDR', '192.0.2.0/24', ['src', 'no-resolve'])).toBe(false)
  })
  it('removes inapplicable provider flags', () => {
    expect(normalizeOptions('RULE-SET', ['src'], config, 'd')).toEqual([])
    expect(normalizeOptions('RULE-SET', ['NO-RESOLVE'], config, 'ip')).toEqual(['no-resolve'])
  })
  it('offers PASS-RULE and prevents direct and indirect SUB-RULE cycles', () => {
    expect(targetChoices(config, true, 'DOMAIN', '')).toContain('PASS-RULE')
    expect(targetChoices(config, true, 'SUB-RULE', 'A', ['sub-rules', 'B', 0])).toEqual([])
    expect(targetChoices(config, true, 'SUB-RULE', 'C', ['sub-rules', 'A', 0])).toEqual(['B'])
    expect(safeSubTarget(config, ['rules', 0], 'A')).toBe(true)
    expect(safeSubTarget(config, ['rules', 0], 'Absent')).toBe(false)
  })
  it('normalizes edited nested parameters without rewriting the original object', () => {
    const r = parseRule('AND,((IP-CIDR,192.0.2.0/24,SRC,NO-RESOLVE),(NETWORK,tcp)),DIRECT')
    expect(formatRule(canonicalRule(r))).toBe(
      'AND,((IP-CIDR,192.0.2.0/24,src),(NETWORK,tcp)),DIRECT',
    )
    expect(r.value).toContain('SRC,NO-RESOLVE')
  })
  it('finds only proven contradictions within AND and preserves OR/NOT', () => {
    const impossible = (raw: string) => {
      const r = parseRule(raw)
      return impossibleConditions(r.type, parseChildren(r.value)!)
    }
    expect(impossible('AND,((NETWORK,tcp),(NETWORK,udp)),DIRECT')).toBe(true)
    expect(impossible('AND,((DOMAIN,a.test),(DOMAIN,b.test)),DIRECT')).toBe(true)
    expect(impossible('AND,((DOMAIN-SUFFIX,a.test),(DOMAIN,b.test)),DIRECT')).toBe(true)
    expect(impossible('AND,((DOMAIN-SUFFIX,a.test),(DOMAIN,x.a.test)),DIRECT')).toBe(false)
    expect(impossible('OR,((NETWORK,tcp),(NETWORK,udp)),DIRECT')).toBe(false)
    expect(impossible('AND,((NETWORK,tcp),(NOT,((NETWORK,tcp)))),DIRECT')).toBe(true)
    expect(impossible('AND,((NETWORK,tcp),(OR,((NETWORK,tcp),(NETWORK,udp)))),DIRECT')).toBe(false)
    expect(toLogical(parseRule('NOT,((NETWORK,tcp)),DIRECT'), 'AND')).toBe(
      '((NOT,((NETWORK,tcp))))',
    )
  })
  it('rejects URL payloads and bad domain labels', () => {
    for (const v of [
      'https://example.org',
      'example.org/path',
      'example..org',
      '-foo.org',
      '*.example.org',
      'foo bar',
    ])
      expect(validLeaf('DOMAIN', v, [])).toBe(false)
    for (const v of [
      'example.org',
      'localhost',
      'xn--e1afmkfd.xn--p1ai',
      'пример.рф',
      '_service.example.org',
    ])
      expect(validLeaf('DOMAIN', v, [])).toBe(true)
    expect(validLeaf('DOMAIN-WILDCARD', '*.example.org', [])).toBe(true)
  })
  it('handles regexp2 syntax without executing regex and uses raw parenthesis ranges', () => {
    expect(validLeaf('DOMAIN-REGEX', '(?i)^a{1,2}\\.test$', [])).toBe(true)
    expect(validLeaf('DOMAIN-REGEX', '(?<=foo)bar', [])).toBe(true)
    expect(validLeaf('DOMAIN-REGEX', '[', [])).toBe(false)
    expect(validLeaf('DOMAIN-REGEX', '^foo\\(bar$', [])).toBe(true)
    expect(coreBalanced('^foo\\(bar$')).toBe(false)
    expect(parseRule('AND,((DOMAIN-REGEX,^foo\\(bar$),(NETWORK,tcp)),DIRECT').structured).toBe(
      false,
    )
    const r = parseRule('AND,((DOMAIN-REGEX,(?i)^a{1,2}\\.test$),(NETWORK,tcp)),DIRECT')
    expect(validConditions(r.type, parseChildren(r.value)!)).toBe(true)
  })
  it('checks nested unknown providers, malformed values, contradictions and circular references', () => {
    const c = readConfig(
      'rules: ["AND,((RULE-SET,missing),(NETWORK,tcp),(NETWORK,udp)),DIRECT","AND,((DOMAIN,https://example.org),(NETWORK,tcp)),DIRECT"]\nsub-rules: {A: ["SUB-RULE,(NETWORK,tcp),B"], B: ["SUB-RULE,(NETWORK,tcp),A"]}',
    )
    const findings = checkConfig(c, true, false)
    expect(findings.map((f) => f.term)).toEqual(
      expect.arrayContaining(['missingProvider', 'contradiction', 'invalidValue', 'subCycle']),
    )
    expect(findings.filter((f) => f.term === 'subCycle')).toHaveLength(2)
  })
})
