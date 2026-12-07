import { asList, asMap, getValue, strings, type Mapping, type Path } from './model'
import type { Term } from './messages'
import type { Field, Kind } from './schema'
import { scalarText } from './validationUtils'

const fieldTerms: Record<string, Term> = {
  name: 'name', type: 'type', proxies: 'members', use: 'providerMembers',
  filter: 'nameFilter', 'exclude-filter': 'excludeFilter',
  'include-all': 'includeAll', 'include-all-proxies': 'includeAll', 'include-all-providers': 'includeProviders',
  'empty-fallback': 'emptyFallback', tolerance: 'tolerance', strategy: 'balanceStrategy',
  server: 'serverAddress', port: 'serverPort', password: 'password', username: 'username',
  'dialer-proxy': 'chainVia', payload: 'inlineEntries',
  behavior: 'ruleContent', format: 'fileFormat',
  'mixed-port': 'mixedPort', 'allow-lan': 'allowLan', 'log-level': 'logLevel',
}
const groupChoices: Record<string, Term> = { select: 'manualSelection', 'url-test': 'lowestLatency', fallback: 'failover', 'load-balance': 'loadBalancing' }
const providerChoices: Record<string, Term> = { http: 'urlSource', file: 'fileSource', inline: 'inlineSource' }
const ruleChoices: Record<string, Term> = {
  DOMAIN: 'exactDomain', 'DOMAIN-SUFFIX': 'domainSuffix', 'DOMAIN-KEYWORD': 'domainKeyword', GEOIP: 'countryRule', GEOSITE: 'categoryRule',
  'DOMAIN-REGEX': 'domainRegex', 'DOMAIN-WILDCARD': 'domainWildcard',
  'IP-CIDR': 'destinationIP', 'IP-CIDR6': 'destinationIPv6', 'SRC-IP-CIDR': 'sourceIP',
  'DST-PORT': 'destinationPort', 'SRC-PORT': 'sourcePort', NETWORK: 'network',
  'RULE-SET': 'providers', 'SUB-RULE': 'subRules', MATCH: 'allRemaining',
  AND: 'allConditions', OR: 'anyCondition', NOT: 'notCondition',
}
const valueChoices: Record<string, Term> = { string: 'textValue', boolean: 'switchValue', number: 'numberValue', list: 'listValue', map: 'objectValue', null: 'nullValue' }
export const kindOptions: Kind[] = ['string', 'boolean', 'number', 'list', 'map', 'null']

function providerPath(path: Path): boolean { return ['rule-providers', 'proxy-providers'].includes(String(path[0])) }

function contextualFields(path: Path): Record<string, Term> {
  if ((path[0] === 'proxy-groups' && path.length === 2) || (path[0] === 'proxy-providers' && path.length === 3 && path[2] === 'health-check')) return { url: 'probeUrl', interval: 'checkInterval', timeout: 'checkTimeout' }
  if (providerPath(path) && path.length === 2) return { url: 'sourceUrl', interval: 'updateInterval', path: 'filePath', proxy: 'downloadVia' }
  return {}
}

export function fieldTerm(path: Path, key: string): Term | undefined {
  if (key === 'type' && path.length === 2) {
    if (path[0] === 'proxy-groups') return 'groupType'
    if (providerPath(path)) return 'providerType'
    if (path[0] === 'proxies') return 'proxyProtocol'
  }
  const contextual = contextualFields(path)
  if (key === 'mode' && path.length === 0) return 'routingMode'
  if (contextual[key]) return contextual[key]
  return fieldTerms[key]
}

export function choiceTerm(path: Path, key: string, value: string): Term | undefined {
  if (key === 'type' && path[0] === 'proxy-groups' && path.length === 2) return groupChoices[value]
  if (key === 'type' && providerPath(path) && path.length === 2) return providerChoices[value]
  if (key === 'mode' && path.length === 0) return ({ rule: 'rules', global: 'globalRouting', direct: 'directRouting' } as Record<string, Term>)[value]
  if (key === 'behavior' && path[0] === 'rule-providers') return ({ domain: 'domainEntries', ipcidr: 'ipEntries', classical: 'classicalEntries' } as Record<string, Term>)[value]
  if (key === 'enhanced-mode' && path[0] === 'dns') return ({ 'fake-ip': 'fakeIpMode', 'redir-host': 'realIpMode' } as Record<string, Term>)[value]
  return undefined
}

