import { it, expect } from 'vitest'
import { languages } from '@/locales'
import { emptyProfile, problem, readProfile, serialize, stored } from './profile'
import { geoTags, missingCategories } from './geo'
import messages from './messages.json'

it('starts unpublished without seeded routes or remote databases', () => {
  expect(stored('')).toBeUndefined()
  const draft = emptyProfile()
  expect(draft.DirectIp).toEqual([])
  expect(draft.DirectSites).toEqual([])
  expect(draft.Geoipurl + draft.Geositeurl).toBe('')
  expect(problem(draft)).toBe('Name')
  draft.Name = 'Sample'
  expect(problem(draft)).toBe('')
  expect(stored(serialize(draft, false))).toEqual({ enabled: false, profile: draft })
})

it('round trips a profile through both import links and the saved setting', () => {
  const input = {
    Name: 'Тест 📶', GlobalProxy: true, DirectSites: ['geosite:sample','domain:example.test'],
    ProxyIp: ['2001:db8::/32'], BlockIp: ['geoip:sample'], FakeDNS: false, LastUpdated: 123,
    RemoteDNSType: 'DoH', RemoteDNSDomain: 'https://dns.example.test/query', RemoteDNSIP: '192.0.2.1',
    DomesticDNSType: 'DoU', DomesticDNSIP: '192.0.2.2', DnsHosts: { 'dns.example.test': '192.0.2.1' },
  }
  const json = JSON.stringify(input)
  const raw = btoa(String.fromCharCode(...new TextEncoder().encode(json)))
  const encoded = raw.replaceAll('/','_').replaceAll('+','-').replaceAll('=', '')
  for (const value of [json, 'happ://routing/onadd/' + raw, 'happ://routing/add/' + encoded]) {
    const profile = readProfile(value)
    expect(problem(profile)).toBe('')
    expect(profile.GlobalProxy).toBe('true')
    expect(profile.LastUpdated).toBe('123')
    expect(stored(serialize(profile, true))?.profile).toEqual(profile)
  }
})

it('rejects unsupported fields, malformed profiles and rules in the wrong lists', () => {
  for (const source of ['happ://routing/off', '[]', '{"Name":"a","secret":1}', '{"DirectIp":[1]}', '{"DnsHosts":null}']) {
    expect(() => readProfile(source)).toThrow()
  }
  for (const patch of [
    { DirectSites: ['geoip:sample'] }, { BlockIp: ['geosite:sample'] }, { ProxyIp: ['192.0.2.1/34'] },
    { RemoteDNSType: 'DoH', RemoteDNSIP: '192.0.2.1' }, { Geoipurl: 'file:///local' },
    { DnsHosts: { 'example.test': 'abc' } }, { RouteOrder: 'direct-direct-block' },
  ]) expect(problem({ ...emptyProfile(), Name: 'Test', ...patch })).toBeTruthy()
})

it('reads tag names locally, skips the data and rejects truncated input', () => {
  const bytes = Uint8Array.of(10,8,10,2,65,66,18,2,65,67,10,4,10,2,67,68)
  expect(geoTags(bytes, 'geoip')).toEqual(['geoip:ab','geoip:cd'])
  expect(geoTags(bytes, 'geosite')).toEqual(['geosite:ab','geosite:cd'])
  expect(() => geoTags(bytes.slice(0,-1), 'geoip')).toThrow()
  expect(() => geoTags(Uint8Array.of(10,255), 'geosite')).toThrow()
})

it('compares only selected files and never drops unmatched rules', () => {
  const p = emptyProfile()
  p.DirectSites = ['geosite:Example', 'domain:example.test']
  p.ProxySites = ['geosite:other']
  p.BlockIp = ['geoip:local']
  expect(missingCategories(p, { geosite: [], geoip: [] })).toEqual([])
  expect(missingCategories(p, { geosite: ['geosite:example'], geoip: [] })).toEqual(['geosite:other'])
  expect(missingCategories(p, { geosite: [], geoip: ['geoip:example'] })).toEqual(['geoip:local'])
  expect(p.ProxySites).toEqual(['geosite:other'])
})

it.each(languages)('localizes Happ controls in $value', ({ value }) => {
  expect(Object.keys(messages[value])).toEqual(Object.keys(messages.en))
  expect(Object.values(messages[value]).every(Boolean)).toBe(true)
})
