import { describe, expect, it } from 'vitest'
import { ruleFacts } from './ruleFacts'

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
    expect(keys('predefined', 'dns', { rcode: 'NXDOMAIN', answer: ['stale'] })).toEqual(['rcode'])
    expect(keys('predefined', 'dns', { rcode: 'NOERROR', answer: ['example.test'] })).toEqual(['rcode', 'answer'])
  })
  it('shows reject defaults without altering the input', () => {
    const input = Object.freeze({ action: 'reject', server: 'stale' })
    expect(ruleFacts(input, 'dns').map(f => f.value)).toEqual(['default', false])
    expect(input.server).toBe('stale')
  })
  it('handles implicit route and unrecognized actions', () => {
    expect(ruleFacts({ server: 'dns' }, 'dns').map(f => f.value)).toEqual(['dns'])
    expect(ruleFacts({ action: 'unknown', server: 'stale' }, 'dns')).toEqual([])
  })
})
