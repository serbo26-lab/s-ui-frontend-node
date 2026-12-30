import {
  asList,
  asMap,
  mapping,
  names,
  parseRule,
  parseCondition,
  parseChildren,
  logicalTypes,
  ruleTypes,
  ruleLists,
  strings,
  type Mapping,
  type Path,
  type Condition,
  type Rule,
} from './model'
import { dnsIssues } from './dnsModel'
import { groupIssues } from './groupModel'
import { providerIssue, ruleSetNames } from './providers'
import { safeSubTarget, canonicalOptions } from './ruleChoices'
import { leafParts, impossibleConditions } from './logical'
import { validLeaf, coreBalanced, hasEmptyPortPart } from './ruleValidation'
import { OrderIndex, compileOrder } from './ruleOrder'
import type { Term } from './text'
export interface Finding {
  level: 'error' | 'warning'
  path: Path
  term: Term
  detail: string
}
type AddFinding = (level: Finding['level'], path: Path, term: Term, detail?: string) => void
interface RuleContext {
  config: Mapping
  known: Set<string>
  add: AddFinding
}
function inspectLeaf(
  type: string,
  value: string,
  options: string[],
  nested: boolean,
  path: Path,
  c: RuleContext,
) {
  if (type === 'UID') c.add('warning', path, 'uidPlatform')
  if (type.startsWith('PROCESS-') && c.config['find-process-mode'] === 'off')
    c.add('warning', path, 'localProcess')
  if (type === 'RULE-SET' && !Object.hasOwn(asMap(c.config['rule-providers']), value))
    c.add('error', path, 'missingProvider', value)
  else if (
    !validLeaf(type, value, canonicalOptions(options), c.config) ||
    (nested && !coreBalanced([value, ...options].join(',')))
  )
    c.add('error', path, 'invalidValue', ': ' + type + ', ' + value)
  else if (hasEmptyPortPart(type, value))
    c.add('warning', path, 'emptyPortPart', ': ' + type + ', ' + value)
  if (JSON.stringify(options) !== JSON.stringify(canonicalOptions(options)))
    c.add('warning', path, 'redundantParams', ': ' + options.join(', '))
}
function inspectConditions(type: string, children: Condition[], path: Path, c: RuleContext) {
  if (!children.length || (['NOT', 'SUB-RULE'].includes(type) && children.length !== 1))
    c.add('error', path, 'invalidCondition', ': ' + type)
  for (const child of children) {
    if (logicalTypes.includes(child.type)) inspectConditions(child.type, child.children, path, c)
    else if (!ruleTypes.includes(child.type) || ['MATCH', 'SUB-RULE'].includes(child.type))
      c.add('error', path, 'invalidCondition', ': ' + child.type)
    else {
      const value = leafParts(child)
      inspectLeaf(child.type, value.value, value.options, true, path, c)
    }
  }
}
function ruleConditions(rule: Rule): Condition[] {
  if (rule.type !== 'SUB-RULE') return parseChildren(rule.value) ?? []
  const value = parseCondition(rule.value)
  return value ? [value] : []
}
function inspectTarget(rule: Rule, path: Path, c: RuleContext) {
  if (rule.type === 'SUB-RULE') {
    if (!Object.hasOwn(asMap(c.config['sub-rules']), rule.target))
      c.add('error', path, 'missingSub', rule.target)
    else if (!safeSubTarget(c.config, path, rule.target))
      c.add('error', path, 'subCycle', rule.target)
    return
  }
  if (rule.target === 'PASS-RULE')
    c.add('warning', path, rule.type === 'MATCH' ? 'passMatch' : 'passFiltered')
  if (!c.known.has(rule.target)) c.add('warning', path, 'dynamicReference', rule.target)
}

