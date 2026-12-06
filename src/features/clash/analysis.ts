import { asList, asMap, strings, parseRule, parseCondition, parseChildren, logicalTypes, ruleLists, type Mapping, type Condition, type Issue, type Rule } from './model'
import { scalarText } from './validationUtils'
import { passTarget } from './ruleTargets'
export { cidrMatch } from './address'
export { simulatePacket } from './simulation'

function collectSites(condition: Condition, result: Set<string>) {
  if (condition.type === 'GEOSITE') result.add(condition.value.toLowerCase())
  for (const child of condition.children) collectSites(child, result)
}
function ruleSites(rule: Rule, result: Set<string>) {
  if (!rule.structured) return
  if (rule.type === 'GEOSITE') result.add(rule.value.toLowerCase())
  if (logicalTypes.includes(rule.type)) {
    for (const child of parseChildren(rule.value) ?? []) collectSites(child, result)
  }
  if (rule.type === 'SUB-RULE') {
    const condition = parseCondition(rule.value)
    if (condition) collectSites(condition, result)
  }
}
export function geoSiteCategories(config: Mapping): string[] {
  const result = new Set<string>()
  for (const { rules } of ruleLists(config)) {
    for (const raw of strings(rules)) ruleSites(parseRule(raw), result)
  }
  return [...result]
}
export function groupGraph(config: Mapping) {
  const groups = asList(config['proxy-groups']).map(asMap)
  const names = new Set(groups.map(g => scalarText(g.name)))
  return groups.map(g => ({ name: scalarText(g.name), type: scalarText(g.type),
    children: strings(g.proxies).filter(x => names.has(x)), members: strings(g.proxies).filter(x => !names.has(x)),
    providers: strings(g.use), dynamic: !!(g['include-all'] || g['include-all-proxies'] || g['include-all-providers'] || g.filter) }))
}
function coveringSuffix(domain: string, suffixes: Map<string, number>, previous: number | undefined) {
  let earlier = previous
  const parts = domain.split('.')
  for (let j = 0; j < parts.length; j++) {
    const hit = suffixes.get(parts.slice(j).join('.'))
    if (hit !== undefined && (earlier === undefined || hit < earlier)) earlier = hit
  }
  return earlier
}
function coverage(rule: Rule, i: number, path: string, suffixes: Map<string, number>, domains: Map<string, number>, issues: Issue[], config: Mapping) {
  if (!['DOMAIN', 'DOMAIN-SUFFIX'].includes(rule.type) || rule.options.length) return
  const domain = rule.value.toLowerCase()
  const previous = rule.type === 'DOMAIN' ? domains.get(domain) : undefined
  const earlier = coveringSuffix(domain, suffixes, previous)
  if (earlier !== undefined) issues.push({ level: 'warning', path, message: 'Domain condition may be covered by earlier rule #' + (earlier + 1) })
  const map = rule.type === 'DOMAIN' ? domains : suffixes
  if (!passTarget(rule.target,config) && !map.has(domain)) map.set(domain, i)
}
function listDiagnostics(path: string, values: unknown[], platform: string, issues: Issue[], config: Mapping) {
  const suffixes = new Map<string, number>(), domains = new Map<string, number>()
  for (const [i, value] of values.entries()) {
    if (typeof value !== 'string') continue
    const rule = parseRule(value), location = path + '[' + i + ']'
    if (!rule.structured) continue
    coverage(rule, i, location, suffixes, domains, issues,config)
    if (platform === 'Clash Mi iOS' && /^(SRC-)?IP-ASN$/.test(rule.type)) issues.push({ level: 'warning', path: location, message: 'Clash Mi iOS: ASN rules may be ignored by the studied fork' })
  }
}
function usedInRules(raw: string, result: Set<string>) {
  const rule = parseRule(raw)
  if (rule.type === 'RULE-SET') result.add(rule.value)
  for (const match of raw.matchAll(/\(RULE-SET,([^,)]+)/g)) result.add(match[1]!.trim())
}
function usedDNSNames(values: string[], result: Set<string>) {
  for (const value of values) {
    if (!value.startsWith('rule-set:')) continue
    for (const name of value.slice(9).split(',')) result.add(name.trim())
  }
}
function unusedProviders(config: Mapping, issues: Issue[]) {
  const used = new Set<string>(), dns = asMap(config.dns)
  for (const { rules } of ruleLists(config)) {
    for (const raw of strings(rules)) usedInRules(raw, used)
  }
  for (const key of ['nameserver-policy', 'proxy-server-nameserver-policy']) usedDNSNames(Object.keys(asMap(dns[key])), used)
  usedDNSNames(strings(dns['fake-ip-filter']), used)
  for (const name of Object.keys(asMap(config['rule-providers']))) {
    if (!used.has(name)) issues.push({ level: 'warning', path: 'rule-providers.' + name, message: 'No known reference found; check raw rules and client overrides' })
  }
}
export function extraDiagnostics(config: Mapping, platform: string): Issue[] {
  const issues: Issue[] = []
  for (const { path, rules } of ruleLists(config)) listDiagnostics(path.join('.'), rules, platform, issues,config)
  unusedProviders(config, issues)
  return issues
}
