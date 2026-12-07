import { describe, it, expect } from 'vitest'
import { parseRule, parseChildren, formatChildren, formatRule } from './model'
import {
  toLogical,
  fromLogical,
  validConditions,
  leafParts,
  leafValue,
  switchCondition,
  conditionTypes,
  blankCondition,
} from './logical'
describe('visual logical conditions', () => {
  it('round-trips the requested AND example', () => {
    const text = 'AND,((DOMAIN-SUFFIX,telegram.org),(NETWORK,udp)),Proxy'
    const r = parseRule(text)
    const children = parseChildren(r.value)!
    expect(children).toHaveLength(2)
    expect(validConditions(r.type, children)).toBe(true)
    expect(formatRule({ ...r, value: formatChildren(children) })).toBe(text)
  })
  it('preserves nested AND OR NOT and IP parameters', () => {
    const r = parseRule(
      'OR,((AND,((DOMAIN-SUFFIX,example.org),(NETWORK,tcp))),(NOT,((IP-CIDR,192.0.2.0/24,no-resolve)))),DIRECT',
    )
    const children = parseChildren(r.value)!
    expect(validConditions(r.type, children)).toBe(true)
    expect(formatChildren(children)).toBe(r.value)
    expect(leafParts(children[1]!.children[0]!).options).toEqual(['no-resolve'])
  })
  it('wraps an existing simple condition with its parameters', () => {
    const r = parseRule('IP-CIDR,192.0.2.0/24,DIRECT,no-resolve')
    expect(toLogical(r, 'AND')).toBe('((IP-CIDR,192.0.2.0/24,no-resolve))')
  })
  it('negates a compound expression without dropping conditions', () => {
    const r = parseRule('AND,((DOMAIN-SUFFIX,example.org),(NETWORK,udp)),DIRECT')
    expect(toLogical(r, 'NOT')).toBe('((AND,((DOMAIN-SUFFIX,example.org),(NETWORK,udp))))')
  })
  it('switches AND to OR preserving all children', () => {
    const r = parseRule('AND,((DOMAIN-SUFFIX,example.org),(NETWORK,udp)),DIRECT')
    expect(toLogical(r, 'OR')).toBe(r.value)
  })
  it('validates NOT arity and incomplete conditions', () => {
    const nodes = parseChildren('((DOMAIN,a.test),(NETWORK,udp))')!
    expect(validConditions('NOT', nodes)).toBe(false)
    expect(validConditions('AND', [blankCondition()])).toBe(false)
    expect(validConditions('OR', [])).toBe(false)
    expect(validConditions('NOT', [nodes[0]!])).toBe(true)
    expect(validConditions('AND', [{ type: 'NETWORK', value: 'invalid', children: [] }])).toBe(
      false,
    )
  })
  it('does not offer MATCH or SUB-RULE inside conditions', () => {
    const types = conditionTypes({ 'sub-rules': { X: ['MATCH,DIRECT'] } }, 'DOMAIN')
    expect(types).not.toContain('MATCH')
    expect(types).not.toContain('SUB-RULE')
    expect(types).not.toContain('PROCESS-NAME')
    expect(types).toContain('NOT')
  })
  it('keeps regex commas intact and leaf options separate', () => {
    const regex = { type: 'DOMAIN-REGEX', value: '^a{1,2}\\.test$', children: [] }
    expect(leafParts(regex)).toEqual({ value: regex.value, options: [] })
    const geo = { type: 'GEOIP', value: 'private,no-resolve', children: [] }
    expect(leafValue(geo, 'US', ['src']).value).toBe('US,src')
    expect(switchCondition(geo, 'DOMAIN').value).toBe('private')
  })
  it('restores a single leaf when explicitly changing logical rule type', () => {
    const r = parseRule('AND,((IP-CIDR,192.0.2.0/24,no-resolve)),DIRECT')
    expect(fromLogical(r, 'IP-CIDR')).toEqual({ value: '192.0.2.0/24', options: ['no-resolve'] })
  })
})
