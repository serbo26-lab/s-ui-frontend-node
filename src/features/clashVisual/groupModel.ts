import {
  cloneValue,
  scalarText,
  asList,
  asMap,
  builtins,
  groupTypes,
  names,
  strings,
  type Mapping,
  type Value,
} from './model'
import { dependencyCycles } from './validationUtils'
import { regexLexicallyValid, serverFilterCompatible } from './ruleValidation'
import type { Term } from './text'
export const groupStrategies = ['consistent-hashing', 'round-robin', 'sticky-sessions']
export const groupDefaults: Mapping = {
  'include-all': false,
  'include-all-proxies': false,
  'include-all-providers': false,
  filter: '',
  'exclude-filter': '',
  'exclude-type': '',
  'default-selected': '',
  'empty-fallback': 'COMPATIBLE',
  url: 'https://www.gstatic.com/generate_204',
  interval: 300,
  timeout: 5000,
  'max-failed-times': 5,
  tolerance: 50,
  'expected-status': 204,
  lazy: true,
  'disable-udp': false,
  hidden: false,
  icon: '',
  strategy: 'consistent-hashing',
  'hash-key': 'in-user',
  use: [],
}
const specific: Record<string, string[]> = {
  'default-selected': ['select'],
  tolerance: ['url-test'],
  strategy: ['load-balance'],
  'hash-key': ['load-balance'],
}
export function availableGroupFields(group: Mapping, config: Mapping, noDefault = true): string[] {
  const effectiveType = !noDefault && group.name === 'Proxy' ? 'select' : scalarText(group.type)
  const all = group['include-all'] === true,
    allProviders = all || group['include-all-providers'] === true
  return Object.keys(groupDefaults).filter(
    (k) =>
      !Object.hasOwn(group, k) &&
      (!specific[k] || specific[k]!.includes(effectiveType)) &&
      (k !== 'hash-key' || group.strategy !== 'round-robin') &&
      (k !== 'use' ||
        (!allProviders && Object.keys(asMap(config['proxy-providers'])).length > 0)) &&
      (!all || !['include-all-proxies', 'include-all-providers'].includes(k)) &&
      (k !== 'include-all-providers' || Object.keys(asMap(config['proxy-providers'])).length > 0),
  )
}
export function changeGroupType(group: Mapping, type: string): Mapping {
  const next: Mapping = { ...group, type }
  for (const [key, types] of Object.entries(specific)) if (!types.includes(type)) delete next[key]
  return next
}
export function concreteProxyNames(config: Mapping): string[] {
  return [
    ...new Set(
      [
        ...builtins.filter((n) => n !== 'GLOBAL'),
        ...asList(config.proxies)
          .map(asMap)
          .map((g) => g.name),
      ].filter((v): v is string => typeof v === 'string' && !!v),
    ),
  ]
}
function groupGraph(
  config: Mapping,
  index: number,
  draft: Mapping,
  noDefault = true,
): Map<string, string[]> {
  const groups = asList(config['proxy-groups'])
    .map(asMap)
    .filter((_, i) => i !== index)
  groups.push(draft)
  const edges = new Map<string, string[]>()
  for (const g of groups)
    if (typeof g.name === 'string' && g.name) edges.set(g.name, strings(g.proxies))
  if (!noDefault) {
    const hasAuto = edges.has('Auto')
    if (!hasAuto) edges.set('Auto', [])
    edges.set('Proxy', [...(!hasAuto ? ['Auto'] : []), ...(edges.get('Proxy') ?? [])])
  }
  return edges
}
export function groupMemberAllowed(
  config: Mapping,
  index: number,
  group: Mapping,
  member: string,
  noDefault = true,
): boolean {
  if (!member.trim() || member === group.name) return false
  if (
    member === 'GLOBAL' &&
    !asList(config['proxy-groups'])
      .map(asMap)
      .some((g) => g.name === 'GLOBAL')
  )
    return false
  const edges = groupGraph(config, index, group, noDefault),
    pending = [member],
    seen = new Set<string>()
  while (pending.length) {
    const n = pending.pop()!
    if (n === group.name) return false
    if (seen.has(n)) continue
    seen.add(n)
    pending.push(...(edges.get(n) ?? []))
  }
  return true
}
export function groupMemberChoices(
  config: Mapping,
  index: number,
  group: Mapping,
  noDefault: boolean,
  supportAll: boolean,
): string[] {
  return [...new Set([...names(config, noDefault), ...(supportAll ? ['all'] : [])])].filter(
    (n) =>
      groupMemberAllowed(config, index, group, n, noDefault) && !strings(group.proxies).includes(n),
  )
}
export interface GroupIssue {
  level: 'error' | 'warning'
  term: Term
  detail: string
}
interface GroupContext {
  out: GroupIssue[]
  config: Mapping
  index: number
  group: Mapping
  noDefault: boolean
  supportAll: boolean
  name: Value | undefined
  members: string[]
  providers: string[]
  all: boolean
  allProxies: boolean
  allProviders: boolean
  filter: string
  automaticProxy: boolean
  known: Set<string>
  add: (level: GroupIssue['level'], term: Term, detail?: string) => void
}
function checkGroupName(context: GroupContext) {
  const { config, index, name, add } = context
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    /[\r\n,]/.test(name) ||
    ['__proto__', 'constructor', 'prototype'].includes(name)
  )
    add('error', 'missingName')
  else {
    const others = asList(config['proxy-groups'])
      .map(asMap)
      .filter((_, i) => i !== index)
    if (
      others.some((g) => g.name === name) ||
      concreteProxyNames(config).includes(name) ||
      Object.hasOwn(asMap(config['proxy-providers']), name)
    )
      add('error', 'duplicateName', name)
  }
}

