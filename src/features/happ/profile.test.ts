import { it, expect } from 'vitest'
import { languages } from '@/locales'
import { emptyProfile, missingCategories, problem, readProfile, serialize, stored } from './profile'
import { geoSource, geoSources, geoTags } from './geo'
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
    Name: 'Тест 📶', GlobalProxy: true, DirectSites: ['geosite:sample','domain:example.test','full:cdn.example.test'],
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
    expect(profile.DirectSites).toEqual(input.DirectSites)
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
    { DirectSites: ['full:'] }, { ProxySites: ['full:example.test/path'] }, { DirectIp: ['full:example.test'] },
    { DirectSites: ['geoip:sample'] }, { BlockIp: ['geosite:sample'] }, { ProxyIp: ['192.0.2.1/34'] },
    { RemoteDNSType: 'DoH', RemoteDNSIP: '192.0.2.1' }, { Geoipurl: 'file:///local' },
    { DnsHosts: { 'example.test': 'abc' } }, { RouteOrder: 'direct-direct-block' },
  ]) expect(problem({ ...emptyProfile(), Name: 'Test', ...patch })).toBeTruthy()
})

it('selects each database independently without changing rules or custom URLs', () => {
  const profile = emptyProfile()
  profile.Name = 'Sample'
  profile.DirectSites = ['geosite:sample']
  profile.Geositeurl = geoSources.RunetFreedom('geosite')
  profile.Geoipurl = geoSources.Loyalsoldier('geoip')
  expect(profile.Geositeurl).toMatch(/russia-blocked-geosite\/release\/geosite\.dat$/)
  expect(profile.Geoipurl).toMatch(/v2ray-rules-dat\/releases\/latest\/download\/geoip\.dat$/)
  expect(geoSource('geosite', profile.Geositeurl)).toBe('RunetFreedom')
  expect(geoSource('geoip', profile.Geoipurl)).toBe('Loyalsoldier')
  expect(geoSource('geoip', '')).toBe('app')
  expect(geoSource('geoip', profile.Geositeurl)).toBe('custom')
  expect(geoSource('geosite', profile.Geositeurl + '?v=1')).toBe('custom')
  expect(stored(serialize(profile, true))?.profile).toEqual(profile)
  profile.Geoipurl = geoSources.RunetFreedom('geoip')
  profile.Geositeurl = geoSources.Loyalsoldier('geosite')
  expect(profile.Geoipurl).toMatch(/russia-blocked-geoip\/release\/geoip\.dat$/)
  expect(profile.Geositeurl).toMatch(/v2ray-rules-dat\/releases\/latest\/download\/geosite\.dat$/)
  expect(profile.DirectSites).toEqual(['geosite:sample'])
})

it('reads tag names locally, skips the data and rejects truncated input', async () => {
  const bytes = Uint8Array.of(10,8,10,2,65,66,18,2,65,67,10,4,10,2,67,68)
  const file = new Blob([bytes])
  await expect(geoTags(file, 'geoip')).resolves.toEqual(['geoip:ab','geoip:cd'])
  await expect(geoTags(file, 'geosite')).resolves.toEqual(['geosite:ab','geosite:cd'])
  await expect(geoTags(file.slice(0,-1), 'geoip')).rejects.toThrow()
  await expect(geoTags(new Blob([Uint8Array.of(10,255)]), 'geosite')).rejects.toThrow()
  await expect(geoTags(new Blob(), 'geosite')).rejects.toThrow()
})

it('skips a 96 MiB category without reading its payload', async () => {
  // Field 1 contains a tag and a large list. Another entry follows it.
  const first = Uint8Array.of(10,128,128,128,48,10,2,65,66)
  const last = Uint8Array.of(10,4,10,2,67,68)
  const second = 96 * 1024 * 1024 + 5
  const offsets: number[] = []
  const file = {
    size: second + last.length,
    slice(start: number, end: number) {
      offsets.push(start)
      expect(end - start).toBeLessThan(1024 * 1024)
      const part = new Uint8Array(Math.min(end, this.size) - start)
      part.set(start === 0 ? first : last)
      return new Blob([part])
    },
  }
  await expect(geoTags(file as Blob, 'geosite')).resolves.toEqual(['geosite:ab','geosite:cd'])
  expect(offsets).toEqual([0, second])
  file.size = 128 * 1024 * 1024 + 1
  await expect(geoTags(file as Blob, 'geosite')).rejects.toThrow('size')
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
