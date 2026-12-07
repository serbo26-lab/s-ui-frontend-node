import {
  logicalTypes,
  parseChildren,
  formatChildren,
  formatCondition,
  parseCondition,
  ruleTypes,
  type Condition,
  type Rule,
} from './model'
import { canonicalOptions, normalizeOptions, typeChoices } from './ruleChoices'
import { validLeaf, coreBalanced } from './ruleValidation'
import type { Mapping } from './model'

export const isLogical = (type: string) => logicalTypes.includes(type)
export const blankCondition = (): Condition => ({ type: 'DOMAIN-SUFFIX', value: '', children: [] })
export function conditionTypes(config: Mapping, current: string): string[] {
  return typeChoices(config, current).filter((t) => t !== 'MATCH' && t !== 'SUB-RULE')
}
const regexTypes = new Set(['DOMAIN-REGEX', 'PROCESS-NAME-REGEX', 'PROCESS-PATH-REGEX'])
export function leafParts(c: Condition): { value: string; options: string[] } {
  if (regexTypes.has(c.type)) return { value: c.value, options: [] }
  const [value = '', ...options] = c.value.split(',').map((x) => x.trim())
  return { value, options }
}
export function leafValue(c: Condition, value: string, options: string[]): Condition {
  return { ...c, value: [value, ...options].join(',') }
}
export function switchCondition(c: Condition, type: string): Condition {
  if (c.type === type) return c
  if (isLogical(type)) {
    // Negating several conditions wraps the original expression, rather than dropping conditions.
    const children = isLogical(c.type) && c.type !== 'NOT' && type !== 'NOT' ? c.children : [c]
    return { type, value: '', children }
  }
  // Selecting a non-logical type explicitly replaces the expression.
  const leaf = isLogical(c.type)
    ? c.children.length === 1 && !isLogical(c.children[0]!.type)
      ? c.children[0]
      : undefined
    : c
  const p = leaf ? leafParts(leaf) : { value: '', options: [] }
  return {
    type,
    value: [
      type === 'NETWORK' && !['tcp', 'udp'].includes(p.value) ? '' : p.value,
      ...normalizeOptions(type, p.options, undefined, p.value),
    ].join(','),
    children: [],
  }
}
export function logicalRuleCondition(rule: Rule): Condition {
  return isLogical(rule.type)
    ? { type: rule.type, value: '', children: parseChildren(rule.value) ?? [] }
    : { type: rule.type, value: [rule.value, ...rule.options].join(','), children: [] }
}
export function toLogical(rule: Rule, type: string): string {
  if (isLogical(rule.type) && rule.type === type) return rule.value
  if (rule.type === 'MATCH') return formatChildren([blankCondition()])
  if (rule.type === 'SUB-RULE')
    return formatChildren(parseChildren('(' + rule.value + ')') ?? [blankCondition()])
  return formatChildren(switchCondition(logicalRuleCondition(rule), type).children)
}
export function fromLogical(rule: Rule, type: string): { value: string; options: string[] } {
  return leafParts(switchCondition(logicalRuleCondition(rule), type))
}
export function validConditions(
  type: string,
  children: Condition[],
  depth = 0,
  config?: Mapping,
): boolean {
  if (
    depth > 64 ||
    children.length === 0 ||
    (['NOT', 'SUB-RULE'].includes(type) && children.length !== 1)
  )
    return false
  return children.every((c) => {
    if (isLogical(c.type)) return validConditions(c.type, c.children, depth + 1, config)
    if (!ruleTypes.includes(c.type) || ['MATCH', 'SUB-RULE'].includes(c.type) || c.children.length)
      return false
    const p = leafParts(c)
    return coreBalanced(c.value) && validLeaf(c.type, p.value, p.options, config)
  })
}

