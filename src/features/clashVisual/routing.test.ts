import { describe, expect, it } from 'vitest'
import { checkConfig, newConfigErrors } from './checks'
import { conditionTypes } from './logical'
import { formatRule, parseRule, ruleTypes } from './model'
import { typeChoices } from './ruleChoices'
import { validLeaf } from './ruleValidation'

const rules = [
  'DOMAIN,example.test,DIRECT',
  'DOMAIN-SUFFIX,example.test,DIRECT',
  'DOMAIN-KEYWORD,example,DIRECT',
  'DOMAIN-REGEX,^a{1,2}\\.test$,DIRECT',
  'DOMAIN-WILDCARD,*.test,DIRECT',
  'GEOSITE,private,DIRECT',
  'GEOIP,private,DIRECT',
  'SRC-GEOIP,private,DIRECT',
  'IP-ASN,64500,DIRECT',
  'SRC-IP-ASN,64500,DIRECT',
  'IP-CIDR,192.0.2.0/24,DIRECT',
  'IP-CIDR6,2001:db8::/32,DIRECT',
  'SRC-IP-CIDR,192.0.2.0/24,DIRECT',
  'IP-SUFFIX,0.0.0.1/8,DIRECT',
  'SRC-IP-SUFFIX,0.0.0.1/8,DIRECT',
  'SRC-PORT,1024-5000,DIRECT',
  'DST-PORT,443/80,DIRECT',
  'IN-PORT,7890,DIRECT',
  'DSCP,0/8-12/46,DIRECT',
  'PROCESS-NAME,example.exe,DIRECT',
  'PROCESS-PATH,C:\\app\\example.exe,DIRECT',
  'PROCESS-NAME-REGEX,^a{1,2}\\.exe$,DIRECT',
  'PROCESS-PATH-REGEX,.*\\.exe$,DIRECT',
  'PROCESS-NAME-WILDCARD,app*,DIRECT',
  'PROCESS-PATH-WILDCARD,*example*,DIRECT',
  'NETWORK,tcp,DIRECT',
  'UID,1001-1004,DIRECT',
  'IN-TYPE,TUN/SOCKS,DIRECT',
  'IN-USER,alice/bob,DIRECT',
  'IN-NAME,local,DIRECT',
  'REMATCH-NAME,test,DIRECT',
  'SUB-RULE,(NETWORK,TCP),Sub',
  'AND,((NETWORK,TCP),(DST-PORT,443)),DIRECT',
  'OR,((NETWORK,UDP),(DST-PORT,443)),DIRECT',
  'NOT,((NETWORK,UDP)),DIRECT',
  'RULE-SET,Local,DIRECT',
  'MATCH,DIRECT',
]
const config = {
  'rule-providers': { Local: { type: 'inline', behavior: 'domain', payload: ['+.example.test'] } },
  'sub-rules': { Sub: ['MATCH,DIRECT'] },
}

