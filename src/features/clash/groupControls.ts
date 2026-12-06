import type { Term } from './messages'
import { asList, asMap, strings, type Mapping, type Value } from './model'
import { scalarText } from './validationUtils'

export interface GroupControl {
  key: string
  label: Term
  kind: 'text' | 'number' | 'switch' | 'choice' | 'protocols'
  types?: string[]
  inverse?: boolean
  default?: boolean
  numericText?: boolean
}

export const filterControls: GroupControl[] = [
  { key: 'filter', label: 'nameFilter', kind: 'text' },
  { key: 'exclude-filter', label: 'excludeFilter', kind: 'text' },
  { key: 'exclude-type', label: 'excludedProtocols', kind: 'protocols' },
]
export const behaviorControls: GroupControl[] = [
  { key: 'default-selected', label: 'defaultMember', kind: 'choice', types: ['select'] },
  { key: 'empty-fallback', label: 'emptyFallback', kind: 'choice' },
  { key: 'hidden', label: 'visibleGroup', kind: 'switch', inverse: true, default: false },
  { key: 'disable-udp', label: 'udpAllowed', kind: 'switch', inverse: true, default: false },
  { key: 'icon', label: 'groupIcon', kind: 'text' },
]
export const checkControls: GroupControl[] = [
  { key: 'url', label: 'probeUrl', kind: 'text' },
  { key: 'interval', label: 'checkSeconds', kind: 'number' },
  { key: 'tolerance', label: 'toleranceMs', kind: 'number', types: ['url-test'] },
  { key: 'timeout', label: 'checkTimeout', kind: 'number' },
  { key: 'expected-status', label: 'expectedStatus', kind: 'text', numericText: true },
  { key: 'max-failed-times', label: 'failureThreshold', kind: 'number' },
  { key: 'lazy', label: 'backgroundChecks', kind: 'switch', inverse: true, default: true },
]
export const additionalControls: GroupControl[] = [
  { key: 'strategy', label: 'balanceStrategy', kind: 'choice', types: ['load-balance'] },
]
export const groupControls = [...filterControls, ...behaviorControls, ...checkControls, ...additionalControls]

// AdapterType.String() values at the same Mihomo revision as the field catalog.
export const excludedProtocolOptions = ['Http', 'Socks5', 'Vless', 'Vmess', 'Trojan', 'Hysteria2', 'Hysteria', 'Tuic', 'AnyTLS', 'Shadowsocks', 'ShadowsocksR', 'Snell', 'WireGuard', 'Ssh', 'Mieru', 'Sudoku', 'Masque', 'TrustTunnel', 'ShadowQuic', 'OpenVPN', 'Tailscale', 'ZeroTier', 'EasyTier', 'GostRelay', 'Direct', 'Reject', 'RejectDrop', 'Compatible', 'Pass', 'PassRule', 'Rematch', 'Dns', 'Relay', 'Selector', 'Fallback', 'URLTest', 'LoadBalance']

export function protocolChoices(value: Value | undefined): { value: string; title: string }[] {
  const selected = typeof value === 'string' ? value.split('|') : []
  const titles: Record<string, string> = { Http: 'HTTP', Socks5: 'SOCKS5', Vless: 'VLESS', Vmess: 'VMess', Tuic: 'TUIC', Ssh: 'SSH', ShadowQuic: 'ShadowQUIC', Dns: 'DNS' }
  const options = excludedProtocolOptions.map(name => ({ value: selected.find(item => item.toLowerCase() === name.toLowerCase()) ?? name, title: titles[name] ?? name }))
  const known = new Set(excludedProtocolOptions.map(name => name.toLowerCase()))
  for (const name of selected) if (name && !known.has(name.toLowerCase())) options.push({ value: name, title: name })
  return options
}

export function applicableControl(field: GroupControl, group: Mapping): boolean {
  return !field.types || field.types.includes(scalarText(group.type))
}
export function supportedControl(field: GroupControl, value: Value | undefined): boolean {
  if (value === undefined) return true
  if (field.kind === 'switch') return typeof value === 'boolean'
  if (field.kind === 'number') return typeof value === 'number'
  return typeof value === 'string' || (field.numericText === true && typeof value === 'number')
}
export function managedControlKeys(group: Mapping): string[] {
  return groupControls.filter(field => applicableControl(field, group) && supportedControl(field, group[field.key])).map(field => field.key)
}
export function groupNames(config: Mapping): string[] {
  return asList(config['proxy-groups']).map(asMap).map(group => group.name).filter((name): name is string => typeof name === 'string')
}
export function replaceMemberKind(current: string[], selected: string[], groups: Set<string>, group: boolean): string[] {
  const pending = new Map<string, number>()
  for (const name of selected) pending.set(name, (pending.get(name) ?? 0) + 1)
  function consume(name: string): boolean {
    const count = pending.get(name) ?? 0
    if (!count) return false
    pending.set(name, count - 1)
    return true
  }
  const result = current.filter(name => groups.has(name) !== group || consume(name))
  return [...result, ...selected.filter(consume)]
}
export function initialMemberOptions(group: Mapping, config: Mapping): string[] {
  const members = strings(group.proxies)
  const names = groupNames(config)
  const explicit = asList(config.proxies).map(asMap).map(proxy => proxy.name).filter((name): name is string => typeof name === 'string')
  return [...new Set([...members, ...((group['include-all'] || group['include-all-proxies']) ? explicit.filter(name => !names.includes(name)) : [])])]
}
