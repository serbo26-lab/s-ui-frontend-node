import {
  parseRule,
  parseChildren,
  parseCondition,
  logicalTypes,
  type Mapping,
  type Rule,
  type Value,
  type Condition,
} from './model'
import { leafParts } from './logical'
import { passTarget } from './ruleTargets'
import { portParts, validLeaf } from './ruleValidation'

type Range = [number, number]
type Prefix = { bits: number; length: number; value: bigint }
type Expr = {
  type: string
  value: string
  options: string[]
  children: Expr[]
  ranges?: Range[]
  prefix?: Prefix
  key: string
}
function portRanges(value: string): Range[] | undefined {
  const ranges: Range[] = []
  for (const part of portParts(value)) {
    const m = /^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/.exec(part.trim())
    if (!m) return
    const a = Number(m[1]),
      b = Number(m[2] ?? m[1])
    if (a > 65535 || b > 65535) return
    ranges.push([Math.min(a, b), Math.max(a, b)])
  }
  ranges.sort((a, b) => a[0] - b[0])
  const merged: Range[] = []
  for (const range of ranges) {
    const last = merged.at(-1)
    if (last && range[0] <= last[1] + 1) last[1] = Math.max(last[1], range[1])
    else merged.push(range)
  }
  return merged
}
function ipPrefix(value: string): Prefix | undefined {
  const [address = '', lengthText = ''] = value.split('/')
  if (!/^\d+$/.test(lengthText)) return
  const length = Number(lengthText)
  if (!address.includes(':')) {
    const parts = address.split('.')
    if (
      parts.length !== 4 ||
      !parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) <= 255) ||
      length > 32
    )
      return
    return { bits: 32, length, value: parts.reduce((n, p) => (n << 8n) + BigInt(p), 0n) }
  }
  if (length > 128) return
  try {
    // URL validates IPv6 and canonicalizes IPv4 tails; no network request.
    const ip = new URL('https://[' + address + ']/').hostname.slice(1, -1)
    // Mapped IPv4 semantics depend on core address normalization.
    if (ip.startsWith('::ffff:')) return
    const chunks = ip.split('::')
    if (chunks.length > 2) return
    const left = chunks[0]?.split(':').filter(Boolean) ?? [],
      right = chunks[1]?.split(':').filter(Boolean) ?? []
    const parts =
      chunks.length === 2
        ? [...left, ...new Array<string>(8 - left.length - right.length).fill('0'), ...right]
        : left
    if (parts.length !== 8) return
    return { bits: 128, length, value: parts.reduce((n, p) => (n << 16n) + BigInt('0x' + p), 0n) }
  } catch {
    return
  }
}
function expression(type: string, value: string, options: string[], children: Expr[] = []): Expr {
  const normalized = ['DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'NETWORK'].includes(type)
    ? value.toLowerCase()
    : value
  const src = options.includes('src')
  const ip = ['IP-CIDR', 'IP-CIDR6', 'SRC-IP-CIDR'].includes(type)
  let kind = type
  if (ip) kind = src || type === 'SRC-IP-CIDR' ? 'SRC-IP-CIDR' : 'IP-CIDR'
  let params = [...options].sort((a, b) => a.localeCompare(b, 'en'))
  if (ip)
    params =
      kind === 'SRC-IP-CIDR'
        ? []
        : options.filter((x) => x !== 'src').sort((a, b) => a.localeCompare(b, 'en'))
  const result: Expr = {
    type: kind,
    value: normalized,
    options: params,
    children,
    key: JSON.stringify([kind, normalized, params]),
  }
  if (ip) result.prefix = ipPrefix(value)
  if (['DST-PORT', 'SRC-PORT', 'IN-PORT'].includes(type)) result.ranges = portRanges(value)
  return result
}
function fromCondition(c: Condition): Expr | undefined {
  if (logicalTypes.includes(c.type)) {
    const children = c.children.map(fromCondition)
    if (children.some((x) => !x) || !children.length || (c.type === 'NOT' && children.length !== 1))
      return
    return expression(c.type, '', [], children as Expr[])
  }
  const p = leafParts(c)
  if (!validLeaf(c.type, p.value, p.options) || ['MATCH', 'SUB-RULE'].includes(c.type)) return
  return expression(c.type, p.value, p.options)
}
function fromRule(r: Rule): Expr | undefined {
  if (!r.structured) return
  if (r.type === 'SUB-RULE') {
    const c = parseCondition(r.value)
    return c ? fromCondition(c) : undefined
  }
  if (logicalTypes.includes(r.type)) {
    const children = parseChildren(r.value)?.map(fromCondition)
    if (
      !children?.length ||
      children.some((x) => !x) ||
      (r.type === 'NOT' && children.length !== 1)
    )
      return
    return expression(r.type, '', [], children as Expr[])
  }
  if (r.type === 'MATCH') return r.options.length ? undefined : expression('MATCH', '', [])
  if (!validLeaf(r.type, r.value, r.options)) return
  return expression(r.type, r.value, r.options)
}
// Sufficient implication only: a covers b means every match of b matches a.
// No regex evaluation, external rule-set loading or assumptions about geodata.
function logicalCoverage(a: Expr, b: Expr, budget: { n: number }): boolean | undefined {
  if (b.type === 'OR') return b.children.every((c) => covers(a, c, budget))
  if (a.type === 'AND') return a.children.every((c) => covers(c, b, budget))
  if (a.type === 'OR') return a.children.some((c) => covers(c, b, budget))
  if (b.type === 'AND') return b.children.some((c) => covers(a, c, budget))
  if (a.type === 'NOT' && b.type === 'NOT') return covers(b.children[0]!, a.children[0]!, budget)
}
function covers(a: Expr, b: Expr, budget: { n: number }): boolean {
  if (--budget.n < 0) return false
  if (a.type === 'MATCH' || (!a.children.length && !b.children.length && a.key === b.key))
    return true
  const logical = logicalCoverage(a, b, budget)
  if (logical !== undefined) return logical
  if (a.type === 'DOMAIN-SUFFIX' && ['DOMAIN', 'DOMAIN-SUFFIX'].includes(b.type))
    return b.value === a.value || b.value.endsWith('.' + a.value)
  if (a.type === 'DOMAIN-KEYWORD' && ['DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD'].includes(b.type))
    return b.value.includes(a.value)
  if (
    a.type !== b.type ||
    a.options.length !== b.options.length ||
    a.options.some((o, i) => o !== b.options[i])
  )
    return false
  if (a.prefix && b.prefix) {
    const x = a.prefix,
      y = b.prefix
    if (x.bits !== y.bits || x.length > y.length) return false
    const shift = BigInt(x.bits - x.length)
    return x.value >> shift === y.value >> shift
  }
  if (a.ranges && b.ranges)
    return b.ranges.every(([lo, hi]) => a.ranges!.some(([l, h]) => l <= lo && h >= hi))
  return false
}
export interface OrderRule {
  rule: Rule
  expr?: Expr
  terminal: boolean
}
export function compileOrder(raw: Value, config: Mapping): OrderRule | undefined {
  if (typeof raw !== 'string') return
  const rule = parseRule(raw)
  const expr = fromRule(rule)
  return {
    rule,
    expr,
    terminal:
      !!expr &&
      rule.type !== 'SUB-RULE' &&
      rule.target !== 'PASS-RULE' &&
      !passTarget(rule.target, config),
  }
}
export function coversRule(a: OrderRule | undefined, b: OrderRule | undefined): boolean {
  return !!(a?.terminal && a.expr && b?.expr && covers(a.expr, b.expr, { n: 2048 }))
}
export function coveringIndex(
  earlier: (OrderRule | undefined)[],
  current: OrderRule | undefined,
): number {
  if (!current?.expr) return -1
  return earlier.findIndex((a) => coversRule(a, current))
}
// Fast path for the common large domain-only lists. Exact and suffix
// matches use indexed lookups; complex earlier conditions are considered too.
export class OrderIndex {
  private readonly entries: (OrderRule | undefined)[] = []
  private readonly domains = new Map<string, number>()
  private readonly suffixes = new Map<string, number>()
  private readonly complex: number[] = []
  private match = -1
  find(current: OrderRule | undefined): number {
    const c = current?.expr
    if (!c) return -1
    if (!['DOMAIN', 'DOMAIN-SUFFIX'].includes(c.type)) return coveringIndex(this.entries, current)
    let hit = this.match
    const take = (i: number | undefined) => {
      if (i !== undefined && i >= 0 && (hit < 0 || i < hit)) hit = i
    }
    if (c.type === 'DOMAIN') take(this.domains.get(c.value))
    const labels = c.value.split('.')
    for (let i = 0; i < labels.length; i++) take(this.suffixes.get(labels.slice(i).join('.')))
    for (const i of this.complex) {
      if (hit >= 0 && i >= hit) break
      if (coversRule(this.entries[i], current)) {
        take(i)
        break
      }
    }
    return hit
  }
  add(rule: OrderRule | undefined) {
    const i = this.entries.length
    this.entries.push(rule)
    const e = rule?.expr
    if (!rule?.terminal || !e) return
    if (e.type === 'MATCH') {
      if (this.match < 0) this.match = i
      return
    }
    if (e.type === 'DOMAIN') {
      if (!this.domains.has(e.value)) this.domains.set(e.value, i)
      return
    }
    if (e.type === 'DOMAIN-SUFFIX') {
      if (!this.suffixes.has(e.value)) this.suffixes.set(e.value, i)
      return
    }
    if (e.type === 'DOMAIN-KEYWORD' || logicalTypes.includes(e.type)) this.complex.push(i)
  }
}
function newShadow(
  rest: Value[],
  originalIndex: number,
  position: number,
  candidate: OrderRule,
  old: OrderRule | undefined,
  config: Mapping,
): number {
  for (let i = position - 1; i < rest.length; i++) {
    const later = compileOrder(rest[i]!, config)
    const oldIndex = i >= originalIndex && originalIndex >= 0 ? i + 1 : i
    if (
      coversRule(candidate, later) &&
      !(originalIndex >= 0 && oldIndex > originalIndex && coversRule(old, later)) &&
      later?.rule.target !== candidate.rule.target
    ) {
      return i + 1
    }
  }
  return -1
}
export function orderAdvice(
  items: Value[],
  originalIndex: number,
  position: number,
  raw: string,
  config: Mapping,
): { cover: number; shadow: number } | undefined {
  if (
    !Number.isInteger(position) ||
    position < 1 ||
    position > items.length + (originalIndex < 0 ? 1 : 0)
  )
    return
  const rest = items.filter((_, i) => i !== originalIndex)
  const candidate = compileOrder(raw, config)
  if (!candidate?.expr) return
  const before = rest.slice(0, position - 1).map((v) => compileOrder(v, config))
  const cover = coveringIndex(before, candidate)
  // If inserting a broader condition, warn about the first later rule newly
  // covered by this candidate. Ignore rules already covered before the edit.
  const old = originalIndex >= 0 ? compileOrder(items[originalIndex]!, config) : undefined
  const shadow = candidate.terminal
    ? newShadow(rest, originalIndex, position, candidate, old, config)
    : -1
  return { cover: cover < 0 ? -1 : cover + 1, shadow: shadow < 0 ? -1 : shadow + 1 }
}
