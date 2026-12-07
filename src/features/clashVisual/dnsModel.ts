import preset from './dnsPreset.json'
import {
  cloneValue,
  scalarText,
  asMap,
  mapping,
  strings,
  readConfig,
  edit,
  checkEditablePath,
  type Mapping,
  type Value,
  type Path,
} from './model'
import { isSeq, isScalar } from 'yaml'
import { parseMiniGroup } from './miniYaml'
import { validLeaf, validDomain } from './ruleValidation'
import type { Term } from './text'
export const dnsDefault: Mapping = preset.default
export const dnsServers = [
  'default-nameserver',
  'nameserver',
  'fallback',
  'proxy-server-nameserver',
  'direct-nameserver',
]
export const dnsEnums: Record<string, string[]> = {
  'enhanced-mode': ['fake-ip', 'redir-host'],
  'fake-ip-filter-mode': ['blacklist', 'whitelist', 'rule'],
  'cache-algorithm': ['lru', 'arc'],
}
export const dnsDefaults: Mapping = {
  ...dnsDefault,
  'cache-algorithm': 'lru',
  'prefer-h3': false,
  'use-hosts': true,
  'use-system-hosts': true,
  'respect-rules': false,
  listen: '127.0.0.1:1053',
  'fake-ip-range6': preset.range6,
  'fake-ip-filter-mode': 'blacklist',
  'fake-ip-ttl': 1,
  'proxy-server-nameserver': [],
  'direct-nameserver': [],
  'nameserver-policy': {},
  'proxy-server-nameserver-policy': {},
  'direct-nameserver-follow-policy': false,
  'fallback-filter': {},
  'fallback-lazy-query': false,
}
export const fallbackDefaults: Mapping = {
  geoip: true,
  'geoip-code': 'CN',
  geosite: [],
  ipcidr: [],
  domain: [],
}
export function cloneDns(v: Mapping): Mapping {
  return cloneValue(v)
}
export function parseMiniDns(text: string): Mapping {
  const parsed = parseMiniGroup(text)
  if (Object.keys(parsed).length !== 1 || !mapping(parsed.dns))
    throw new Error('Expected one dns mapping')
  return parsed.dns
}
export function saveDns(source: string, value: Mapping): string {
  const config = readConfig(source)
  if (JSON.stringify(config.dns) === JSON.stringify(value)) return source
  return edit(source, (doc) => {
    const update = (path: Path, prev: Value | undefined, next: Value | undefined) => {
      if (JSON.stringify(prev) === JSON.stringify(next)) return
      checkEditablePath(doc, path)
      if (mapping(prev) && mapping(next)) {
        for (const k of new Set([...Object.keys(prev), ...Object.keys(next)]))
          update([...path, k], prev[k], next[k])
      } else if (Array.isArray(prev) && Array.isArray(next) && isSeq(doc.getIn(path, true))) {
        const seq = doc.getIn(path, true)
        if (!isSeq(seq)) throw new Error('Expected sequence')
        const unused = [...seq.items]
        seq.items = next.map((v) => {
          const index = unused.findIndex((n) => isScalar(n) && n.value === v)
          return index < 0 ? doc.createNode(v) : unused.splice(index, 1)[0]!
        })
      } else if (next === undefined) doc.deleteIn(path)
      else doc.setIn(path, next)
    }
    update(['dns'], config.dns, value)
  })
}
function isIp(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, '')
  if (h.includes(':')) {
    try {
      return new URL('https://[' + h + ']/').hostname.startsWith('[')
    } catch {
      return false
    }
  }
  const p = h.split('.')
  return p.length === 4 && p.every((v) => /^\d{1,3}$/.test(v) && Number(v) <= 255)
}
function bootstrapIp(server: string): boolean {
  const raw = server.split('#')[0] ?? ''
  if (['system', 'system://', 'dhcp://system'].includes(raw) || isIp(raw)) return true
  try {
    return isIp(new URL(raw.includes('://') ? raw : 'udp://' + raw).hostname)
  } catch {
    return false
  }
}
function validServer(server: string): boolean {
  const base = server.split('#')[0]?.trim() ?? ''
  if (!base || /\s/.test(base)) return false
  if (['system', 'system://', 'dhcp://system'].includes(base) || isIp(base)) return true
  if (base.startsWith('dhcp://')) return base.length > 7
  if (base.startsWith('rcode://'))
    return [
      'success',
      'format_error',
      'server_failure',
      'name_error',
      'not_implemented',
      'refused',
    ].includes(base.slice(8))
  if (/^(ts|tailscale|et|easytier):\/\//.test(base)) return base.split('://')[1]!.length > 0
  if (!base.includes('://')) {
    try {
      const u = new URL('udp://' + base)
      return (
        !!u.hostname &&
        (!u.port || (Number(u.port) > 0 && Number(u.port) <= 65535)) &&
        !u.pathname &&
        !u.username &&
        !u.password
      )
    } catch {
      return false
    }
  }
  const scheme = base.split('://')[0] ?? ''
  if (!['udp', 'tcp', 'tls', 'http', 'https', 'quic'].includes(scheme)) return false
  try {
    const u = new URL(base)
    return !!u.hostname && (!u.port || (Number(u.port) > 0 && Number(u.port) <= 65535))
  } catch {
    return false
  }
}
function validDnsDomain(value: string): boolean {
  return validDomain(value.replace(/^\+\.|^\./, '').replace(/^\*$/, 'localhost'), true)
}
export interface DnsIssue {
  level: 'error' | 'warning'
  term: Term
  detail: string
}
interface DnsContext {
  dns: Mapping
  config: Mapping
  add: (level: DnsIssue['level'], detail: string, term?: Term) => void
}
function checkDnsField(key: string, context: DnsContext) {
  const { dns, add } = context,
    value = dns[key],
    expected = dnsDefaults[key]
  if (Array.isArray(expected)) {
    if (!Array.isArray(value) || value.some((x) => typeof x !== 'string' || !x.trim()))
      add('error', key)
  } else if (mapping(expected)) {
    if (!mapping(value)) add('error', key)
  } else if (typeof value !== typeof expected) add('error', key)
  else if (typeof value === 'number' && (!Number.isSafeInteger(value) || value < 0))
    add('error', key)
  if (dnsEnums[key] && !dnsEnums[key]!.includes(scalarText(value))) add('error', key)
}
function checkDnsSchema(context: DnsContext) {
  for (const key of Object.keys(dnsDefaults))
    if (Object.hasOwn(context.dns, key)) checkDnsField(key, context)
}

function checkDnsNameservers(context: DnsContext) {
  const { dns, add } = context
  if (dns.enable === true && Object.hasOwn(dns, 'nameserver') && !strings(dns.nameserver).length)
    add('error', 'nameserver', 'dnsRequired')
  if (Object.hasOwn(dns, 'default-nameserver')) {
    if (!strings(dns['default-nameserver']).length)
      add('error', 'default-nameserver', 'dnsRequired')
    else if (strings(dns['default-nameserver']).some((v) => !bootstrapIp(v)))
      add('error', 'default-nameserver', 'dnsBootstrapIp')
  }
  for (const key of dnsServers)
    if (strings(dns[key]).some((v) => !validServer(v))) add('error', key)
}

function checkDnsDependencies(context: DnsContext) {
  const { dns, add } = context
  const proxyServers = strings(dns['proxy-server-nameserver'])
  if (
    (dns['respect-rules'] === true ||
      Object.keys(asMap(dns['proxy-server-nameserver-policy'])).length) &&
    !proxyServers.length
  )
    add('error', 'proxy-server-nameserver', 'dnsRequired')
  if (dns['respect-rules'] === true && dns['prefer-h3'] === true)
    add('warning', 'respect-rules + prefer-h3', 'dnsCombination')
  if (dns['direct-nameserver-follow-policy'] === true && !strings(dns['direct-nameserver']).length)
    add('warning', 'direct-nameserver', 'dnsRequired')
}

function checkDnsListener(context: DnsContext) {
  const { dns, add } = context
  if (typeof dns.listen === 'string' && dns.listen) {
    const m = /^(.*):(\d+)$/.exec(dns.listen)
    if (
      !m ||
      Number(m[2]) < 1 ||
      Number(m[2]) > 65535 ||
      (m[1] && !isIp(m[1]) && !validDomain(m[1]))
    )
      add('error', 'listen')
  }
}

function checkExtraDnsNumbers(context: DnsContext) {
  const { dns, add } = context
  for (const key of ['ipv6-timeout', 'listen-routing-mark', 'cache-max-size'])
    if (Object.hasOwn(dns, key)) {
      const v = dns[key]
      if (
        typeof v !== 'number' ||
        !Number.isSafeInteger(v) ||
        (key !== 'listen-routing-mark' && v < 0)
      )
        add('error', key)
    }
}

function checkUnknownDnsFields(context: DnsContext) {
  const { dns, add } = context
  for (const key of Object.keys(dns))
    if (
      !Object.hasOwn(dnsDefaults, key) &&
      !['ipv6-timeout', 'listen-routing-mark', 'cache-max-size'].includes(key)
    )
      add('warning', '' + key, 'unknownParameter')
}

function checkInactiveDnsFields(context: DnsContext) {
  const { dns, add } = context
  for (const key of Object.keys(dnsDefaults))
    if (Object.hasOwn(dns, key) && !dnsParameterActive(key, dns))
      add('warning', key, 'inactiveParameter')
}

function validFakeIpShape(parts: string[]): boolean {
  const type = parts[0] ?? '',
    target = parts.at(-1) ?? ''
  if (!['fake-ip', 'real-ip'].includes(target)) return false
  if (
    ![
      'GEOSITE',
      'RULE-SET',
      'DOMAIN',
      'DOMAIN-SUFFIX',
      'DOMAIN-KEYWORD',
      'DOMAIN-REGEX',
      'DOMAIN-WILDCARD',
      'MATCH',
    ].includes(type)
  )
    return false
  return type === 'MATCH' ? parts.length === 2 : parts.length >= 3
}
function validDomainProvider(config: Mapping, name: string): boolean {
  return ['domain', 'classical'].includes(
    scalarText(asMap(asMap(config['rule-providers'])[name]).behavior),
  )
}
function checkFakeIpRule(entry: string, context: DnsContext) {
  const { config, add } = context,
    parts = entry.split(',').map((x) => x.trim()),
    type = parts[0] ?? ''
  if (!validFakeIpShape(parts)) {
    add('error', 'fake-ip-filter: ' + entry)
    return
  }
  if (
    type !== 'MATCH' &&
    (!validLeaf(type, parts.slice(1, -1).join(','), [], config) ||
      (type !== 'DOMAIN-REGEX' && parts.length !== 3))
  )
    add('error', 'fake-ip-filter: ' + entry)
  if (type === 'RULE-SET' && !validDomainProvider(config, parts[1] ?? ''))
    add('error', 'fake-ip-filter: ' + entry)
}
function checkFakeIpRules(context: DnsContext) {
  if (context.dns['fake-ip-filter-mode'] !== 'rule') return
  for (const entry of strings(context.dns['fake-ip-filter'])) checkFakeIpRule(entry, context)
}

function checkFakeIpRanges(context: DnsContext) {
  const { dns, add } = context
  if (dns['enhanced-mode'] === 'fake-ip' && dns['fake-ip-range'] === '' && !dns['fake-ip-range6'])
    add('error', 'fake-ip-range / fake-ip-range6', 'dnsRequired')
  for (const k of ['fake-ip-range', 'fake-ip-range6']) {
    const v = dns[k]
    if (
      typeof v === 'string' &&
      v &&
      (!validLeaf('IP-CIDR', v, []) ||
        v.includes(':') !== (k === 'fake-ip-range6') ||
        (dns['enhanced-mode'] === 'fake-ip' &&
          Number(v.split('/')[1]) > (k === 'fake-ip-range6' ? 125 : 29)))
    )
      add('error', k)
  }
}

function checkPolicyProviders(key: string, detail: string, context: DnsContext) {
  for (const name of key.slice(9).split(','))
    if (!validDomainProvider(context.config, name)) context.add('error', detail)
}
function checkFakeIpDomains(context: DnsContext) {
  const { dns, add } = context
  if (dns['enhanced-mode'] !== 'fake-ip' || dns['fake-ip-filter-mode'] === 'rule') return
  for (const entry of strings(dns['fake-ip-filter'])) {
    if (entry.toLowerCase().startsWith('rule-set:'))
      checkPolicyProviders(entry, 'fake-ip-filter: ' + entry, context)
    else if (!entry.toLowerCase().startsWith('geosite:') && !validDnsDomain(entry))
      add('error', 'fake-ip-filter: ' + entry)
  }
}
function validPolicyValue(value: Value | undefined): boolean {
  if (typeof value === 'string') return validServer(value)
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((v) => typeof v === 'string' && validServer(v))
  )
}
function checkDnsPolicy(key: string, value: Value, section: string, context: DnsContext) {
  const detail = section + ': ' + key
  if (!key.trim() || !validPolicyValue(value)) context.add('error', detail)
  if (key.toLowerCase().startsWith('rule-set:')) checkPolicyProviders(key, detail, context)
  else if (
    !key.toLowerCase().startsWith('geosite:') &&
    key.split(',').some((domain) => !validDnsDomain(domain))
  )
    context.add('error', detail)
}
function checkDnsPolicies(context: DnsContext) {
  const { dns, add } = context
  for (const section of ['nameserver-policy', 'proxy-server-nameserver-policy']) {
    const policies = asMap(dns[section])
    for (const [key, value] of Object.entries(policies))
      checkDnsPolicy(key, value, section, context)
    if (
      Object.keys(policies).length > 1 &&
      Object.keys(policies).some((key) => /^(rule-set|geosite):/i.test(key))
    )
      add('warning', section, 'suiDnsOrder')
  }
}