function inspectRule(rule: Rule, path: Path, c: RuleContext) {
  if (logicalTypes.includes(rule.type) || rule.type === 'SUB-RULE') {
    const children = ruleConditions(rule)
    inspectConditions(rule.type, children, path, c)
    if (impossibleConditions(rule.type, children)) c.add('error', path, 'contradiction')
  } else if (rule.type !== 'MATCH') inspectLeaf(rule.type, rule.value, rule.options, false, path, c)
  else if (rule.options.length)
    c.add('warning', path, 'redundantParams', ': ' + rule.options.join(', '))
  inspectTarget(rule, path, c)
}
function checkedRule(raw: unknown, path: Path, c: RuleContext): Rule | undefined {
  if (typeof raw !== 'string') {
    c.add('error', path, 'badRule')
    return
  }
  const rule = parseRule(raw)
  if (!rule.structured) {
    c.add('warning', path, 'badRule')
    return
  }
  inspectRule(rule, path, c)
  return rule
}
function checkRuleListShape(list: ReturnType<typeof ruleLists>[number], c: RuleContext) {
  if (list.path.length > 1 && !Array.isArray(asMap(c.config['sub-rules'])[String(list.path[1])]))
    c.add('error', list.path, 'missingList')
}
function checkRuleList(list: ReturnType<typeof ruleLists>[number], c: RuleContext) {
  checkRuleListShape(list, c)
  const seen = new Map<unknown, number>(),
    order = new OrderIndex()
  let hasMatch = false
  for (const [index, raw] of list.rules.entries()) {
    const path = [...list.path, index],
      previous = seen.get(raw)
    if (typeof raw === 'string' && previous !== undefined)
      c.add('warning', path, 'duplicateRule', String(previous + 1))
    else seen.set(raw, index)
    const rule = checkedRule(raw, path, c)
    if (!rule) {
      order.add(undefined)
      continue
    }
    if (rule.type === 'MATCH') hasMatch = true
    const compiled = compileOrder(raw, c.config),
      earlier = order.find(compiled)
    if (earlier >= 0 && previous === undefined)
      c.add('warning', path, 'covered', String(earlier + 1))
    order.add(compiled)
  }
  if (list.path.length === 1 && list.rules.length && !hasMatch)
    c.add('warning', list.path, 'noMatch')
}
function checkConfigDns(config: Mapping, add: AddFinding) {
  if (Object.hasOwn(config, 'dns')) {
    if (!mapping(config.dns)) add('error', ['dns'], 'invalidDnsField', 'dns')
    else
      for (const issue of dnsIssues(config.dns, config))
        add(issue.level, ['dns'], issue.term, issue.detail)
  }
}
function checkGroups(context: RuleContext, noDefault: boolean, supportAll: boolean) {
  const { config, add } = context
  for (const [index, value] of asList(config['proxy-groups']).entries()) {
    const path: Path = ['proxy-groups', index]
    if (!mapping(value)) {
      add('error', path, 'missingName')
      continue
    }
    if (asList(value.proxies).includes('PASS-RULE')) add('warning', path, 'passFiltered')
    const selected = value['default-selected']
    if (typeof selected === 'string' && selected && !context.known.has(selected))
      add('warning', path, 'dynamicReference', 'default-selected · ' + selected)
    for (const issue of groupIssues(config, index, value, noDefault, supportAll))
      add(issue.level, path, issue.term, issue.detail)
  }
}
const snifferFields = {
  'force-domain': 'domain',
  'skip-domain': 'domain',
  'skip-src-address': 'ipcidr',
  'skip-dst-address': 'ipcidr',
}
function checkSniffer({ config, add }: RuleContext) {
  const sniffer = asMap(config.sniffer)
  const providers = asMap(config['rule-providers'])
  for (const [field, expected] of Object.entries(snifferFields)) {
    const references = strings(sniffer[field]).flatMap((entry) => ruleSetNames(entry))
    for (const name of new Set(references)) {
      const { behavior } = asMap(providers[name])
      if (behavior === expected || behavior === 'classical') continue
      const path = ['rule-providers', name, 'behavior']
      const detail = name + ' · sniffer.' + field
      if (!Object.hasOwn(providers, name)) add('error', path, 'missingProvider', detail)
      else add('error', path, 'providerBehavior', ' · ' + detail + ' (' + expected + ' / classical)')
    }
  }
}
function checkRuleProviders({ config, add, known }: RuleContext) {
  const reject = asList(config.rules).some(isRejectMatch)
  for (const [name, provider] of Object.entries(asMap(config['rule-providers']))) {
    const path = ['rule-providers', name]
    const field = providerIssue(provider)
    if (field) add('warning', path, 'invalidValue', ' · ' + field)
    const { type, proxy } = asMap(provider)
    if (type !== 'http') continue
    if (typeof proxy === 'string' && proxy && !known.has(proxy))
      add('warning', path, 'dynamicReference', proxy)
    if (!proxy && reject)
      add('warning', path, 'providerDownload')
  }
}
function isRejectMatch(value: unknown) {
  if (typeof value !== 'string') return false
  const { type, target } = parseRule(value)
  return type === 'MATCH' && (target === 'REJECT' || target === 'REJECT-DROP')
}
export function checkConfig(config: Mapping, noDefault: boolean, supportAll: boolean): Finding[] {
  const out: Finding[] = []
  const add: AddFinding = (level, path, term, detail = '') =>
    out.push({ level, path, term, detail })
  if (config.mode === 'global' || config.mode === 'direct')
    add('warning', ['rules'], 'inactiveRules', config.mode)
  checkConfigDns(config, add)
  const context: RuleContext = { config, known: new Set(names(config, noDefault)), add }
  checkGroups(context, noDefault, supportAll)
  for (const key of ['rules', 'proxy-groups'])
    if (Object.hasOwn(config, key) && !Array.isArray(config[key]))
      add('error', [key], 'missingList')
  checkRuleProviders(context)
  checkSniffer(context)
  for (const list of ruleLists(config)) checkRuleList(list, context)
  return out
}

