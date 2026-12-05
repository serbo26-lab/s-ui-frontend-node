import { asList, asMap, strings, parseRule, parseCondition, parseChildren, logicalTypes, ruleLists, builtins, type Mapping, type Issue, type Condition, type Value } from './model'
import { proxyFields, protocolSchemas } from './schema'
import { dependencyCycles, scalarText, type Report } from './validationUtils'

function entity(name: Value | undefined, path: string, group: boolean, seen: Set<string>, report: Report) {
  if (typeof name !== 'string' || !name.trim()) { report('error', path, 'Name is required'); return }
  if (/[\r\n,]/.test(name)) report('warning', path, 'Comma or line break may make rule references ambiguous')
  if (seen.has(name)) report('error', path, 'Duplicate proxy or group name: ' + name)
  seen.add(name)
  if (builtins.includes(name) && !(group && name === 'GLOBAL')) report('error', path, 'Name conflicts with built-in policy: ' + name)
}
function proxyFieldsCheck(proxy: Mapping, path: string, report: Report) {
  const type = scalarText(proxy.type)
  if (!Object.hasOwn(protocolSchemas, type)) { report('warning', path + '.type', 'Unknown proxy protocol for cataloged Mihomo'); return }
  for (const field of proxyFields(type)) {
    if (!field.required) continue
    const value = proxy[field.key]
    if (value === undefined || value === null || value === '') report('error', path + '.' + field.key, 'Missing required proxy field')
  }
}
function invalidNumber(value: Value | undefined, min: number, max = Number.MAX_SAFE_INTEGER) {
  return typeof value === 'number' && (!Number.isSafeInteger(value) || value < min || value > max)
}
function proxySettings(proxy: Mapping, path: string, report: Report) {
  proxyFieldsCheck(proxy, path, report)
  if (invalidNumber(proxy.port, 1, 65535)) report('error', path + '.port', 'Proxy port must be 1–65535')
  if (proxy['skip-cert-verify'] === true) report('warning', path, 'TLS certificate verification disabled')
  const mux = asMap(proxy.smux)
  if (mux.enabled === true && Number(mux['max-streams']) > 0 && (Number(mux['max-connections']) > 0 || Number(mux['min-streams']) > 0)) report('warning', path + '.smux', 'max-streams conflicts with max-connections/min-streams')
}
function groupSettings(group: Mapping, path: string, report: Report) {
  for (const key of ['interval', 'timeout', 'tolerance', 'max-failed-times']) {
    if (invalidNumber(group[key], 0)) report('error', path + '.' + key, 'Expected a non-negative integer')
  }
  if (group.type === 'load-balance' && group.strategy && !['consistent-hashing', 'round-robin', 'sticky-sessions'].includes(scalarText(group.strategy))) report('warning', path + '.strategy', 'Unknown balancing strategy')
}
function entities(config: Mapping, report: Report) {
  const proxies = asList(config.proxies).map(asMap), groups = asList(config['proxy-groups']).map(asMap)
  const seen = new Set<string>(), edges = new Map<string, string[]>()
  const groupNames = new Set(groups.map(g => scalarText(g.name)))
  for (const [i, proxy] of proxies.entries()) {
    const path = 'proxies[' + i + ']'
    entity(proxy.name, path, false, seen, report)
    proxySettings(proxy, path, report)
    if (typeof proxy.name === 'string' && typeof proxy['dialer-proxy'] === 'string') edges.set(proxy.name, [proxy['dialer-proxy']])
  }
  for (const [i, group] of groups.entries()) {
    const path = 'proxy-groups[' + i + ']'
    entity(group.name, path, true, seen, report)
    groupSettings(group, path, report)
    if (typeof group.name === 'string') edges.set(group.name, strings(group.proxies))
  }
  for (const cycle of dependencyCycles(edges)) {
    if (cycle.some(name => !groupNames.has(name))) report('error', 'proxies', 'Dialer dependency cycle: ' + cycle.join(' → '))
  }
}
function proxyProvider(provider: Mapping, path: string, report: Report) {
  if (provider.type === 'http' && !provider.url) report('error', path, 'HTTP provider requires URL')
  if (provider.type === 'file' && !provider.path) report('error', path, 'File provider requires path')
  if (provider.type === 'inline' && !Array.isArray(provider.payload)) report('error', path, 'Inline provider requires payload sequence')
}
function providers(config: Mapping, report: Report) {
  for (const [name, value] of Object.entries(asMap(config['proxy-providers']))) proxyProvider(asMap(value), 'proxy-providers.' + name, report)
  for (const [name, value] of Object.entries(asMap(config['rule-providers']))) {
    const provider = asMap(value), path = 'rule-providers.' + name
    if (provider.type === 'inline' && !Array.isArray(provider.payload)) report('error', path, 'Inline provider requires payload sequence')
    if (!['domain', 'ipcidr', 'classical'].includes(scalarText(provider.behavior))) report('warning', path + '.behavior', 'Unknown rule provider behavior')
    if (provider.format && !['yaml', 'text', 'mrs'].includes(scalarText(provider.format))) report('warning', path + '.format', 'Unknown provider format')
  }
}
function inspectCondition(condition: Condition, path: string, providers: Mapping, report: Report) {
  if (condition.type === 'NOT' && condition.children.length !== 1) report('error', path, 'NOT requires exactly one condition')
  if (['AND', 'OR'].includes(condition.type) && condition.children.length < 2) report('warning', path, condition.type + ' normally requires multiple conditions')
  if (condition.type === 'RULE-SET' && !Object.hasOwn(providers, condition.value.split(',')[0]?.trim() ?? '')) report('error', path, 'Unknown nested rule provider: ' + condition.value)
  for (const child of condition.children) inspectCondition(child, path, providers, report)
}
function inspectRule(raw: string, path: string, seen: Map<string, number>, index: number, providers: Mapping, report: Report) {
  const rule = parseRule(raw)
  if (!rule.structured) return
  const key = [rule.type, rule.value, ...rule.options].join(',')
  if (seen.has(key) && rule.type !== 'SUB-RULE') report('warning', path, 'Same condition already appears at #' + (seen.get(key)! + 1))
  else seen.set(key, index)
  if (rule.type === 'NETWORK' && !['tcp', 'udp'].includes(rule.value.toLowerCase())) report('error', path, 'NETWORK expects tcp or udp')
  if (logicalTypes.includes(rule.type)) {
    const children = parseChildren(rule.value)
    if (children) inspectCondition({ type: rule.type, value: '', children }, path, providers, report)
  }
  if (rule.type === 'SUB-RULE') {
    const condition = parseCondition(rule.value)
    if (condition) inspectCondition(condition, path, providers, report)
  }
}
function dnsPolicy(section: string, policies: Mapping, providers: Mapping, report: Report) {
  for (const key of Object.keys(policies)) {
    if (!key.startsWith('rule-set:')) continue
    for (const name of key.slice(9).split(',').map(x => x.trim())) {
      if (!Object.hasOwn(providers, name)) report('error', 'dns.' + section, 'Unknown DNS rule provider: ' + name)
    }
  }
}
export function detailedValidation(config: Mapping): Issue[] {
  const issues: Issue[] = []
  const report: Report = (level, path, message) => { issues.push({ level, path, message }) }
  entities(config, report)
  providers(config, report)
  const ruleProviders = asMap(config['rule-providers'])
  for (const { path, rules } of ruleLists(config)) {
    const seen = new Map<string, number>()
    for (const [index, raw] of rules.entries()) {
      if (typeof raw === 'string') inspectRule(raw, path.join('.') + '[' + index + ']', seen, index, ruleProviders, report)
    }
  }
  const dns = asMap(config.dns)
  if (dns.enable === true && !strings(dns.nameserver).length) report('warning', 'dns.nameserver', 'No primary DNS servers configured')
  if (dns['enhanced-mode'] === 'fake-ip' && typeof dns['fake-ip-range'] === 'string' && !dns['fake-ip-range'].includes('/')) report('error', 'dns.fake-ip-range', 'Expected a CIDR range')
  for (const section of ['nameserver-policy', 'proxy-server-nameserver-policy']) dnsPolicy(section, asMap(dns[section]), ruleProviders, report)
  for (const key of ['port', 'socks-port', 'mixed-port', 'redir-port', 'tproxy-port']) {
    if (invalidNumber(config[key], 0, 65535)) report('error', key, 'Port must be 0–65535')
  }
  return issues
}
