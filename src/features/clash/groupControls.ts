import type { Term } from './messages'
import type { Mapping, Value } from './model'
import { scalarText } from './validationUtils'
import { networkTypes, serviceAdapters, groupAdapters, exclusionKind } from './domain'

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
  { key: 'hash-key', label: 'hashKey', kind: 'choice', types: ['load-balance'] },
]
export const groupControls = [...filterControls, ...behaviorControls, ...checkControls, ...additionalControls]

export const excludedProtocolOptions = Object.values(networkTypes)
export function protocolChoices(value: Value | undefined, technical = false): { value: string; title: string }[] {
  const selected = typeof value === 'string' ? value.split('|') : []
  const names = technical ? [...serviceAdapters, ...groupAdapters] : excludedProtocolOptions
  const titles: Record<string, string> = { Http: 'HTTP', Socks5: 'SOCKS5', Vless: 'VLESS', Vmess: 'VMess', Tuic: 'TUIC', Ssh: 'SSH', ShadowQuic: 'ShadowQUIC', Dns: 'DNS' }
  const options = names.map(name => ({ value: selected.find(item => item.toLowerCase() === name.toLowerCase()) ?? name, title: titles[name] ?? name }))
  const known = new Set(names.map(name => name.toLowerCase()))
  if (technical) for (const name of selected) if (name && exclusionKind(name) === 'technical' && !known.has(name.toLowerCase())) options.push({ value: name, title: name })
  return options
}

export function applicableControl(field: GroupControl, group: Mapping): boolean {
  if (field.key === 'hash-key' && group.strategy === 'round-robin') return false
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