function checkDefaultProxy(context: GroupContext) {
  const { group, noDefault, name, add } = context
  if (!noDefault && name === 'Proxy') {
    if (group.type !== 'select') add('error', 'suiProxyType')
    add('warning', 'suiProxyMerge')
  }
}

function checkGroupType(context: GroupContext) {
  const { group, add } = context
  if (!groupTypes.includes(scalarText(group.type)))
    add('error', 'missingType', scalarText(group.type))
}

function checkMemberLists(context: GroupContext) {
  const { group, add } = context
  for (const field of ['proxies', 'use'])
    if (
      Object.hasOwn(group, field) &&
      (!Array.isArray(group[field]) ||
        asList(group[field]).some((v) => typeof v !== 'string' || !v.trim()))
    )
      add('error', 'invalidGroupField', field)
}

function checkGroupSources(context: GroupContext) {
  const { config, members, providers, allProxies, allProviders, filter, automaticProxy, add } =
    context
  const onlyFilter =
    !members.length &&
    !allProxies &&
    !(allProviders ? Object.keys(asMap(config['proxy-providers'])).length : providers.length) &&
    !automaticProxy
  if (onlyFilter) {
    if (filter && serverFilterCompatible(filter)) add('warning', 'suiFilterOnly')
    else add('error', 'emptyGroup')
  }
  if (filter && !serverFilterCompatible(filter)) add('warning', 'suiFilterDialect')
}

function checkSourceOptions(context: GroupContext) {
  const { config, group, providers, all, allProviders, add } = context
  if (
    all &&
    (Object.hasOwn(group, 'include-all-proxies') || Object.hasOwn(group, 'include-all-providers'))
  )
    add('warning', 'inactiveParameter', 'include-all-proxies / include-all-providers')
  if (allProviders && providers.length) add('warning', 'inactiveParameter', 'use')
  if (
    group['include-all-providers'] === true &&
    !Object.keys(asMap(config['proxy-providers'])).length
  )
    add('warning', 'inactiveParameter', 'include-all-providers')
  if (group['hash-key'] === 'in-user') add('warning', 'suiHashUser')
}

function checkGroupMembers(context: GroupContext) {
  const { config, index, group, noDefault, supportAll, members, known, add } = context
  for (const member of members) {
    if (!groupMemberAllowed(config, index, group, member, noDefault)) add('error', 'cycle', member)
    else if (member.toLowerCase() === 'all' && !supportAll && !known.has(member))
      add('error', 'suiAllDisabled')
    else if (!(supportAll && member.toLowerCase() === 'all') && !known.has(member))
      add('warning', 'dynamicReference', member)
  }
}

