import {
  asList,
  asMap,
  mapping,
  names,
  parseRule,
  parseCondition,
  parseChildren,
  logicalTypes,
  ruleLists,
  type Mapping,
  type Path,
  type Condition,
} from './model'
import { dnsIssues } from './dnsModel'
import { groupIssues } from './groupModel'
import { safeSubTarget, canonicalOptions } from './ruleChoices'
import { leafParts, impossibleConditions } from './logical'
import { validLeaf, coreBalanced } from './ruleValidation'
import { OrderIndex, compileOrder } from './ruleOrder'
import type { Term } from './text'
export interface Finding {
  level: 'error' | 'warning'
  path: Path
  term: Term
  detail: string
}
export function checkConfig(config: Mapping, noDefault: boolean, supportAll: boolean): Finding[] {
  const out: Finding[] = []
  const add = (level: Finding['level'], path: Path, term: Term, detail = '') =>
    out.push({ level, path, term, detail })
  if (config.mode === 'global' || config.mode === 'direct')
    add('warning', ['rules'], 'inactiveRules', String(config.mode))
  if (Object.hasOwn(config, 'dns')) {
    if (!mapping(config.dns)) add('error', ['dns'], 'invalidDnsField', 'dns')
    else
      for (const issue of dnsIssues(config.dns, config))
        add(issue.level, ['dns'], issue.term, issue.detail)
  }
  const known = new Set(names(config, noDefault))
  const groups = asList(config['proxy-groups'])
  for (const [i, value] of groups.entries()) {
    const p: Path = ['proxy-groups', i]
    if (!mapping(value)) {
      add('error', p, 'missingName')
      continue
    }
    for (const issue of groupIssues(config, i, value, noDefault, supportAll))
      add(issue.level, p, issue.term, issue.detail)
  }
  for (const key of ['rules', 'proxy-groups'])
    if (Object.hasOwn(config, key) && !Array.isArray(config[key]))
      add('error', [key], 'missingList')
  for (const list of ruleLists(config)) {
    if (list.path.length > 1 && !Array.isArray(asMap(config['sub-rules'])[String(list.path[1])]))
      add('error', list.path, 'missingList')
    const rawSeen = new Map<string, number>(),
      order = new OrderIndex()
    let hasMatch = false
    for (const [i, raw] of list.rules.entries()) {
      const p = [...list.path, i]
      if (typeof raw !== 'string') {
        add('error', p, 'badRule')
        order.add(undefined)
        continue
      }
      const r = parseRule(raw)
      const prev = rawSeen.get(raw)
      if (prev !== undefined) add('warning', p, 'duplicateRule', String(prev + 1))
      else rawSeen.set(raw, i)
      if (!r.structured) {
        add('warning', p, 'badRule')
        order.add(undefined)
        continue
      }
      if (r.type === 'MATCH') hasMatch = true
      const inspectLeaf = (type: string, value: string, options: string[], nested: boolean) => {
        if (type === 'RULE-SET' && !Object.hasOwn(asMap(config['rule-providers']), value))
          add('error', p, 'missingProvider', value)
        else if (
          !validLeaf(type, value, canonicalOptions(options), config) ||
          (nested && !coreBalanced([value, ...options].join(',')))
        )
          add('error', p, 'invalidValue', ': ' + type + ', ' + value)
        if (JSON.stringify(options) !== JSON.stringify(canonicalOptions(options)))
          add('warning', p, 'redundantParams', ': ' + options.join(', '))
      }
      const inspect = (type: string, children: Condition[]) => {
        if (!children.length || (['NOT', 'SUB-RULE'].includes(type) && children.length !== 1))
          add('error', p, 'invalidCondition', ': ' + type)
        for (const c of children) {
          if (logicalTypes.includes(c.type)) inspect(c.type, c.children)
          else if (['MATCH', 'SUB-RULE'].includes(c.type))
            add('error', p, 'invalidCondition', ': ' + c.type)
          else {
            const v = leafParts(c)
            inspectLeaf(c.type, v.value, v.options, true)
          }
        }
      }
      if (logicalTypes.includes(r.type) || r.type === 'SUB-RULE') {
        const c = r.type === 'SUB-RULE' ? parseCondition(r.value) : undefined
        const children = r.type === 'SUB-RULE' ? (c ? [c] : []) : (parseChildren(r.value) ?? [])
        inspect(r.type, children)
        if (impossibleConditions(r.type, children)) add('error', p, 'contradiction')
      } else if (r.type !== 'MATCH') inspectLeaf(r.type, r.value, r.options, false)
      else if (r.options.length) add('warning', p, 'redundantParams', ': ' + r.options.join(', '))
      if (r.type === 'SUB-RULE') {
        if (!Object.hasOwn(asMap(config['sub-rules']), r.target))
          add('error', p, 'missingSub', r.target)
        else if (!safeSubTarget(config, p, r.target)) add('error', p, 'subCycle', r.target)
      } else if (!known.has(r.target)) add('warning', p, 'dynamicReference', r.target)
      const compiled = compileOrder(raw, config)
      const earlier = order.find(compiled)
      if (earlier >= 0 && prev === undefined) add('warning', p, 'covered', String(earlier + 1))
      order.add(compiled)
    }
    if (list.path.length === 1 && list.rules.length && !hasMatch)
      add('warning', list.path, 'noMatch')
  }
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
    const scope =
      f.path[0] === 'proxy-groups' && mapping(v) ? v.name : f.path[0] === 'dns' ? 'dns' : v
    return JSON.stringify([f.term, f.detail, scope])
  }
  const counts = new Map<string, number>()
  for (const f of checkConfig(before, noDefault, supportAll).filter((f) => f.level === 'error')) {
    const k = identity(f, before)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const errors = checkConfig(after, noDefault, supportAll).filter(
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
  for (const f of checkConfig(after, noDefault, supportAll)) {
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
