import { isAlias, isMap, isSeq, parseDocument, type Document } from 'yaml'

export type Key = string | number
export type Path = Key[]
export type Value = null | boolean | number | string | Value[] | Mapping
export interface Mapping {
  [key: string]: Value
}

export const ruleTypes = [
  'DOMAIN',
  'DOMAIN-SUFFIX',
  'DOMAIN-KEYWORD',
  'DOMAIN-REGEX',
  'DOMAIN-WILDCARD',
  'GEOSITE',
  'IP-CIDR',
  'IP-CIDR6',
  'IP-SUFFIX',
  'IP-ASN',
  'GEOIP',
  'SRC-IP-CIDR',
  'SRC-IP-SUFFIX',
  'SRC-IP-ASN',
  'SRC-GEOIP',
  'SRC-PORT',
  'DST-PORT',
  'IN-PORT',
  'DSCP',
  'PROCESS-NAME',
  'PROCESS-PATH',
  'PROCESS-NAME-REGEX',
  'PROCESS-PATH-REGEX',
  'PROCESS-NAME-WILDCARD',
  'PROCESS-PATH-WILDCARD',
  'NETWORK',
  'UID',
  'IN-TYPE',
  'IN-USER',
  'IN-NAME',
  'REMATCH-NAME',
  'RULE-SET',
  'AND',
  'OR',
  'NOT',
  'SUB-RULE',
  'MATCH',
]
export const builtins = [
  'DIRECT',
  'REJECT',
  'REJECT-DROP',
  'PASS',
  'PASS-RULE',
  'COMPATIBLE',
  'GLOBAL',
]
export const groupTypes = ['select', 'url-test', 'fallback', 'load-balance']
const blocked = new Set(['__proto__', 'prototype', 'constructor'])
const unsafePath = (path: Path) => path.some((x) => typeof x === 'string' && blocked.has(x))
export function mapping(value: unknown): value is Mapping {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function asMap(value: unknown): Mapping {
  return mapping(value) ? value : {}
}
export function asList(value: unknown): Value[] {
  return Array.isArray(value) ? value : []
}
export function strings(value: unknown): string[] {
  return asList(value).filter((x): x is string => typeof x === 'string')
}

export function readDocument(source: string): Document {
  const doc = parseDocument(source.trim() === '' ? '{}' : source, {
    merge: true,
    uniqueKeys: true,
    strict: true,
  })
  if (doc.errors.length) throw new Error(doc.errors[0]?.message ?? 'Invalid YAML')
  if (!isMap(doc.contents)) throw new Error('Expected one YAML mapping')
  // Resolve aliases with a bounded expansion before allowing visual edits.
  const expanded = doc.toJS({ maxAliasCount: 100 })
  // Cyclic aliases and excessive nesting cannot be safely represented by the recursive form.
  const active = new Set<object>()
  let count = 0
  function inspect(value: unknown, depth: number) {
    if (++count > 150000 || depth > 80) throw new Error('YAML exceeds visual editor limits')
    if (
      typeof value === 'number' &&
      (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))
    )
      throw new Error('Number exceeds visual editor precision; use raw YAML')
    if (typeof value !== 'object' || value === null) return
    if (active.has(value)) throw new Error('Recursive YAML alias; use raw YAML')
    active.add(value)
    for (const child of Object.values(value)) inspect(child, depth + 1)
    active.delete(value)
  }
  inspect(expanded, 0)
  return doc
}
export function readConfig(source: string): Mapping {
  return asMap(readDocument(source).toJS({ maxAliasCount: 100 }))
}
export function getValue(source: Mapping, path: Path): Value | undefined {
  let value: Value | undefined = source
  for (const key of path) {
    if (Array.isArray(value) && typeof key === 'number') value = value[key]
    else if (mapping(value) && typeof key === 'string' && Object.hasOwn(value, key))
      value = value[key]
    else return undefined
  }
  return value
}
export function edit(source: string, operation: (doc: Document) => void): string {
  const doc = readDocument(source)
  operation(doc)
  const result = doc.toString({ lineWidth: 0 })
  readDocument(result)
  return result
}
export function checkEditablePath(doc: Document, path: Path) {
  checkPath(path)
  for (let i = 1; i <= path.length; i++) {
    const prefix = path.slice(0, i)
    if (isAlias(doc.getIn(prefix, true)))
      throw new Error('Alias-backed field: edit its anchor or use raw YAML')
    if (
      !doc.hasIn(prefix) &&
      getValue(asMap(doc.toJS({ maxAliasCount: 100 })), prefix) !== undefined
    )
      throw new Error('Merged field: edit its source or use raw YAML')
  }
}
function checkPath(path: Path) {
  if (!path.length || unsafePath(path)) throw new Error('Unsupported or unsafe path')
}
export function setValue(source: string, path: Path, value: Value): string {
  checkPath(path)
  if (JSON.stringify(getValue(readConfig(source), path)) === JSON.stringify(value)) return source
  return edit(source, (doc) => {
    checkEditablePath(doc, path)
    doc.setIn(path, value)
  })
}
export function deleteValue(source: string, path: Path): string {
  checkPath(path)
  if (getValue(readConfig(source), path) === undefined) return source
  return edit(source, (doc) => {
    checkEditablePath(doc, path)
    if (!doc.deleteIn(path)) throw new Error('Unable to remove the selected value')
  })
}
export function moveValue(source: string, path: Path, from: number, to: number): string {
  checkPath(path)
  if (from === to) return source
  return edit(source, (doc) => {
    checkEditablePath(doc, path)
    const seq = doc.getIn(path, true)
    if (!isSeq(seq) || from < 0 || to < 0 || from >= seq.items.length || to >= seq.items.length)
      throw new Error('Invalid position')
    const item = seq.items.splice(from, 1)[0]
    seq.items.splice(to, 0, item)
  })
}
export interface Rule {
  type: string
  value: string
  target: string
  options: string[]
  raw: string
  structured: boolean
}
export function parseRule(raw: string): Rule {
  const parts = raw.split(',').map((x) => x.trim())
  const type = (parts[0] ?? '').toUpperCase()
  const match = type === 'MATCH'
  // Mihomo uses the final comma for regex/logical rules; regex quantifiers
  // such as {1,2} are part of the payload, not options.
  const lastTarget = [
    'AND',
    'OR',
    'NOT',
    'SUB-RULE',
    'DOMAIN-REGEX',
    'PROCESS-NAME-REGEX',
    'PROCESS-PATH-REGEX',
  ].includes(type)
  const firstComma = raw.indexOf(','),
    lastComma = raw.lastIndexOf(',')
  const value = match
    ? ''
    : lastTarget && lastComma > firstComma
      ? raw.slice(firstComma + 1, lastComma).trim()
      : (parts[1] ?? '')
  const target =
    lastTarget && lastComma > firstComma
      ? raw.slice(lastComma + 1).trim()
      : (parts[match ? 1 : 2] ?? '')
  const options = lastTarget ? [] : parts.slice(match ? 2 : 3)
  const logicalOK = structuredCondition(type, value)
  const structured =
    ruleTypes.includes(type) &&
    !!target &&
    (match || !!value) &&
    logicalOK &&
    options.every((x) => ['no-resolve', 'src'].includes(x.toLowerCase()))
  return { type, value, target, options, raw, structured }
}
function structuredCondition(type: string, value: string): boolean {
  if (logicalTypes.includes(type)) return !!parseChildren(value)
  if (type === 'SUB-RULE') return !!parseCondition(value)
  return true
}
export function formatRule(rule: Pick<Rule, 'type' | 'value' | 'target' | 'options'>): string {
  if (!rule.type.trim() || !rule.target.trim() || (rule.type !== 'MATCH' && !rule.value.trim()))
    throw new Error('Rule requires a condition and target')
  return [
    rule.type.trim(),
    ...(rule.type === 'MATCH' ? [] : [rule.value.trim()]),
    rule.target.trim(),
    ...rule.options,
  ].join(',')
}
export interface Condition {
  type: string
  value: string
  children: Condition[]
}
export const logicalTypes = ['AND', 'OR', 'NOT']
export function parseCondition(text: string, depth = 0): Condition | undefined {
  if (depth > 64 || !text.startsWith('(') || !text.endsWith(')')) return undefined
  const inner = text.slice(1, -1),
    comma = inner.indexOf(',')
  if (comma < 0) return undefined
  const type = inner.slice(0, comma).trim().toUpperCase(),
    value = inner.slice(comma + 1).trim()
  if (!type) return undefined
  if (!logicalTypes.includes(type)) return { type, value, children: [] }
  const children = parseChildren(value, depth + 1)
  return children ? { type, value: '', children } : undefined
}
export function parseChildren(text: string, depth = 0): Condition[] | undefined {
  if (depth > 64 || !text.startsWith('(') || !text.endsWith(')')) return undefined
  // Mihomo counts raw parentheses, even within escaped regex characters
  // or character classes. Require explicit separators to prevent loss of
  // malformed or ignored text when editing a compound rule.
  const list: Condition[] = []
  const inner = text.slice(1, -1)
  let pos = 0
  while (pos < inner.length) {
    while (/\s/.test(inner[pos] ?? '') && pos < inner.length) pos++
    if (inner[pos] !== '(') return undefined
    const start = pos
    let nesting = 0
    do {
      const ch = inner[pos++]
      if (ch === '(') nesting++
      else if (ch === ')') nesting--
      if (pos > inner.length) return undefined
    } while (nesting > 0)
    const condition = parseCondition(inner.slice(start, pos), depth)
    if (!condition) return undefined
    list.push(condition)
    while (pos < inner.length && /\s/.test(inner[pos]!)) pos++
    if (pos === inner.length) break
    if (inner[pos++] !== ',' || pos === inner.length) return undefined
  }
  return list.length ? list : undefined
}
export function formatCondition(c: Condition): string {
  return (
    '(' +
    c.type +
    ',' +
    (logicalTypes.includes(c.type) ? formatChildren(c.children) : c.value) +
    ')'
  )
}
export function formatChildren(children: Condition[]): string {
  return '(' + children.map(formatCondition).join(',') + ')'
}
export function ruleLists(config: Mapping): { path: Path; rules: Value[] }[] {
  return [
    { path: ['rules'], rules: asList(config.rules) },
    ...Object.entries(asMap(config['sub-rules'])).map(([key, v]) => ({
      path: ['sub-rules', key],
      rules: asList(v),
    })),
  ]
}
export function names(config: Mapping, noDefault: boolean) {
  const groups = asList(config['proxy-groups']).map(asMap)
  const proxies = asList(config.proxies).map(asMap)
  const known = [...builtins, ...groups.map((x) => x.name), ...proxies.map((x) => x.name)]
  if (!noDefault) known.push('Proxy', 'Auto')
  return [...new Set(known.filter((x): x is string => typeof x === 'string' && !!x))]
}
