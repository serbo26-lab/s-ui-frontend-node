import { parseDocument, isMap, isSeq, isAlias, isPair, isScalar, visit } from 'yaml'
import { parseRule, mapping, type Mapping, type Rule, type Value } from './model'

function checkValue(value: Value, depth = 0) {
  if (depth > 64) throw new Error('YAML exceeds visual editor limits')
  if (
    typeof value === 'number' &&
    (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))
  )
    throw new Error('Invalid numeric value')
  if (value && typeof value === 'object') {
    if (!Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype)
      throw new Error('Unsupported YAML value')
    for (const [key, child] of Object.entries(value)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key))
        throw new Error('Unsupported key')
      checkValue(child, depth + 1)
    }
  }
}
// Scope the mini editor to one item. Anchors, aliases and comments belong
// to the full YAML editor; the visual form edits values, not the document AST.
function singleDocument(text: string) {
  const doc = parseDocument(text, { uniqueKeys: true, strict: true, merge: false })
  if (doc.errors.length || doc.warnings.length) throw new Error('Invalid YAML')
  if (doc.comment || doc.commentBefore) throw new Error('full-editor')
  let count = 0
  visit(doc, (_key, node, path) => {
    if (++count > 30000 || path.length > 80) throw new Error('YAML exceeds visual editor limits')
    if (
      isAlias(node) ||
      (node &&
        typeof node === 'object' &&
        (('anchor' in node && node.anchor) ||
          ('comment' in node && node.comment) ||
          ('commentBefore' in node && node.commentBefore)))
    )
      throw new Error('full-editor')
    if (
      isPair(node) &&
      (!isScalar(node.key) || typeof node.key.value !== 'string' || node.key.value === '<<')
    )
      throw new Error('Unsupported key')
  })
  return doc
}
export function parseMiniGroup(text: string): Mapping {
  if (!text.trim() || text.length > 200000) throw new Error('Invalid group YAML')
  const doc = singleDocument(text)
  let node: unknown = doc.contents
  if (isSeq(node)) {
    if (node.items.length !== 1) throw new Error('Expected exactly one group')
    node = node.items[0]
  }
  if (!isMap(node)) throw new Error('Expected one group mapping')
  const value = doc.toJS({ maxAliasCount: 0 })
  const result = Array.isArray(value) ? value[0] : value
  if (!mapping(result)) throw new Error('Expected one group mapping')
  checkValue(result)
  return result
}
export function parseMiniRule(text: string): Rule {
  const trimmed = text.trim()
  if (!trimmed || trimmed.length > 200000) throw new Error('Invalid rule')
  let raw = trimmed
  if (/^(?:-\s|["'])/.test(trimmed)) {
    const doc = singleDocument(trimmed)
    const value = doc.toJS({ maxAliasCount: 0 })
    if (Array.isArray(value)) {
      if (value.length !== 1 || typeof value[0] !== 'string')
        throw new Error('Expected exactly one rule')
      raw = value[0]
    } else if (typeof value === 'string') raw = value
    else throw new Error('Expected one rule')
  }
  if (/[\r\n]/.test(raw)) throw new Error('Expected one rule')
  const rule = parseRule(raw)
  if (!rule.structured) throw new Error('Invalid rule')
  return rule
}
