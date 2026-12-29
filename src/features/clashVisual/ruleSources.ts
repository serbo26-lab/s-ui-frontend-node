import { isMap, isSeq, isScalar, isAlias, visit, type Document } from 'yaml'
import {
  type Condition,
  type Mapping,
  type Path,
  type Rule,
  type Value,
  asMap,
  checkEditablePath,
  edit,
  formatChildren,
  formatCondition,
  formatRule,
  logicalTypes,
  mapping,
  parseChildren,
  parseCondition,
  parseRule,
  readConfig,
  ruleLists,
} from './model'
import { updateNode } from './operations'
import { leafParts } from './logical'
import { ruleSetNames } from './providers'

export type SourceKind = 'rule-providers' | 'sub-rules'
export interface SourceAction {
  kind: SourceKind
  original: string
  remove?: boolean
}
export function validSourceName(name: string) {
  return (
    !!name &&
    !/[,\r\n()]/.test(name) &&
    name.trim() === name &&
    !['__proto__', 'prototype', 'constructor'].includes(name)
  )
}

function replaceCondition(c: Condition, previous: string, next: string): boolean {
  if (c.type === 'RULE-SET' && leafParts(c).value === previous) {
    c.value = [next, ...leafParts(c).options].join(',')
    return true
  }
  return c.children.map((child) => replaceCondition(child, previous, next)).includes(true)
}

// Parse the actual rule, so a group, domain or regular expression that happens
// to contain the same text is never renamed.
function replaceReference(rule: Rule, action: SourceAction, name: string) {
  const { original, kind } = action
  if (kind === 'sub-rules') {
    if (rule.type === 'SUB-RULE' && rule.target === original) rule.target = name
    else return false
  } else if (rule.type === 'RULE-SET' && rule.value === original) {
    rule.value = name
  } else if (rule.type === 'SUB-RULE') {
    const condition = parseCondition(rule.value)
    if (!condition || !replaceCondition(condition, original, name)) return false
    rule.value = formatCondition(condition)
  } else if (logicalTypes.includes(rule.type)) {
    const children = parseChildren(rule.value)
    if (!children?.map((c) => replaceCondition(c, original, name)).includes(true)) return false
    rule.value = formatChildren(children)
  } else return false
  return true
}

function outsideRules(value: Value, key: string, action: SourceAction): boolean {
  if (Array.isArray(value)) return value.some((v) => outsideRules(v, key, action))
  if (mapping(value))
    return Object.entries(value).some(
      ([k, v]) => outsideRules(k, '', action) || outsideRules(v, k, action),
    )
  if (typeof value !== 'string') return false
  if (action.kind === 'sub-rules')
    return ['rule', 'target-sub-rule'].includes(key) && value === action.original
  if (key.endsWith('address-set')) return value === action.original
  if (/^\s*rule-set\s*,/i.test(value)) return value.split(',', 2)[1]?.trim() === action.original
  return ruleSetNames(value, key === '').includes(action.original)
}

function updateReferences(doc: Document, config: Mapping, action: SourceAction, name: string) {
  for (const [k, v] of Object.entries(config)) {
    if (k !== 'rules' && k !== 'sub-rules' && outsideRules(v, k, action)) throw new Error('inUse')
  }
  for (const list of ruleLists(config)) {
    for (const [i, raw] of list.rules.entries())
      updateReference(doc, [...list.path, i], raw, action, name)
  }
}

function updateReference(
  doc: Document,
  path: Path,
  raw: Value,
  action: SourceAction,
  name: string,
) {
  if (typeof raw !== 'string' || !raw.includes(action.original)) return
  const rule = parseRule(raw)
  if (!rule.structured) throw new Error('unsafe')
  if (!replaceReference(rule, action, name)) return
  if (action.remove) throw new Error('inUse')
  checkEditablePath(doc, path)
  const scalar = doc.getIn(path, true)
  if (!isScalar(scalar) || scalar.anchor) throw new Error('unsafe')
  scalar.value = formatRule(rule)
}

function updateEntry(doc: Document, path: Path, name: string, remove: boolean) {
  const parent = doc.getIn(path.slice(0, -1), true)
  if (!isMap(parent)) throw new Error('unsafe')
  const key = parent.items.find((pair) => isScalar(pair.key) && pair.key.value === path[1])?.key
  if (!isScalar(key) || key.anchor) throw new Error('unsafe')
  if (!remove) key.value = name
  else if (!doc.deleteIn(path)) throw new Error('unsafe')
}

function checkSourceNode(doc: Document, path: Path) {
  const node = doc.getIn(path, true)
  if (!isMap(node) && !isSeq(node)) throw new Error('unsafe')
  if ((path[0] === 'sub-rules') !== isSeq(node)) throw new Error('unsafe')
  visit(node, (_, child) => {
    if (isAlias(child) || ((isMap(child) || isSeq(child) || isScalar(child)) && child.anchor))
      throw new Error('unsafe')
  })
}

export function changeSource(
  source: string,
  action: SourceAction,
  name: string,
  provider?: Mapping,
) {
  const config = readConfig(source)
  const { kind, original, remove } = action
  const entries = asMap(config[kind])
  if (Object.hasOwn(config, kind) && !mapping(config[kind])) throw new Error('unsafe')
  if (!remove && !validSourceName(name)) throw new Error('sourceName')
  if (!remove && name !== original && Object.hasOwn(entries, name)) throw new Error('duplicateName')
  if (remove && !original) throw new Error('unsafe')
  const path = [kind, original || name]
  if (!remove && kind === 'rule-providers' && !provider) throw new Error('unsafe')
  return edit(source, (doc) => {
    checkEditablePath(doc, path)
    if (!original) {
      doc.setIn(path, doc.createNode(provider ?? []))
      return
    }
    checkSourceNode(doc, path)
    if (remove || name !== original) updateReferences(doc, config, action, name)
    if (!remove && provider) updateNode(doc, path, entries[original], provider)
    if (remove || name !== original) updateEntry(doc, path, name, !!remove)
  })
}
