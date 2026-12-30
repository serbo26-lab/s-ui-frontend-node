import { describe, it, expect } from 'vitest'
import { compileOrder, coversRule, orderAdvice, OrderIndex } from './ruleOrder'
import { insertRule } from './operations'
import { checkConfig } from './checks'
import { readConfig, moveValue, type Mapping } from './model'
const c: Mapping = {}
const cover = (a: string, b: string) => coversRule(compileOrder(a, c), compileOrder(b, c))
describe('rule order and position', () => {
  it('detects covering domain conditions, not intentional narrower exceptions', () => {
    expect(cover('DOMAIN-SUFFIX,google.com,DIRECT', 'DOMAIN,gemini.google.com,Proxy')).toBe(true)
    expect(cover('DOMAIN,gemini.google.com,Proxy', 'DOMAIN-SUFFIX,google.com,DIRECT')).toBe(false)
    expect(cover('DOMAIN-SUFFIX,google.com,DIRECT', 'DOMAIN,notgoogle.com,Proxy')).toBe(false)
  })
  it('covers IPv4 and IPv6 prefixes with matching source and resolution semantics', () => {
    expect(cover('IP-CIDR,192.168.0.0/16,DIRECT', 'IP-CIDR,192.168.1.0/24,Proxy')).toBe(true)
    expect(cover('IP-CIDR6,2001:db8::/32,DIRECT', 'IP-CIDR6,2001:db8:abcd::/48,Proxy')).toBe(true)
    expect(cover('IP-CIDR,192.168.0.0/16,DIRECT,no-resolve', 'IP-CIDR,192.168.1.0/24,Proxy')).toBe(
      false,
    )
    expect(cover('IP-CIDR,192.168.0.0/16,DIRECT,src', 'SRC-IP-CIDR,192.168.1.0/24,Proxy')).toBe(
      true,
    )
    expect(cover('SRC-IP-CIDR,192.168.0.0/16,DIRECT', 'IP-CIDR,192.168.1.0/24,Proxy')).toBe(false)
  })
  it('covers individual ports and lists only in the same dimension', () => {
    expect(cover('DST-PORT,80/440-450,DIRECT', 'DST-PORT,443,Proxy')).toBe(true)
    expect(cover('DST-PORT,80/440-450,DIRECT', 'DST-PORT,80/443,Proxy')).toBe(true)
    expect(cover('DST-PORT,80/440-450,DIRECT', 'DST-PORT,80-443,Proxy')).toBe(false)
    expect(cover('SRC-PORT,1-65535,DIRECT', 'DST-PORT,443,Proxy')).toBe(false)
  })
  it('understands sufficient implications in nested logic', () => {
    expect(
      cover('NETWORK,udp,DIRECT', 'AND,((DOMAIN-SUFFIX,telegram.org),(NETWORK,udp)),Proxy'),
    ).toBe(true)
    expect(
      cover('NETWORK,tcp,DIRECT', 'AND,((DOMAIN-SUFFIX,telegram.org),(NETWORK,udp)),Proxy'),
    ).toBe(false)
    expect(cover('OR,((NETWORK,tcp),(NETWORK,udp)),DIRECT', 'NETWORK,udp,Proxy')).toBe(true)
    expect(
      cover(
        'AND,((DOMAIN-SUFFIX,a.test),(NETWORK,udp)),DIRECT',
        'AND,((DOMAIN,b.a.test),(NETWORK,udp)),Proxy',
      ),
    ).toBe(true)
    expect(
      cover(
        'AND,((DOMAIN-SUFFIX,a.test),(NETWORK,udp)),DIRECT',
        'AND,((DOMAIN,b.a.test),(NETWORK,tcp)),Proxy',
      ),
    ).toBe(false)
    expect(cover('NOT,((DOMAIN-SUFFIX,a.test)),DIRECT', 'NOT,((DOMAIN,b.a.test)),Proxy')).toBe(
      false,
    )
  })
  it('does not claim PASS, PASS-RULE or SUB-RULE necessarily terminate routing', () => {
    for (const target of ['PASS', 'PASS-RULE'])
      expect(cover('MATCH,' + target, 'DOMAIN,a.test,Proxy')).toBe(false)
    expect(cover('SUB-RULE,(NETWORK,tcp),nested', 'NETWORK,tcp,Proxy')).toBe(false)
    expect(cover('MATCH,DIRECT', 'SUB-RULE,(NETWORK,tcp),nested')).toBe(true)
  })
  it('recommends exact final 1-based position, ignoring edited rule itself', () => {
    const rules = [
      'DOMAIN,x.test,DIRECT',
      'DOMAIN-SUFFIX,google.com,DIRECT',
      'DOMAIN,gemini.google.com,Proxy',
      'MATCH,DIRECT',
    ]
    expect(orderAdvice(rules, 2, 3, rules[2]!, c)?.cover).toBe(2)
    expect(orderAdvice(rules, 2, 2, rules[2]!, c)?.cover).toBe(-1)
    expect(orderAdvice(rules, -1, 4, 'DOMAIN,ai.google.com,Proxy', c)?.cover).toBe(2)
    expect(orderAdvice(rules, 2, 0, rules[2]!, c)).toBeUndefined()
    expect(orderAdvice(rules, 2, 5, rules[2]!, c)).toBeUndefined()
    expect(orderAdvice(rules, -1, 1, 'DOMAIN-SUFFIX,google.com,REJECT', c)?.shadow).toBe(3)
  })
  it('inserts and moves at exact requested positions without changing other data', () => {
    const src =
      '# keep\nrules: ["DOMAIN,a.test,DIRECT", "DOMAIN,b.test,Proxy", "MATCH,DIRECT"]\nunknown: {x: 2}\n'
    const result = insertRule(src, ['rules'], 'NETWORK,udp,Proxy', 2)
    expect(result.index).toBe(1)
    expect(readConfig(result.source).rules).toEqual([
      'DOMAIN,a.test,DIRECT',
      'NETWORK,udp,Proxy',
      'DOMAIN,b.test,Proxy',
      'MATCH,DIRECT',
    ])
    expect(readConfig(moveValue(result.source, ['rules'], 1, 0)).rules).toEqual([
      'NETWORK,udp,Proxy',
      'DOMAIN,a.test,DIRECT',
      'DOMAIN,b.test,Proxy',
      'MATCH,DIRECT',
    ])
    expect(readConfig(result.source).unknown).toEqual({ x: 2 })
    expect(() => insertRule(src, ['rules'], 'NETWORK,udp,Proxy', 5)).toThrow()
    expect(() => insertRule(src, ['rules'], 'NETWORK,udp,Proxy', 1.5)).toThrow()
  })
  it('uses the same coverage logic in full diagnostics', () => {
    const config = {
      rules: [
        'NETWORK,udp,DIRECT',
        'AND,((DOMAIN-SUFFIX,telegram.org),(NETWORK,udp)),Proxy',
        'IP-CIDR,10.0.0.0/8,DIRECT',
        'IP-CIDR,10.1.0.0/16,Proxy',
        'DST-PORT,80-100,DIRECT',
        'DST-PORT,90,Proxy',
        'MATCH,DIRECT',
      ],
    }
    const findings = checkConfig(config, true, false).filter((f) => f.term === 'covered')
    expect(findings.map((f) => [f.path.at(-1), f.detail])).toEqual([
      [1, '1'],
      [3, '3'],
      [5, '5'],
    ])
    expect(
      checkConfig({ rules: ['MATCH,PASS-RULE', 'DOMAIN,a.test,DIRECT'] }, true, false).some(
        (f) => f.term === 'covered',
      ),
    ).toBe(false)
  })
  it('indexes large domain lists without pairwise scans', () => {
    const index = new OrderIndex()
    index.add(compileOrder('DOMAIN-SUFFIX,example.org,DIRECT', c))
    for (let i = 0; i < 10000; i++) {
      const rule = compileOrder('DOMAIN,host' + i + '.test,DIRECT', c)
      expect(index.find(rule)).toBe(-1)
      index.add(rule)
    }
    expect(index.find(compileOrder('DOMAIN,sub.example.org,Proxy', c))).toBe(0)
  })
})

it('ignores empty port entries in overlap checks', () => {
  expect(cover('DST-PORT,/80//440-450/,DIRECT', 'DST-PORT,443,Proxy')).toBe(true)
  expect(cover('DST-PORT,/80//440-450/,DIRECT', 'DST-PORT,0,Proxy')).toBe(false)
})
