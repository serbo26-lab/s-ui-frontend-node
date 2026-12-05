import { describe, expect, it } from 'vitest'
import { ruleFacts, ruleConditionKeys, ruleConditionCount } from './ruleFacts'
import { actionKeys } from '@/types/rules'
import { actionDnsRuleKeys } from '@/types/dns'

describe('Nodes rule summaries', () => {
  const keys = (action: string, kind: 'route' | 'dns', extra = {}) => ruleFacts({ action, outbound: 'old', server: 'old', ...extra }, kind).map(f => f.key)
  it('only shows fields for the active action', () => {
    expect(keys('route', 'route')).toEqual(['outbound'])
    expect(keys('route', 'dns')).toEqual(['server'])
    for (const kind of ['route', 'dns'] as const) {
      expect(keys('reject', kind)).toEqual(['method', 'no_drop'])
      expect(keys('route-options', kind)).toEqual([])
    }
    expect(keys('route-options', 'route', { override_port: 443 })).toEqual(['override_port'])
    expect(keys('route-options', 'dns', { disable_cache: true })).toEqual(['disable_cache'])
    expect(keys('hijack-dns', 'route')).toEqual([])
    expect(keys('bypass', 'route')).toEqual([])
    expect(keys('sniff', 'route', { sniffer: ['tls'], timeout: '1s' })).toEqual(['sniffer', 'timeout'])
    expect(keys('resolve', 'route', { strategy: 'ipv4_only' })).toEqual(['server', 'strategy'])
    expect(keys('predefined', 'dns', { rcode: 'NXDOMAIN', ns: ['example.test. 60 IN SOA ns.example.test. hostmaster.example.test. 1 60 60 60 60'] })).toEqual(['rcode', 'ns'])
    expect(keys('predefined', 'dns', { rcode: 'NOERROR', answer: ['example.test'] })).toEqual(['rcode', 'answer'])
  })
  it('shows reject defaults without altering the input', () => {
    const input = Object.freeze({ action: 'reject', server: 'stale' })
    expect(ruleFacts(input, 'dns').map(f => f.value)).toEqual(['default', false])
    expect(input.server).toBe('stale')
  })
  it.each([undefined, null, 0, 'NOERROR'])('preserves predefined answers for successful code %s', rcode => {
    const answer = Object.freeze(['example.test. 60 IN A 192.0.2.1'])
    const input = Object.freeze({ action: 'predefined', rcode, answer })
    expect(ruleFacts(input, 'dns').map(f => [f.key, f.value])).toEqual([
      ['rcode', rcode ?? 'NOERROR'], ['answer', answer],
    ])
    expect(input.rcode).toBe(rcode)
    expect(ruleConditionKeys(input, 'dns')).toEqual([])
  })
  it('handles implicit route and unrecognized actions', () => {
    expect(ruleFacts({ server: 'dns' }, 'dns').map(f => f.value)).toEqual(['dns'])
    expect(ruleFacts({ action: 'unknown', server: 'stale' }, 'dns')).toEqual([])
  })
  it('does not treat inactive or unsupported action parameters as conditions', () => {
    const input = Object.freeze({ action: 'route-options', domain: ['example.test'], network_strategy: 'fallback', fallback_delay: '300ms', outbound: 'old', invert: false })
    expect(ruleConditionKeys(input, 'route')).toEqual(['domain'])
    expect(ruleConditionCount(input, 'route')).toBe(1)
    expect(ruleFacts(input, 'route').map(f => f.key)).toEqual(['network_strategy', 'fallback_delay'])
    expect(ruleConditionCount({ type: 'logical', mode: 'and', rules: [{ domain: ['example.test'] }] }, 'route')).toBe(1)
  })
  it('keeps the presentation exclusions consistent with both existing action models', () => {
    for (const [kind, keys] of [['route', actionKeys], ['dns', actionDnsRuleKeys]] as const) {
      expect(ruleConditionKeys(Object.fromEntries(keys.map(key => [key, 'value'])), kind)).toEqual([])
    }
  })
  it('ignores inherited property names as unknown actions', () => {
    for (const action of ['constructor', 'toString', '__proto__']) {
      expect(ruleFacts({ action }, 'route')).toEqual([])
      expect(ruleFacts({ action }, 'dns')).toEqual([])
    }
  })

})