function checkFallbackFilter(context: DnsContext) {
  const { dns, add } = context
  const fallback = asMap(dns['fallback-filter'])
  if (Object.keys(fallback).length && !strings(dns.fallback).length)
    add('warning', 'fallback-filter', 'dnsCombination')
  for (const [k, v] of Object.entries(fallback)) {
    if (Object.hasOwn(fallbackDefaults, k)) {
      const d = fallbackDefaults[k]
      if (
        Array.isArray(d)
          ? !Array.isArray(v) || v.some((x) => typeof x !== 'string' || !x.trim())
          : typeof v !== typeof d
      )
        add('error', 'fallback-filter.' + k)
    }
  }
  if (strings(fallback.domain).some((v) => !validDnsDomain(v)))
    add('error', 'fallback-filter.domain')
  if (strings(fallback.ipcidr).some((v) => !validLeaf('IP-CIDR', v, [])))
    add('error', 'fallback-filter.ipcidr')
}

const dnsChecks = [
  checkDnsSchema,
  checkDnsNameservers,
  checkDnsDependencies,
  checkDnsListener,
  checkExtraDnsNumbers,
  checkUnknownDnsFields,
  checkInactiveDnsFields,
  checkFakeIpRules,
  checkFakeIpRanges,
  checkFakeIpDomains,
  checkDnsPolicies,
  checkFallbackFilter,
]
export function dnsIssues(dns: Mapping, config: Mapping): DnsIssue[] {
  const out: DnsIssue[] = []
  const context: DnsContext = {
    dns,
    config,
    add: (level, detail, term = 'invalidDnsField') => out.push({ level, term, detail }),
  }
  for (const check of dnsChecks) check(context)
  return out
}
export function dnsParameterActive(key: string, dns: Mapping): boolean {
  if (key === 'ipv6-timeout') return dns.ipv6 === true
  if (key.startsWith('fake-ip-')) return dns['enhanced-mode'] === 'fake-ip'
  if (['fallback-filter', 'fallback-lazy-query'].includes(key))
    return strings(dns.fallback).length > 0
  if (key === 'direct-nameserver-follow-policy') return strings(dns['direct-nameserver']).length > 0
  if (key === 'proxy-server-nameserver-policy')
    return strings(dns['proxy-server-nameserver']).length > 0
  return true
}