// Compare semantic error identities (not row indices), so a move or an
// unrelated edit does not block a previously existing configuration.
export function newConfigErrors(
  before: Mapping,
  after: Mapping,
  noDefault: boolean,
  supportAll: boolean,
): Finding[] {
  const identity = (f: Finding, c: Mapping) => {
    let v: unknown = c
    for (const p of f.path) v = (v as Record<string | number, unknown> | undefined)?.[p]
    let scope: unknown = v
    if (f.path[0] === 'dns') scope = 'dns'
    else if (f.path[0] === 'proxy-groups' && mapping(v)) scope = v.name
    return JSON.stringify([f.term, f.detail, scope])
  }
  const counts = new Map<string, number>()
  for (const f of checkConfig(before, noDefault, supportAll).filter((f) => f.level === 'error')) {
    const k = identity(f, before)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const afterFindings = checkConfig(after, noDefault, supportAll)
  const errors = afterFindings.filter(
    (f) =>
      f.level === 'error' &&
      (() => {
        const k = identity(f, after),
          n = counts.get(k) ?? 0
        if (!n) return true
        counts.set(k, n - 1)
        return false
      })(),
  )
  const oldNames = new Set(names(before, noDefault)),
    newNames = new Set(names(after, noDefault))
  const lost = new Set([...oldNames].filter((x) => !newNames.has(x)))
  for (const f of afterFindings) {
    if (f.term === 'dynamicReference' && lost.has(f.detail))
      errors.push({ ...f, level: 'error', term: 'removedReference' })
  }
  for (const [i, g] of asList(after['proxy-groups']).map(asMap).entries()) {
    if (typeof g['default-selected'] === 'string' && lost.has(g['default-selected']))
      errors.push({
        level: 'error',
        path: ['proxy-groups', i],
        term: 'removedReference',
        detail: g['default-selected'],
      })
  }
  return errors
}
