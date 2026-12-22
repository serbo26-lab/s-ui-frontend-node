import { actionKeys } from '@/types/rules'
import { actionDnsRuleKeys } from '@/types/dns'

// Read-only summaries. Do not normalize or mutate the actual sing-box rule.
type Field = [key: string, label: string]
type Fact = { key: string, label: string, value: unknown }
const reject: Field[] = [['method', 'rule.method'], ['no_drop', 'rule.noDrop']]
const dnsOptions: Field[] = [['disable_cache', 'dns.disableCache'], ['rewrite_ttl', 'dns.rule.action.rewriteTtl'], ['client_subnet', 'dns.rule.action.clientSubnet']]
const routing: Record<string, Field[]> = {
  route: [['outbound', 'objects.outbound']],
  'route-options': [['override_address', 'types.direct.overrideAddr'], ['override_port', 'types.direct.overridePort'], ['network_strategy', 'network_strategy'], ['fallback_delay', 'fallback_delay'], ['udp_disable_domain_unmapping', 'rule.udpDisableDomainUnmapping'], ['udp_connect', 'rule.udpConnect'], ['udp_timeout', 'rule.udpTimeout']],
  reject,
  sniff: [['sniffer', 'rule.sniffer'], ['timeout', 'rule.timeout']],
  resolve: [['server', 'basic.dns.server'], ['strategy', 'rule.strategy']],
  bypass: [],
  'hijack-dns': [],
}
const dns: Record<string, Field[]> = {
  route: [['server', 'dns.server'], ['strategy', 'rule.strategy'], ...dnsOptions],
  'route-options': dnsOptions,
  reject,
  predefined: [['rcode', 'dns.rule.action.rcode'], ['answer', 'dns.rule.action.answer'], ['ns', 'dns.rule.action.ns'], ['extra', 'dns.rule.action.extra']],
}
type RuleKind = 'route' | 'dns'
const actionFields = { route: routing, dns }
const conditionExclusions = Object.fromEntries(
  Object.entries(actionFields).map(([kind, actions]) => [
    kind,
    new Set(['type', 'mode', 'rules', ...(kind === 'route' ? actionKeys : actionDnsRuleKeys), ...Object.values(actions).flatMap(fields => fields.map(([key]) => key))]),
  ])
) as Record<RuleKind, Set<string>>

export function ruleConditionKeys(rule: object, kind: RuleKind): string[] {
  return Object.keys(rule).filter(key => !conditionExclusions[kind].has(key))
}

export function ruleConditionCount(rule: object, kind: RuleKind): number {
  const data = rule as Record<string, unknown>
  return Array.isArray(data.rules) ? data.rules.length : ruleConditionKeys(rule, kind).length
}

export function ruleFacts(rule: object, kind: RuleKind): Fact[] {
  const data = rule as Record<string, unknown>
  const action = typeof data.action === 'string' && data.action ? data.action : 'route'
  const actions = actionFields[kind]
  const fields = Object.hasOwn(actions, action) ? actions[action] : []
  return fields.flatMap(([key, label]) => {
    let value = data[key]
    if (action === 'predefined' && key === 'rcode') value = value ?? 'NOERROR'
    if (action === 'reject') {
      if (key === 'method') value = value || 'default'
      if (key === 'no_drop') value = value === true
    }
    if (key === 'outbound' && action === 'route' || key === 'server' && action === 'route') value = value || '-'
    if (value === undefined || value === null || value === '' || Array.isArray(value) && !value.length) return []
    return [{ key, label, value }]
  })
}
export function factValue(value: unknown): string {
  if (Array.isArray(value)) return value.map(item => item == null ? '' : factValue(item)).join(', ')
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return value.toString()
  if (typeof value === 'symbol' || typeof value === 'function') return value.toString()
  return JSON.stringify(value) ?? 'undefined'
}
