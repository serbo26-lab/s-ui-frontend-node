import { asList, asMap, parseRule, parseCondition, parseChildren, logicalTypes, type Mapping, type Rule } from './model'
import { matchCondition, type Packet } from './conditions'
import type { Truth } from './address'
import { passTarget } from './ruleTargets'

export interface Trace { status: 'match' | 'unknown' | 'none'; index?: number; raw?: string; target?: string; list?: string }
const ipTypes = new Set(['IP-CIDR', 'IP-CIDR6', 'SRC-IP-CIDR', 'GEOIP', 'SRC-GEOIP'])

function ruleMatch(rule: Rule, packet: Packet): Truth {
  const children = logicalTypes.includes(rule.type) ? parseChildren(rule.value) : []
  if (!children) return
  if (rule.options.some(x => x !== 'no-resolve' && !(x === 'src' && ipTypes.has(rule.type)))) return
  const value = ipTypes.has(rule.type) ? [rule.value, ...rule.options].join(',') : rule.value
  return matchCondition({ type: rule.type, value, children }, packet)
}

function subRuleMatch(rule: Rule, packet: Packet, sub: Mapping, visit: (name: string) => Trace, row: Omit<Trace, 'status'>): Trace | undefined {
  const condition = parseCondition(rule.value)
  const result = condition ? matchCondition(condition, packet) : undefined
  if (result === undefined) return { status: 'unknown', ...row }
  if (!result) return
  if (!Object.hasOwn(sub, rule.target)) return { status: 'unknown', ...row }
  const child = visit(rule.target)
  if (child.status !== 'none') return child
}

function visitRules(values: unknown[], packet: Packet, sub: Mapping, visit: (name: string) => Trace, list: string, config: Mapping): Trace {
  for (const [index, raw] of values.entries()) {
    const row = { index, list }
    if (typeof raw !== 'string') return { status: 'unknown', ...row }
    const rule = parseRule(raw), location = { ...row, raw }
    if (!rule.structured) return { status: 'unknown', ...location }
    if (rule.type === 'SUB-RULE') {
      const result = subRuleMatch(rule, packet, sub, visit, location)
      if (result) return result
      continue
    }
    const match = ruleMatch(rule, packet)
    if (match === undefined) return { status: 'unknown', ...location }
    if (match && !passTarget(rule.target,config)) return { status: 'match', ...location, target: rule.target }
  }
  return { status: 'none' }
}

export function simulatePacket(config: Mapping, packet: Packet): Trace {
  const sub = asMap(config['sub-rules']), active = new Set<string>()
  function visit(list: string): Trace {
    if (active.has(list) || active.size >= 64) return { status: 'unknown', list }
    active.add(list)
    try { return visitRules(asList(list === '' ? config.rules : sub[list]), packet, sub, visit, list,config) }
    finally { active.delete(list) }
  }
  return visit('')
}
