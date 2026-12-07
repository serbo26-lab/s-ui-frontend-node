import { asList, asMap, strings, type Mapping } from './model'
import { scalarText } from './validationUtils'

// Mihomo 0455d0d: protocol identifiers and AdapterType.String() are different namespaces.
export const networkTypes: Record<string, string> = {
  http: 'Http', socks5: 'Socks5', vless: 'Vless', vmess: 'Vmess', trojan: 'Trojan',
  hysteria2: 'Hysteria2', hysteria: 'Hysteria', tuic: 'Tuic', anytls: 'AnyTLS',
  ss: 'Shadowsocks', ssr: 'ShadowsocksR', snell: 'Snell', wireguard: 'WireGuard',
  ssh: 'Ssh', mieru: 'Mieru', sudoku: 'Sudoku', masque: 'Masque', trusttunnel: 'TrustTunnel',
  shadowquic: 'ShadowQuic', openvpn: 'OpenVPN', tailscale: 'Tailscale', zerotier: 'ZeroTier',
  easytier: 'EasyTier', 'gost-relay': 'GostRelay',
}
export const serviceTypes = ['direct', 'dns', 'reject', 'rematch']
export const serviceAdapters = ['Direct', 'Reject', 'RejectDrop', 'Compatible', 'Pass', 'PassRule', 'Rematch', 'Dns']
export const groupAdapters = ['Relay', 'Selector', 'Fallback', 'URLTest', 'LoadBalance']
export const actions = ['DIRECT', 'REJECT', 'REJECT-DROP', 'COMPATIBLE', 'PASS', 'PASS-RULE']
export type MemberKind = 'connection' | 'group' | 'action' | 'unresolved'
export interface Member { name: string; kind: MemberKind; type: string }
interface ProxySummary { name: string; type: string }

function proxySummaries(config: Mapping): ProxySummary[] {
  return asList(config.proxies).map(asMap).flatMap(proxy => typeof proxy.name === 'string' && typeof proxy.type === 'string' ? [{ name: proxy.name, type: proxy.type }] : [])
}

function proxyKind(type: string): MemberKind {
  if (serviceTypes.includes(type)) return 'action'
  if (Object.hasOwn(networkTypes, type)) return 'connection'
  return 'unresolved'
}

function addMember(entries: Map<string, Member>, member: Member) {
  const old = entries.get(member.name)
  const conflict = old && (old.kind !== member.kind || old.type !== member.type)
  entries.set(member.name, conflict ? { ...member, kind: 'unresolved' } : member)
}

export function memberCatalog(config: Mapping, noDefault: boolean): Member[] {
  const entries = new Map<string, Member>()
  const add = (member: Member) => addMember(entries, member)
  for (const name of actions) add({ name, kind: 'action', type: name })
  for (const proxy of proxySummaries(config)) {
    add({ ...proxy, kind: proxyKind(proxy.type) })
  }
  for (const group of asList(config['proxy-groups']).map(asMap)) {
    if (typeof group.name === 'string') add({ name: group.name, kind: 'group', type: scalarText(group.type) })
  }
  if (!noDefault) for (const name of ['Proxy', 'Auto']) {
    if (entries.get(name)?.kind !== 'group') add({ name, kind: 'group', type: name === 'Proxy' ? 'select' : 'url-test' })
  }
  // Implicit GLOBAL is created after configured groups and cannot be their member.
  return [...entries.values()]
}

// Edit one picker without regrouping the ordered YAML list or losing unknown references.
export function replaceMembers(current: string[], selected: string[], matches: (name: string) => boolean): string[] {
  const wanted = new Set(selected)
  const kept = current.filter(name => !matches(name) || wanted.has(name))
  const present = new Set(kept)
  return [...kept, ...selected.filter(name => !present.has(name))]
}

export function memberOptions(catalog: Member[], config: Mapping, owner: string, noDefault = true): Member[] {
  const parents = new Map<string, string[]>()
  for (const group of asList(config['proxy-groups']).map(asMap)) {
    if (typeof group.name !== 'string') continue
    for (const child of strings(group.proxies)) parents.set(child, [...(parents.get(child) ?? []), group.name])
  }
  if (!noDefault && !asList(config['proxy-groups']).map(asMap).some(group => group.name === 'Auto')) {
    parents.set('Auto', [...(parents.get('Auto') ?? []), 'Proxy'])
  }
  const blocked = new Set<string>(), pending = [owner]
  while (pending.length) {
    const name = pending.pop()!
    if (blocked.has(name)) continue
    blocked.add(name)
    pending.push(...(parents.get(name) ?? []))
  }
  return catalog.filter(member => member.kind !== 'unresolved' && !blocked.has(member.name))
}

export function exclusionKind(name: string): 'protocol' | 'technical' {
  return Object.values(networkTypes).some(type => type.toLowerCase() === name.toLowerCase()) ? 'protocol' : 'technical'
}

// Replacing one category retains the exact spelling, order and duplicates of the other.
export function replaceExclusions(current: string, selected: string[], kind: 'protocol' | 'technical'): string {
  const wanted = new Set(selected.map(name => name.toLowerCase()))
  const kept = current.split('|').filter(name => name && (exclusionKind(name) !== kind || wanted.has(name.toLowerCase())))
  const present = new Set(kept.map(name => name.toLowerCase()))
  return [...kept, ...selected.filter(name => !present.has(name.toLowerCase()))].join('|')
}
