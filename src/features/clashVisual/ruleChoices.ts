import { asList, asMap, parseRule, type Mapping, type Rule, type Path, type Value } from './model'

// Common rule types supported by the subscription editor. Platform-dependent
// process/UID/ASN and specialized listener metadata are not offered for new choices.
// Existing supported-by-parser rules remain editable without silently converting them.
const commonTypes = [
  'DOMAIN',
  'DOMAIN-SUFFIX',
  'DOMAIN-KEYWORD',
  'DOMAIN-REGEX',
  'DOMAIN-WILDCARD',
  'GEOSITE',
  'GEOIP',
  'SRC-GEOIP',
  'IP-CIDR',
  'IP-CIDR6',
  'SRC-IP-CIDR',
  'IP-SUFFIX',
  'SRC-IP-SUFFIX',
  'DST-PORT',
  'SRC-PORT',
  'IN-PORT',
  'NETWORK',
  'RULE-SET',
  'AND',
  'OR',
  'NOT',
  'SUB-RULE',
  'MATCH',
]
const paramTypes = new Set(['GEOIP', 'IP-CIDR', 'IP-CIDR6', 'IP-SUFFIX', 'IP-ASN', 'RULE-SET'])
const distinct = (values: string[]) => [...new Set(values)]
export function typeChoices(config: Mapping, current: string): string[] {
  return distinct(
    [
      ...commonTypes.filter(
        (t) =>
          (t !== 'SUB-RULE' || Object.keys(asMap(config['sub-rules'])).length > 0) &&
          (t !== 'RULE-SET' || providerChoices(config).length > 0),
      ),
      current,
    ].filter(Boolean),
  )
}
export function targetChoices(
  config: Mapping,
  noDefault: boolean,
  type: string,
  current: string,
  path: Path = [],
): string[] {
  const available =
    type === 'SUB-RULE'
      ? Object.keys(asMap(config['sub-rules'])).filter((name) => safeSubTarget(config, path, name))
      : [
          'DIRECT',
          'REJECT',
          'REJECT-DROP',
          'PASS',
          'PASS-RULE',
          'GLOBAL',
          ...(!noDefault ? ['Proxy', 'Auto'] : []),
          ...asList(config['proxy-groups'])
            .map(asMap)
            .map((g) => g.name),
          ...asList(config.proxies)
            .map(asMap)
            .map((g) => g.name),
        ].filter((x): x is string => typeof x === 'string' && !!x)
  return distinct([...available, ...(type === 'SUB-RULE' ? [] : [current])].filter(Boolean))
}
function subRuleTargets(values: Value[]): string[] {
  const targets: string[] = []
  for (const raw of values) {
    if (typeof raw !== 'string') continue
    const rule = parseRule(raw)
    if (rule.type === 'SUB-RULE' && rule.target) targets.push(rule.target)
  }
  return targets
}
export function safeSubTarget(config: Mapping, path: Path, target: string): boolean {
  const lists = asMap(config['sub-rules'])
  if (!Object.hasOwn(lists, target) || !Array.isArray(lists[target]) || /[,\r\n]/.test(target))
    return false
  if (path[0] !== 'sub-rules') return true
  const origin = String(path[1]),
    seen = new Set<string>(),
    pending = [target]
  while (pending.length) {
    const name = pending.pop()!
    if (name === origin) return false
    if (seen.has(name)) continue
    seen.add(name)
    pending.push(...subRuleTargets(asList(lists[name])))
  }
  return true
}
function exclusiveOptions(valid: string[], previous: string[]): string[] {
  const added = valid.filter((o) => !previous.map((x) => x.toLowerCase()).includes(o))
  return [added.length === 1 ? added[0]! : 'src']
}
export function normalizeOptions(
  type: string,
  options: string[],
  config?: Mapping,
  value = '',
  previous: string[] = [],
): string[] {
  const allowed = parameterChoices(type, [], config, value)
  const valid = distinct(options.map((o) => o.toLowerCase()).filter((o) => allowed.includes(o)))
  if (valid.includes('src') && valid.includes('no-resolve')) {
    return exclusiveOptions(valid, previous)
  }
  return valid
}
export function canonicalOptions(options: string[]): string[] {
  const result = distinct(options.map((o) => o.toLowerCase()))
  return result.includes('src') ? result.filter((o) => o !== 'no-resolve') : result
}
export function providerChoices(config: Mapping, current = ''): string[] {
  return distinct([...Object.keys(asMap(config['rule-providers'])), current].filter(Boolean))
}
export function parameterChoices(
  type: string,
  current: string[] = [],
  config?: Mapping,
  value = '',
): string[] {
  const domainOnly =
    type === 'RULE-SET' &&
    config &&
    asMap(asMap(config['rule-providers'])[value]).behavior === 'domain'
  return distinct([
    ...(paramTypes.has(type) && !domainOnly ? ['no-resolve', 'src'] : []),
    ...current,
  ])
}
export function changeRuleType(
  rule: Rule,
  type: string,
  config: Mapping,
  noDefault: boolean,
): Rule {
  if (rule.type === type) return rule
  const target =
    (type === 'SUB-RULE') === (rule.type === 'SUB-RULE') ||
    targetChoices(config, noDefault, type, '').includes(rule.target)
      ? rule.target
      : ''
  return {
    ...rule,
    type,
    value: type === 'MATCH' || rule.type === 'MATCH' ? '' : rule.value,
    target,
    options: normalizeOptions(type, rule.options, config, rule.value),
  }
}
