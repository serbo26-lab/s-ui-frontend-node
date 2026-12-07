import { describe, it, expect } from 'vitest'
import { validLeaf, regexLexicallyValid, serverFilterCompatible } from './ruleValidation'
import { parseChildren, type Mapping } from './model'
import { allowedNestedTypes, impossibleConditions } from './logical'
import { groupIssues, availableGroupFields, groupMemberChoices } from './groupModel'
import { dnsIssues, dnsDefault, dnsParameterActive } from './dnsModel'
import { checkConfig, newConfigErrors } from './checks'

describe('S-UI compatibility', () => {
  const group = (extra: Mapping = {}, noDefault = true, c: Mapping = {}) =>
    groupIssues(
      c,
      -1,
      { name: 'G', type: 'select', proxies: ['DIRECT'], ...extra },
      noDefault,
      false,
    )
  const dns = (extra: Mapping) => dnsIssues({ ...dnsDefault, ...extra }, {})
  it('recognizes definite regex syntax errors without rejecting regexp2 lookaround', () => {
    for (const s of ['*a', '(?z)a', 'a|*b', '[', '(a'])
      expect(validLeaf('DOMAIN-REGEX', s, [])).toBe(false)
    for (const s of ['(?i)^a{1,2}\\.test$', '(?<=foo)bar', '[(?z]', '\\(\\?z', 'a(?:b|c)*'])
      expect(regexLexicallyValid(s)).toBe(true)
    expect(serverFilterCompatible('(?i)nl|de')).toBe(true)
    expect(serverFilterCompatible('(?<=nl)foo')).toBe(false)
    expect(serverFilterCompatible('a' + String.fromCharCode(96) + 'b')).toBe(false)
  })
  it('finds disjoint port sets and prevents new unsupported nested choices', () => {
    expect(impossibleConditions('AND', parseChildren('((DST-PORT,80),(DST-PORT,443))')!)).toBe(true)
    expect(impossibleConditions('AND', parseChildren('((DST-PORT,80/443),(DST-PORT,443))')!)).toBe(
      false,
    )
    const legacy = parseChildren('((PROCESS-NAME,example),(NETWORK,tcp))')!
    expect(allowedNestedTypes(legacy, {})).toBe(false)
    expect(allowedNestedTypes(legacy, {}, legacy)).toBe(true)
  })
  it('honors S-UI Proxy generation, filter-only groups, and the all switch', () => {
    expect(
      group({ name: 'Proxy', type: 'fallback' }, false).some(
        (i) => i.term === 'suiProxyType' && i.level === 'error',
      ),
    ).toBe(true)
    expect(group({ name: 'Proxy', proxies: [] }, false).some((i) => i.level === 'error')).toBe(
      false,
    )
    expect(group({ name: 'Proxy', type: 'fallback' }, true).some((i) => i.level === 'error')).toBe(
      false,
    )
    expect(group({ filter: '(?i)nl', proxies: [] }).some((i) => i.term === 'suiFilterOnly')).toBe(
      true,
    )
    expect(group({ filter: '(?i)nl', proxies: [] }).some((i) => i.level === 'error')).toBe(false)
    expect(group({ filter: '(?<=nl)foo', proxies: [] }).some((i) => i.level === 'error')).toBe(true)
    expect(group({ proxies: ['all'] }).some((i) => i.term === 'suiAllDisabled')).toBe(true)
    expect(group({ filter: '*a' }).some((i) => i.level === 'error')).toBe(true)
    expect(group({ 'exclude-filter': '*a' }).some((i) => i.level === 'error')).toBe(true)
    expect(group({ filter: { x: true } }).some((i) => i.level === 'error')).toBe(true)
    expect(group({ 'expected-status': 65535 }).some((i) => i.level === 'error')).toBe(true)
    expect(group({ 'empty-fallback': 'Auto' }, false).some((i) => i.level === 'error')).toBe(true)
    expect(
      group({ proxies: ['client-node'] }).some(
        (i) => i.term === 'dynamicReference' && i.level === 'warning',
      ),
    ).toBe(true)
    expect(
      availableGroupFields({ name: 'G', type: 'select', 'include-all': true }, {}),
    ).not.toContain('include-all-proxies')
    expect(availableGroupFields({ name: 'G', type: 'select' }, {})).not.toContain(
      'include-all-providers',
    )
    const c = { 'proxy-groups': [{ name: 'A', type: 'select', proxies: ['Proxy'] }] }
    expect(
      groupMemberChoices(c, -1, { name: 'Proxy', type: 'select', proxies: [] }, false, false),
    ).not.toContain('A')
  })
  it('checks supported DNS schemes, fake-IP ranges, providers, and dependencies', () => {
    for (const extra of [
      { nameserver: ['bogus://1.1.1.1'] },
      { 'default-nameserver': ['bogus://1.1.1.1'] },
      { 'fake-ip-range': '198.18.0.1/32' },
      { 'fake-ip-range6': 'fd00::/126' },
      { listen: 'not-an-address' },
      { 'nameserver-policy': { 'rule-set:missing': '1.1.1.1' } },
      { 'fake-ip-filter-mode': 'rule', 'fake-ip-filter': ['DOMAIN-REGEX,*a,real-ip'] },
      {
        'fake-ip-filter-mode': 'rule',
        'fake-ip-filter': ['DOMAIN-SUFFIX,example.org,junk,real-ip'],
      },
    ] as Mapping[])
      expect(dns(extra).some((i) => i.level === 'error')).toBe(true)
    expect(
      dns({
        nameserver: ['system', 'dhcp://system', 'rcode://name_error', 'https://1.1.1.1/dns-query'],
      }),
    ).toEqual([])
    expect(dns({ 'default-nameserver': ['system://'] })).toEqual([])
    expect(dnsParameterActive('fake-ip-ttl', { 'enhanced-mode': 'redir-host' })).toBe(false)
    expect(dnsParameterActive('fallback-filter', {})).toBe(false)
    const c = {
      'rule-providers': { domains: { behavior: 'domain' }, addresses: { behavior: 'ipcidr' } },
    }
    expect(
      dnsIssues(
        {
          ...dnsDefault,
          'nameserver-policy': { 'rule-set:domains': '1.1.1.1', '+.example.test': '8.8.8.8' },
        },
        c,
      ).some((i) => i.term === 'suiDnsOrder'),
    ).toBe(true)
    expect(
      dnsIssues(
        { ...dnsDefault, 'nameserver-policy': { 'rule-set:addresses': '1.1.1.1' } },
        c,
      ).some((i) => i.level === 'error'),
    ).toBe(true)
  })
  it('blocks new errors and references to removed groups, preserves unrelated legacy errors', () => {
    const before: Mapping = {
      'proxy-groups': [
        { name: 'A', type: 'select', proxies: ['DIRECT'] },
        { name: 'B', type: 'select', proxies: ['A'] },
      ],
      rules: ['MATCH,A'],
    }
    const after: Mapping = {
      ...before,
      'proxy-groups': [{ name: 'B', type: 'select', proxies: ['A'] }],
    }
    expect(
      newConfigErrors(before, after, true, false).filter((i) => i.term === 'removedReference'),
    ).toHaveLength(2)
    const legacy: Mapping = { rules: ['DOMAIN-REGEX,*a,DIRECT', 'MATCH,DIRECT'] }
    expect(
      newConfigErrors(legacy, { rules: ['MATCH,DIRECT', 'DOMAIN-REGEX,*a,DIRECT'] }, true, false),
    ).toEqual([])
    expect(
      newConfigErrors({ rules: ['MATCH,DIRECT'] }, legacy, true, false).some(
        (i) => i.level === 'error',
      ),
    ).toBe(true)
    expect(newConfigErrors({}, { rules: ['MATCH,dynamic-node'] }, true, false)).toEqual([])
    expect(
      checkConfig({ mode: 'global', rules: ['MATCH,DIRECT'] }, true, false).some(
        (i) => i.term === 'inactiveRules',
      ),
    ).toBe(true)
  })
})