describe('Mihomo routing', () => {
  it('offers every round-trippable rule at the correct level', () => {
    expect(rules.map((line) => parseRule(line).type).sort()).toEqual([...ruleTypes].sort())
    expect(typeChoices(config, '')).toEqual(ruleTypes)
    expect(conditionTypes(config, '')).toEqual(
      ruleTypes.filter((t) => t !== 'MATCH' && t !== 'SUB-RULE'),
    )
    for (const line of rules) {
      const rule = parseRule(line)
      expect(rule.structured, line).toBe(true)
      expect(formatRule(rule)).toBe(line)
      const issues = checkConfig({ ...config, rules: [line] }, true, false)
      expect(
        issues.filter((x) => x.level === 'error'),
        line,
      ).toEqual([])
    }
  })
  it('validates ranges and inbound types', () => {
    for (const [type, value] of [
      ['DSCP', '64'],
      ['DSCP', '0-66'],
      ['UID', '4294967296'],
      ['UID', '1-2-3'],
      ['IN-TYPE', 'FOO/TUN'],
      ['IN-NAME', 'lan/'],
      ['IN-PORT', Array(29).fill('1').join('/')],
      ['IN-USER', '/user'],
      ['SRC-IP-ASN', '4294967296'],
      ['IP-ASN', 'AS64500'],
    ] as const)
      expect(validLeaf(type, value, []), value).toBe(false)
    expect(validLeaf('IN-TYPE', 'tun/http/socks5', [])).toBe(true)
    expect(validLeaf('DSCP', '0/46/63', [])).toBe(true)
    expect(validLeaf('UID', '1000-1100/4000', [])).toBe(true)
  })
  it('identifies client dependencies and unavailable targets without rewriting rules', () => {
    const lines = [
      'UID,1000,REJECT',
      'PROCESS-NAME,example.exe,DIRECT',
      'NETWORK,TCP,PASS-RULE',
      'DOMAIN,test,src',
      'MATCH,PASS-RULE',
    ]
    const template = { 'find-process-mode': 'off', rules: [...lines] }
    const issues = checkConfig(template, false, false)
    const expected = ['uidPlatform', 'localProcess', 'passFiltered', 'dynamicReference', 'passMatch']
    for (const [i, term] of expected.entries())
      expect(issues).toContainEqual(
        expect.objectContaining({ level: 'warning', term, path: ['rules', i] }),
      )
    expect(template.rules).toEqual(lines)
  })
  it('keeps option names as targets when they refer to groups', () => {
    const groups = ['src', 'no-resolve'].map((name) => ({
      name,
      type: 'select',
      proxies: ['REJECT'],
    }))
    for (const [line, target, options] of [
      ['AND,((NETWORK,TCP),(IN-TYPE,HTTP)),no-resolve', 'no-resolve', []],
      ['DOMAIN-REGEX,^test[0-9]{1,2}$,src', 'src', []],
      ['IP-CIDR,192.0.2.0/24,src,no-resolve', 'src', ['no-resolve']],
    ] as const) {
      const rule = parseRule(line)
      expect(rule.target).toBe(target)
      expect(rule.options).toEqual(options)
      expect(formatRule(rule)).toBe(line)
      const template = { 'proxy-groups': groups, rules: [line, 'MATCH,DIRECT'] }
      expect(checkConfig(template, true, false).filter((i) => i.path[0] === 'rules')).toEqual([])
    }
  })
  it.each([
    'AND,((NETWORK,TCP),(TYPO,foo)),REJECT',
    'SUB-RULE,(TYPO,x),LAN',
    'NOT,((OR,((TYPO,x),(DOMAIN,example.test)))),REJECT',
  ])('reports an unknown condition in %s without rewriting it', (line) => {
    const config = { rules: [line, 'MATCH,DIRECT'], 'sub-rules': { LAN: ['MATCH,DIRECT'] } }
    expect(newConfigErrors({}, config, false, false)).toContainEqual(
      expect.objectContaining({ term: 'invalidCondition', path: ['rules', 0], detail: ': TYPO' }),
    )
    expect(newConfigErrors(config, { ...config, mode: 'rule' }, false, false)).toEqual([])
    expect(config.rules[0]).toBe(line)
  })
  it('distinguishes generated default selections from explicit members', () => {
    const group = { name: 'Test', type: 'select', proxies: ['Direct', 'DIRECT'] }
    const issues = (selected: string) =>
      checkConfig(
        {
          'proxy-groups': [{ ...group, 'default-selected': selected }],
        },
        true,
        false,
      ).filter((i) => i.detail.includes('default-selected'))
    expect(issues('Direct')).toContainEqual(
      expect.objectContaining({ level: 'warning', term: 'dynamicReference' }),
    )
    expect(issues('DIRECT')).toEqual([])
  })
})

it.each(['DST-PORT', 'SRC-PORT', 'IN-PORT'])('accepts empty separators in %s without rewriting', (type) => {
  for (const value of ['/80', '80/', '80//443', '/80-90/443/']) {
    const raw = type + ',' + value + ',DIRECT'
    const rules = [raw, 'MATCH,REJECT']
    expect(formatRule(parseRule(raw))).toBe(raw)
    expect(checkConfig({ rules }, true, false)).toEqual([
      expect.objectContaining({ level: 'warning', term: 'emptyPortPart' }),
    ])
  }
  for (const bad of ['/', '//', '65536/', '/-1', '/1-a', '/'.repeat(28) + '80'])
    expect(validLeaf(type, bad, []), bad).toBe(false)
  expect(validLeaf(type, '/'.repeat(27) + '80', [])).toBe(true)
})

it('does not count empty port segments as zero or relax other range types', () => {
  const rules = ['AND,((DST-PORT,/80),(DST-PORT,0)),DIRECT', 'MATCH,REJECT']
  expect(checkConfig({ rules }, true, false)).toContainEqual(
    expect.objectContaining({ level: 'error', term: 'contradiction' }),
  )
  for (const type of ['DSCP', 'UID']) expect(validLeaf(type, '/1', [])).toBe(false)
})
