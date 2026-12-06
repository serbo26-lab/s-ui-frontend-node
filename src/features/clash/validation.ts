import { asList, asMap, groupTypes, mapping, names, parseRule, ruleLists, strings, type Issue, type Mapping, type Rule } from './model'
import { dependencyCycles, scalarText, type Report } from './validationUtils'
import { passTarget } from './ruleTargets'

function containers(config: Mapping, report: Report) {
  for (const key of ['rules', 'proxy-groups', 'proxies', 'listeners']) {
    if (Object.hasOwn(config, key) && !Array.isArray(config[key])) report('error', key, 'Expected a sequence')
  }
  for (const key of ['dns', 'tun', 'rule-providers', 'proxy-providers', 'sub-rules', 'hosts']) {
    if (Object.hasOwn(config, key) && !mapping(config[key])) report('error', key, 'Expected a mapping')
  }
}

function groupMembers(g: Mapping, path: string, providers: Mapping, known: Set<string>, report: Report) {
  const dynamic = g['include-all'] || g['include-all-proxies'] || g['include-all-providers'] || g.filter
  if (!strings(g.proxies).length && !strings(g.use).length && !dynamic) report('warning', path, 'No explicit or dynamic group members')
  for (const name of strings(g.use)) {
    if (!Object.hasOwn(providers, name)) report('error', path, 'Unknown proxy provider: ' + name)
  }
  for (const name of strings(g.proxies)) {
    if (name !== 'all' && !known.has(name)) report('warning', path, 'Member may be generated for a client: ' + name)
  }
}

function groupSettings(g: Mapping, path: string, groupNames: Set<string>, noDefault: boolean, report: Report) {
  const type = scalarText(g.type)
  if (!type) report('error', path, 'Missing group type')
  else if (!groupTypes.includes(type)) report('warning', path, 'Group type not covered by this catalog')
  if (!noDefault && ['Proxy', 'Auto'].includes(scalarText(g.name))) report('warning', path, 'S-UI merges this name with a default group; existing default fields take priority')
  if (groupNames.has(scalarText(g['empty-fallback']))) report('error', path, 'Empty fallback cannot be a proxy group')
  if (type === 'relay') report('error', path, 'Relay was removed in the cataloged Mihomo revision; use dialer-proxy')
}

function groups(config: Mapping, noDefault: boolean, report: Report) {
  const list = asList(config['proxy-groups']).map(asMap)
  const groupNames = new Set(list.map(g => scalarText(g.name)))
  const known = new Set(names(config, noDefault)), providers = asMap(config['proxy-providers'])
  const seen = new Set<string>()
  for (const [i, g] of list.entries()) {
    const path = 'proxy-groups[' + i + ']'
    const name = scalarText(g.name)
    if (!name) report('error', path, 'Missing group name')
    else if (seen.has(name)) report('error', path, 'Duplicate group name: ' + name)
    seen.add(name)
    groupMembers(g, path, providers, known, report)
    groupSettings(g, path, groupNames, noDefault, report)
  }
  const edges = new Map(list.map(g => [scalarText(g.name), strings(g.proxies)]))
  for (const cycle of dependencyCycles(edges)) report('error', 'proxy-groups', 'Group dependency cycle: ' + cycle.at(-1))
}

function providers(config: Mapping, report: Report) {
  for (const [name, raw] of Object.entries(asMap(config['rule-providers']))) {
    const p = asMap(raw), path = 'rule-providers.' + name
    if (!['http', 'file', 'inline'].includes(scalarText(p.type))) report('warning', path, 'Missing or unknown provider type')
    if (p.type === 'http' && !p.url) report('error', path, 'HTTP provider requires URL')
    if (p.type === 'file' && !p.path) report('error', path, 'File provider requires path')
    if (p.format === 'mrs' && p.behavior === 'classical') report('error', path, 'MRS does not support classical behavior')
  }
}

function ruleReferences(rule: Rule, config: Mapping, known: Set<string>, path: string, report: Report) {
  if (rule.type === 'RULE-SET' && !Object.hasOwn(asMap(config['rule-providers']), rule.value)) report('error', path, 'Unknown rule provider: ' + rule.value)
  if (rule.type === 'SUB-RULE') {
    if (!Object.hasOwn(asMap(config['sub-rules']), rule.target)) report('error', path, 'Unknown sub-rule: ' + rule.target)
  } else if (rule.target && !known.has(rule.target)) report('warning', path, 'Target may be generated for a client: ' + rule.target)
}

function ruleList(config: Mapping, known: Set<string>, clashMi: boolean, report: Report, list: ReturnType<typeof ruleLists>[number]) {
  let matched = false
  const seen = new Set<string>()
  for (const [i, raw] of list.rules.entries()) {
    const path = list.path.join('.') + '[' + i + ']'
    if (typeof raw !== 'string') { report('error', path, 'Rule must be a string'); continue }
    const rule = parseRule(raw)
    if (!rule.structured) report('warning', path, 'Rule needs raw/core validation')
    if (matched) report('warning', path, 'Rule follows MATCH and can be unreachable')
    if (seen.has(raw)) report('warning', path, 'Duplicate rule')
    seen.add(raw)
    matched ||= rule.structured && rule.type === 'MATCH' && !passTarget(rule.target,config)
    ruleReferences(rule, config, known, path, report)
    if (clashMi && /IP-ASN|PROCESS-/.test(rule.type)) report('warning', path, 'Platform limitation: check Clash Mi, especially iOS')
  }
}
function rules(config: Mapping, noDefault: boolean, clashMi: boolean, report: Report) {
  const known = new Set(names(config,noDefault))
  for (const list of ruleLists(config)) ruleList(config,known,clashMi,report,list)
}

function subRules(config: Mapping, report: Report) {
  const edges = new Map(Object.entries(asMap(config['sub-rules'])).map(([name, list]) => [name,
    strings(list).map(parseRule).filter(r => r.type === 'SUB-RULE').map(r => r.target)]))
  for (const cycle of dependencyCycles(edges)) report('error', 'sub-rules', 'Sub-rule dependency cycle: ' + cycle.at(-1))
}

export function validate(config: Mapping, noDefault: boolean, clashMi = false): Issue[] {
  const issues: Issue[] = []
  const report: Report = (level, path, message) => { issues.push({ level, path, message }) }
  containers(config, report)
  groups(config, noDefault, report)
  providers(config, report)
  rules(config, noDefault, clashMi, report)
  subRules(config, report)
  const dns = asMap(config.dns)
  if (dns['respect-rules'] === true && !strings(dns['proxy-server-nameserver']).length) report('warning', 'dns', 'respect-rules should have proxy-server-nameserver to avoid DNS dependency loops')
  if (clashMi) report('warning', 'client', 'Clash Mi overrides may replace or prepend subscription settings, groups and rules')
  return issues
}