export function normalizeCondition(c: Condition): Condition {
  if (isLogical(c.type)) return { ...c, children: c.children.map(normalizeCondition) }
  const p = leafParts(c),
    options = canonicalOptions(p.options)
  return JSON.stringify(options) === JSON.stringify(p.options) ? c : leafValue(c, p.value, options)
}
export function canonicalRule(r: Rule): Rule {
  if (isLogical(r.type)) {
    const nodes = parseChildren(r.value)
    if (nodes) {
      const normalized = nodes.map(normalizeCondition)
      if (JSON.stringify(nodes) !== JSON.stringify(normalized))
        return { ...r, value: formatChildren(normalized) }
    }
  } else if (r.type === 'SUB-RULE') {
    const node = parseCondition(r.value)
    if (node) {
      const normalized = normalizeCondition(node)
      if (JSON.stringify(node) !== JSON.stringify(normalized))
        return { ...r, value: formatCondition(normalized) }
    }
  }
  return { ...r, options: canonicalOptions(r.options) }
}
// Only prove contradictions within conjunctions. No inference about geo data,
// remote providers, regex or the runtime-selected proxy.
export function impossibleConditions(type: string, children: Condition[]): boolean {
  if (type === 'SUB-RULE')
    return (
      children.length === 1 &&
      isLogical(children[0]!.type) &&
      impossibleConditions(children[0]!.type, children[0]!.children)
    )
  if (type === 'OR')
    return (
      children.length > 0 &&
      children.every((c) => isLogical(c.type) && impossibleConditions(c.type, c.children))
    )
  if (type !== 'AND') return false
  const flat: Condition[] = []
  const collect = (c: Condition) => {
    if (c.type === 'AND') c.children.forEach(collect)
    else flat.push(c)
  }
  children.forEach(collect)
  if (flat.some((c) => isLogical(c.type) && impossibleConditions(c.type, c.children))) return true
  const networks = new Set<string>(),
    domains = new Set<string>(),
    suffixes = new Set<string>()
  const key = (c: Condition) => formatCondition(c)
  const positive = new Set(flat.filter((c) => c.type !== 'NOT').map(key))
  for (const c of flat) {
    const v = leafParts(c).value.toLowerCase()
    if (c.type === 'NETWORK') networks.add(v)
    if (c.type === 'DOMAIN') domains.add(v)
    if (c.type === 'DOMAIN-SUFFIX') suffixes.add(v)
    if (c.type === 'NOT' && c.children.length === 1 && positive.has(key(c.children[0]!)))
      return true
  }
  if (networks.size > 1 || domains.size > 1) return true
  for (const type of ['DST-PORT', 'SRC-PORT', 'IN-PORT']) {
    let ranges: [number, number][] = [[0, 65535]]
    for (const c of flat.filter((c) => c.type === type)) {
      const v = leafParts(c).value
      if (!validLeaf(type, v, [])) continue
      const next = v.split('/').map((s) => {
        const [a, b] = s.trim().split('-').map(Number)
        return [a!, b ?? a!] as [number, number]
      })
      // Fixed-size port universe, bounded even for pathological lists.
      const allowed = new Uint8Array(65536)
      for (const [a, b] of next) allowed.fill(1, a, b + 1)
      const intersection: [number, number][] = []
      for (const [a, b] of ranges)
        for (let i = a; i <= b; ) {
          if (!allowed[i]) {
            i++
            continue
          }
          const start = i++
          while (i <= b && allowed[i]) i++
          intersection.push([start, i - 1])
        }
      ranges = intersection
      if (!ranges.length) return true
    }
  }
  const matches = (d: string, s: string) => d === s || d.endsWith('.' + s)
  const exact = [...domains][0]
  if (exact && [...suffixes].some((s) => !matches(exact, s))) return true
  const longest = [...suffixes].sort((a, b) => b.length - a.length)[0]
  return !!longest && [...suffixes].some((s) => !matches(longest, s))
}

// Existing platform-specific nested types are preserved; never introduce a
// new unsupported choice via the mini-editor.
export function allowedNestedTypes(
  children: Condition[],
  config: Mapping,
  legacy: Condition[] = [],
): boolean {
  const prior = new Set<string>()
  const collect = (c: Condition) => {
    prior.add(c.type)
    c.children.forEach(collect)
  }
  legacy.forEach(collect)
  return (
    children.every((c) => conditionTypes(config, '').includes(c.type) || prior.has(c.type)) &&
    children.every((c) => allowedNestedTypesInner(c, config, prior))
  )
}
function allowedNestedTypesInner(c: Condition, config: Mapping, prior: Set<string>): boolean {
  return (
    (conditionTypes(config, '').includes(c.type) || prior.has(c.type)) &&
    c.children.every((child) => allowedNestedTypesInner(child, config, prior))
  )
}
