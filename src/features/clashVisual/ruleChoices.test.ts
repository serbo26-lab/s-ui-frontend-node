import { describe, it, expect } from 'vitest'
import { typeChoices, targetChoices, parameterChoices, changeRuleType } from './ruleChoices'
import { readConfig, parseRule, formatRule, ruleTypes } from './model'
const c = readConfig(
  'proxy-groups: [{name: Rules,type: select},{name: AI,type: select}]\nproxies: [{name: Custom,type: socks5}]\nsub-rules: {Nested: ["MATCH,DIRECT"]}',
)
describe('rule dropdowns', () => {
  it('offers all rule types with the required sources, retaining existing references', () => {
    expect(typeChoices(c, 'DOMAIN')).toContain('GEOSITE')
    expect(typeChoices(c, 'DOMAIN')).toContain('SUB-RULE')
    const config = { ...c, 'rule-providers': { Local: { type: 'inline' } } }
    expect(typeChoices(config, 'DOMAIN')).toEqual(ruleTypes)
    expect(typeChoices(c, 'DOMAIN')).not.toContain('RULE-SET')
    expect(typeChoices(c, 'RULE-SET')).toContain('RULE-SET')
    expect(typeChoices(c, 'PROCESS-NAME')).toContain('PROCESS-NAME')
    expect(typeChoices({}, 'DOMAIN')).not.toContain('SUB-RULE')
  })
  it('uses exact group names and conditional S-UI defaults', () => {
    const values = targetChoices(c, true, 'DOMAIN', 'Generated name')
    expect(values).toEqual(
      expect.arrayContaining(['Rules', 'AI', 'Custom', 'DIRECT', 'GLOBAL', 'Generated name']),
    )
    expect(values).not.toContain('Proxy')
    expect(targetChoices(c, false, 'DOMAIN', '')).toContain('Auto')
    expect(targetChoices(c, true, 'SUB-RULE', '')).toEqual(['Nested'])
  })
  it('only offers applicable parameters, preserving existing options', () => {
    expect(parameterChoices('GEOIP')).toEqual(['no-resolve', 'src'])
    expect(parameterChoices('RULE-SET')).toEqual(['no-resolve', 'src'])
    expect(parameterChoices('SRC-IP-CIDR')).toEqual([])
    expect(parameterChoices('DOMAIN')).toEqual([])
    expect(parameterChoices('DOMAIN', ['no-resolve'])).toEqual(['no-resolve'])
  })
  it('removes inapplicable parameters on an explicit type change', () => {
    const r = changeRuleType(parseRule('GEOIP,private,AI,no-resolve'), 'DOMAIN', c, true)
    expect(r.options).toEqual([])
    expect(r.target).toBe('AI')
    expect(formatRule({ ...r, value: 'example.test' })).toBe('DOMAIN,example.test,AI')
  })
  it('handles MATCH and SUB-RULE without inventing target names or values', () => {
    const r = parseRule('DOMAIN,example.test,AI')
    expect(formatRule(changeRuleType(r, 'MATCH', c, true))).toBe('MATCH,AI')
    expect(changeRuleType(r, 'SUB-RULE', c, true).target).toBe('')
    expect(changeRuleType(parseRule('MATCH,AI'), 'DOMAIN', c, true).value).toBe('')
    expect(
      changeRuleType(parseRule('DOMAIN,example.test,Generated'), 'DOMAIN-SUFFIX', c, true).target,
    ).toBe('Generated')
  })
})
