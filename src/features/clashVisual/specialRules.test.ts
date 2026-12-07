import { describe, it, expect } from 'vitest'
import {
  parseRule,
  formatRule,
  parseCondition,
  formatCondition,
  parseChildren,
  readConfig,
} from './model'
import { providerChoices, typeChoices, parameterChoices, targetChoices } from './ruleChoices'
import { validLeaf } from './ruleValidation'
import { validConditions, toLogical } from './logical'
const c = readConfig(
  'rule-providers: {domains: {behavior: domain}, addresses: {behavior: ipcidr}, mixed: {behavior: classical}}\nsub-rules: {nested: ["MATCH,DIRECT"]}',
)
describe('special rule fields', () => {
  it('offers only declared providers and keeps a pre-existing unknown name', () => {
    expect(providerChoices(c)).toEqual(['domains', 'addresses', 'mixed'])
    expect(providerChoices(c, 'legacy')).toContain('legacy')
    expect(typeChoices({}, 'DOMAIN')).not.toContain('RULE-SET')
    expect(typeChoices(c, 'DOMAIN')).toContain('RULE-SET')
    expect(targetChoices(c, true, 'SUB-RULE', '')).toEqual(['nested'])
  })
  it('chooses flags according to provider behavior', () => {
    expect(parameterChoices('RULE-SET', [], c, 'domains')).toEqual([])
    expect(parameterChoices('RULE-SET', [], c, 'addresses')).toEqual(['no-resolve', 'src'])
    expect(parameterChoices('RULE-SET', [], c, 'mixed')).toEqual(['no-resolve', 'src'])
    expect(validLeaf('RULE-SET', 'domains', ['src'], c)).toBe(false)
    expect(validLeaf('RULE-SET', 'addresses', ['src'], c)).toBe(true)
    expect(validLeaf('RULE-SET', 'missing', [], c)).toBe(false)
  })
  it('round-trips SUB-RULE, including compound predicates', () => {
    for (const raw of [
      'SUB-RULE,(NETWORK,tcp),nested',
      'SUB-RULE,(AND,((DOMAIN-SUFFIX,example.org),(NETWORK,udp))),nested',
    ]) {
      const rule = parseRule(raw),
        predicate = parseCondition(rule.value)!
      expect(rule.structured).toBe(true)
      expect(validConditions('SUB-RULE', [predicate], 0, c)).toBe(true)
      expect(formatRule({ ...rule, value: formatCondition(predicate) })).toBe(raw)
      expect(parseChildren(toLogical(rule, 'AND'))).toEqual([predicate])
    }
  })
  it('validates network, CIDR and ports without resolving or fetching anything', () => {
    for (const value of ['tcp', 'UDP']) expect(validLeaf('NETWORK', value, [])).toBe(true)
    expect(validLeaf('NETWORK', 'other', [])).toBe(false)
    for (const value of ['192.0.2.1/24', '2001:db8::1/64', '::/0', '::ffff:192.0.2.1/128'])
      expect(validLeaf('IP-CIDR', value, [])).toBe(true)
    for (const value of [
      '192.0.2.256/24',
      '192.0.2.1/33',
      '192.0.2.1',
      '2001:db8::/129',
      '2001:::1/64',
    ])
      expect(validLeaf('IP-CIDR', value, [])).toBe(false)
    for (const value of ['443', '80/443', '6881-6889/443'])
      expect(validLeaf('DST-PORT', value, [])).toBe(true)
    for (const value of ['65536', '80-1', 'abc', '80/', '80,443'])
      expect(validLeaf('DST-PORT', value, [])).toBe(false)
  })
  it('preserves regex payload commas and does not apply the JS regex dialect', () => {
    const text = 'DOMAIN-REGEX,(?i)^a{1,2}\\.test$,DIRECT'
    const r = parseRule(text)
    expect(r.structured).toBe(true)
    expect(r.value).toBe('(?i)^a{1,2}\\.test$')
    expect(formatRule(r)).toBe(text)
    expect(validLeaf(r.type, r.value, r.options)).toBe(true)
    expect(validLeaf('DOMAIN', 'a,b', [])).toBe(false)
  })
})
