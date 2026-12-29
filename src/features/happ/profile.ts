import { validDownload } from '@/components/subImport'
import { ipPrefix } from '@/plugins/ipPrefix'

export const actions = ['direct', 'proxy', 'block'] as const
export const orders = [
  'block-proxy-direct', 'block-direct-proxy', 'proxy-block-direct',
  'proxy-direct-block', 'direct-block-proxy', 'direct-proxy-block',
]
export const strategies = ['IPIfNonMatch', 'IPOnDemand', 'AsIs']
export const resolvers = ['Remote', 'Domestic'] as const
export const lists = {
  direct: ['DirectSites', 'DirectIp'],
  proxy: ['ProxySites', 'ProxyIp'],
  block: ['BlockSites', 'BlockIp'],
} as const
const flags = ['GlobalProxy', 'FakeDNS', 'UseChunkFiles'] as const
const blank = {
  Name: '', GlobalProxy: 'true', RouteOrder: orders[0],
  RemoteDNSType: '', RemoteDNSDomain: '', RemoteDNSIP: '',
  DomesticDNSType: '', DomesticDNSDomain: '', DomesticDNSIP: '',
  Geoipurl: '', Geositeurl: '', LastUpdated: '', DnsHosts: {} as Record<string, string>,
  DirectSites: [] as string[], DirectIp: [] as string[], ProxySites: [] as string[],
  ProxyIp: [] as string[], BlockSites: [] as string[], BlockIp: [] as string[],
  DomainStrategy: strategies[0], FakeDNS: 'false', UseChunkFiles: 'true',
}
export type Profile = typeof blank
export function emptyProfile(): Profile {
  return structuredClone(blank)
}

function object(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function decode(source: string): unknown {
  let text = source.trim()
  if (!text.startsWith('{')) {
    text = text.replace(/^happ:\/\/routing\/(?:on)?add\//, '').replaceAll('-', '+').replaceAll('_', '/')
    text = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(text), ch => ch.codePointAt(0) ?? 0))
  }
  return JSON.parse(text)
}

export function readProfile(source: string): Profile {
  const input = decode(source)
  if (!object(input) || Object.keys(input).some(k => !Object.hasOwn(blank, k))) throw new Error('JSON')
  const p = { ...emptyProfile(), ...input }
  for (const key of flags) {
    if (typeof input[key] === 'boolean') p[key] = String(input[key])
  }
  if (typeof input.LastUpdated === 'number') p.LastUpdated = String(input.LastUpdated)
  validateShape(p)
  return p
}

function validateShape(p: Profile) {
  for (const [k, v] of Object.entries(p)) {
    if (Array.isArray(blank[k as keyof Profile])) {
      if (!Array.isArray(v) || !v.every(x => typeof x === 'string')) throw new Error(k)
    } else if (k === 'DnsHosts') {
      if (!object(v) || Object.values(v).some(x => typeof x !== 'string')) throw new Error(k)
    } else if (typeof v !== 'string') throw new Error(k)
  }
}

function ip(value: string) {
  return !!ipPrefix(value + (value.includes(':') ? '/128' : '/32'))
}

export function validEntry(value: string, sites: boolean) {
  if (!value || /\s/.test(value)) return false
  if (!sites) return /^geoip:[^/:]+$/.test(value) || ip(value) || !!ipPrefix(value)
  return /^(geosite|domain|full):[^/:]+$/.test(value) || validDownload(value) ||
    (!/[/:]/.test(value) && value.includes('.') && !ip(value))
}

function dnsIssue(p: Profile) {
  for (const family of resolvers) {
    const kind = p[`${family}DNSType`]
    const domain = p[`${family}DNSDomain`]
    const address = p[`${family}DNSIP`]
    if (!kind && !address && !domain) continue
    if (!['DoH','DoU'].includes(kind)) return `${family}DNSType`
    if (!ip(address)) return `${family}DNSIP`
    if (kind === 'DoH' ? (!domain || !validDownload(domain)) : !!domain) return `${family}DNSDomain`
  }
  for (const [host, value] of Object.entries(p.DnsHosts)) {
    if (!host || /[\s/:]/.test(host) || !ip(value)) return 'DnsHosts'
  }
  return ''
}

function ruleIssue(p: Profile) {
  for (const key of Object.values(lists).flat()) {
    const bad = p[key].find(v => !validEntry(v, key.endsWith('Sites')))
    if (bad !== undefined) return `${key} · ${bad.slice(0, 60)}`
  }
  return ''
}

export function problem(p: Profile): string {
  if (!p.Name.trim() || /\p{Cc}/u.test(p.Name)) return 'Name'
  if (!orders.includes(p.RouteOrder)) return 'RouteOrder'
  if (!strategies.includes(p.DomainStrategy)) return 'DomainStrategy'
  for (const flag of flags) if (!['true','false'].includes(p[flag])) return flag
  for (const field of ['Geositeurl','Geoipurl'] as const) if (p[field] && !validDownload(p[field])) return field
  if (p.LastUpdated && !/^\d{1,18}$/.test(p.LastUpdated)) return 'LastUpdated'
  return new TextEncoder().encode(serialize(p, false)).length > 65536 ? '64 KiB' : ruleIssue(p) || dnsIssue(p)
}

export function serialize(profile: Profile, enabled: boolean) {
  return JSON.stringify({ enabled, profile })
}

export function stored(value: string) {
  if (!value) return
  try {
    const data = JSON.parse(value)
    if (typeof data.enabled !== 'boolean') return
    const profile = readProfile(JSON.stringify(data.profile))
    if (!problem(profile)) return { enabled: data.enabled as boolean, profile }
  } catch {
    return
  }
}

export function missingCategories(profile: Profile, tags: Record<'geosite' | 'geoip', string[]>) {
  const absent = new Set<string>()
  const known = new Set([...tags.geosite, ...tags.geoip])
  for (const [sites, ips] of Object.values(lists)) {
    if (tags.geosite.length) check(profile[sites], 'geosite:')
    if (tags.geoip.length) check(profile[ips], 'geoip:')
  }
  return Array.from(absent)

  function check(values: string[], prefix: string) {
    for (const value of values) {
      if (value.startsWith(prefix) && !known.has(value.toLowerCase())) absent.add(value)
    }
  }
}