export function fieldChoices(path: Path, field: Field, config: Mapping): string[] {
  const choices = field.choices ?? []
  if (path[0] !== 'rule-providers') return choices
  const entity = asMap(getValue(config,path.slice(0,-1)))
  if (field.key === 'behavior' && entity.format === 'mrs') return choices.filter(value => value !== 'classical')
  if (field.key === 'format' && entity.behavior === 'classical') return choices.filter(value => value !== 'mrs')
  return choices
}

export function ruleChoiceTerm(value: string): Term | undefined { return ruleChoices[value] }
export function kindTerm(value: string): Term { return valueChoices[value] ?? 'valueKind' }
export function conditionTerm(type: string): Term {
  if (type.startsWith('DOMAIN')) return 'domain'
  return ruleChoices[type] ?? 'condition'
}

// Suggestions follow the active entity; existing fields are always retained.
export function applicableFields(path: Path, fields: Field[], value: Mapping): Field[] {
  if (path.length !== 2) return fields
  if (path[0] === 'proxy-groups') return fields.filter(field => {
    if (field.key === 'tolerance') return value.type === 'url-test'
    if (field.key === 'strategy') return value.type === 'load-balance'
    if (field.key === 'hash-key') return value.type === 'load-balance' && value.strategy !== 'round-robin'
    if (field.key === 'default-selected') return value.type === 'select'
    return true
  })
  if (path[0] === 'proxies') {
    const transportFields: Record<string, string[]> = {
      'ws-opts': ['ws'], 'http-opts': ['http'], 'h2-opts': ['h2'], 'grpc-opts': ['grpc'],
      'mkcp-opts': ['mkcp', 'kcp'], 'mekya-opts': ['mekya'], 'xhttp-opts': ['xhttp'],
    }
    return fields.filter(field => !transportFields[field.key] || transportFields[field.key]!.includes(scalarText(value.network)))
  }
  if (!providerPath(path)) return fields
  const types: Record<string, string[]> = { url: ['http'], interval: ['http'], path: ['http', 'file'], payload: ['inline'] }
  return fields.filter(field => !types[field.key] || types[field.key]!.includes(scalarText(value.type)))
}

function ancestors(groups: Mapping[], owner: string): Set<string> {
  const parents = new Map<string, string[]>()
  for (const group of groups) for (const child of strings(group.proxies)) {
    const list = parents.get(child) ?? []
    list.push(scalarText(group.name))
    parents.set(child, list)
  }
  const pending = [owner], seen = new Set<string>()
  while (pending.length) {
    const name = pending.pop()!
    if (seen.has(name)) continue
    seen.add(name)
    pending.push(...(parents.get(name) ?? []))
  }
  return seen
}

export function referenceOptions(path: Path, config: Mapping, targets: string[]): string[] | undefined {
  const key = String(path.at(-1)), parent = path.at(-2)
  const groups = asList(config['proxy-groups']).map(asMap)
  if (path[0] === 'proxy-groups' && parent === 'use') return Object.keys(asMap(config['proxy-providers']))
  if (path[0] === 'proxy-groups' && parent === 'proxies') {
    const owner = scalarText(asMap(asList(config['proxy-groups'])[Number(path[1])]).name)
    const blocked = ancestors(groups, owner)
    return targets.filter(name => !blocked.has(name) && (name !== 'GLOBAL' || groups.some(group => group.name === name)))
  }
  if (key === 'empty-fallback') return targets.filter(name => !groups.some(group => group.name === name) && (!['Proxy', 'Auto', 'GLOBAL'].includes(name) || asList(config.proxies).map(asMap).some(proxy => proxy.name === name)))
  if (!['proxy', 'dialer-proxy'].includes(key)) return undefined
  const owner = path[0] === 'proxies' ? asMap(asList(config.proxies)[Number(path[1])]).name : undefined
  return targets.filter(name => name !== owner)
}