function checkGroupProviders(context: GroupContext) {
  const out = context.out
  const { config, index, group, noDefault, name, members, providers, allProviders, add } = context
  if (!allProviders)
    for (const p of providers)
      if (!Object.hasOwn(asMap(config['proxy-providers']), p)) add('error', 'missingProvider', p)
  if (new Set(members).size !== members.length || new Set(providers).size !== providers.length)
    add('warning', 'duplicateMembers')
  if (
    typeof name === 'string' &&
    dependencyCycles(groupGraph(config, index, group, noDefault)).some((c) => c.includes(name)) &&
    !out.some((x) => x.term === 'cycle')
  )
    add('error', 'cycle', name)
}

function checkEmptyFallback(context: GroupContext) {
  const { config, group, noDefault, name, add } = context
  const fallback = group['empty-fallback']
  if (
    typeof fallback === 'string' &&
    fallback &&
    (asList(config['proxy-groups'])
      .map(asMap)
      .some((g) => g.name === fallback) ||
      fallback === name ||
      fallback === 'GLOBAL' ||
      (!noDefault && ['Proxy', 'Auto'].includes(fallback)))
  )
    add('error', 'invalidGroupField', 'empty-fallback')
  else if (
    typeof fallback === 'string' &&
    fallback &&
    !concreteProxyNames(config).includes(fallback)
  )
    add('warning', 'dynamicReference', fallback)
}

function checkStrategy(context: GroupContext) {
  const { group, add } = context
  if (
    group.strategy !== undefined &&
    !groupStrategies.includes(scalarText(group.strategy)) &&
    group.strategy !== ''
  )
    add('error', 'invalidGroupField', 'strategy')
  if (
    group['hash-key'] !== undefined &&
    group['hash-key'] !== '' &&
    (group['hash-key'] !== 'in-user' || group.strategy === 'round-robin')
  )
    add('error', 'invalidGroupField', 'hash-key')
}

function checkTypeFields(context: GroupContext) {
  const { group, add } = context
  for (const [key, types] of Object.entries(specific))
    if (Object.hasOwn(group, key) && !types.includes(scalarText(group.type)))
      add('warning', 'invalidGroupField', key)
}

function checkGroupNumbers(context: GroupContext) {
  const { group, add } = context
  for (const key of ['interval', 'timeout', 'max-failed-times', 'tolerance'])
    if (Object.hasOwn(group, key)) {
      const value = group[key]
      if (
        typeof value !== 'number' ||
        !Number.isSafeInteger(value) ||
        value < 0 ||
        value > (key === 'tolerance' ? 65535 : 2147483647)
      )
        add('error', 'invalidGroupField', key)
    }
}

function checkGroupBooleans(context: GroupContext) {
  const { group, add } = context
  for (const key of [
    'include-all',
    'include-all-proxies',
    'include-all-providers',
    'lazy',
    'hidden',
    'disable-udp',
  ])
    if (Object.hasOwn(group, key) && typeof group[key] !== 'boolean')
      add('error', 'invalidGroupField', key)
}

function checkProbeUrl(context: GroupContext) {
  const { group, add } = context
  if (group.url !== undefined && group.url !== '') {
    try {
      const u = new URL(scalarText(group.url))
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Unsupported probe URL')
    } catch {
      add('error', 'invalidGroupField', 'url')
    }
  }
}

function checkExpectedStatus(context: GroupContext) {
  const { group, add } = context
  const status = group['expected-status']
  if (
    status !== undefined &&
    status !== '' &&
    status !== '*' &&
    !scalarText(status)
      .split('/')
      .every((part) => {
        const m = /^(\d{1,5})(?:-(\d{1,5}))?$/.exec(part.trim())
        return (
          !!m &&
          Number(m[1]) <= Number(m[2] ?? m[1]) &&
          Number(m[1]) >= 100 &&
          Number(m[2] ?? m[1]) <= 599
        )
      })
  )
    add('error', 'invalidGroupField', 'expected-status')
}

function checkGroupStrings(context: GroupContext) {
  const { group, add } = context
  for (const key of [
    'filter',
    'exclude-filter',
    'exclude-type',
    'url',
    'icon',
    'default-selected',
    'empty-fallback',
    'strategy',
    'hash-key',
  ])
    if (Object.hasOwn(group, key) && typeof group[key] !== 'string')
      add('error', 'invalidGroupField', key)
}

function checkGroupRegex(context: GroupContext) {
  const { group, add } = context
  for (const key of ['filter', 'exclude-filter'])
    if (
      typeof group[key] === 'string' &&
      scalarText(group[key])
        .split(String.fromCodePoint(96))
        .some((p) => !regexLexicallyValid(p))
    )
      add('error', 'invalidGroupField', key)
}

function checkExcludedTypes(context: GroupContext) {
  const { group, add } = context
  if (
    typeof group['exclude-type'] === 'string' &&
    group['exclude-type']
      .split('|')
      .some(
        (v) =>
          v &&
          ![
            'direct',
            'reject',
            'rejectdrop',
            'compatible',
            'pass',
            'passrule',
            'rematch',
            'dns',
            'shadowsocks',
            'shadowsocksr',
            'snell',
            'socks5',
            'http',
            'vmess',
            'vless',
            'trojan',
            'hysteria',
            'hysteria2',
            'wireguard',
            'tuic',
            'ssh',
            'mieru',
            'anytls',
            'sudoku',
            'masque',
            'trusttunnel',
            'shadowquic',
            'openvpn',
            'tailscale',
            'zerotier',
            'easytier',
            'gostrelay',
            'relay',
            'selector',
            'fallback',
            'urltest',
            'loadbalance',
            'unknown',
          ].includes(v.toLowerCase()),
      )
  )
    add('warning', 'invalidGroupField', 'exclude-type')
}

function checkUnknownGroupFields(context: GroupContext) {
  const { group, add } = context
  for (const key of Object.keys(group))
    if (!['name', 'type', 'proxies', ...Object.keys(groupDefaults)].includes(key))
      add('warning', 'unknownParameter', key)
}

function checkDefaultSelected(context: GroupContext) {
  const { group, members, providers, allProxies, allProviders, filter, automaticProxy, add } =
    context
  if (
    group['default-selected'] &&
    typeof group['default-selected'] === 'string' &&
    !members.includes(group['default-selected']) &&
    !allProxies &&
    !allProviders &&
    !providers.length &&
    !filter &&
    !automaticProxy
  )
    add('warning', 'invalidGroupField', 'default-selected')
}

const groupChecks = [
  checkGroupName,
  checkDefaultProxy,
  checkGroupType,
  checkMemberLists,
  checkGroupSources,
  checkSourceOptions,
  checkGroupMembers,
  checkGroupProviders,
  checkEmptyFallback,
  checkStrategy,
  checkTypeFields,
  checkGroupNumbers,
  checkGroupBooleans,
  checkProbeUrl,
  checkExpectedStatus,
  checkGroupStrings,
  checkGroupRegex,
  checkExcludedTypes,
  checkUnknownGroupFields,
  checkDefaultSelected,
]
export function groupIssues(
  config: Mapping,
  index: number,
  group: Mapping,
  noDefault: boolean,
  supportAll: boolean,
): GroupIssue[] {
  const out: GroupIssue[] = []
  const name = group.name,
    all = group['include-all'] === true
  const known = new Set(names(config, noDefault))
  if (typeof name === 'string' && name) known.add(name)
  const context: GroupContext = {
    out,
    config,
    index,
    group,
    noDefault,
    supportAll,
    name,
    known,
    all,
    members: strings(group.proxies),
    providers: strings(group.use),
    allProxies: all || group['include-all-proxies'] === true,
    allProviders: all || group['include-all-providers'] === true,
    filter: typeof group.filter === 'string' ? group.filter : '',
    automaticProxy: !noDefault && name === 'Proxy',
    add: (level, term, detail = '') => out.push({ level, term, detail }),
  }
  for (const check of groupChecks) check(context)
  return out
}
export function cloneGroupValue(value: Value): Value {
  return cloneValue(value)
}
