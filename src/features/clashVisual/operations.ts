import { isSeq, isMap, isScalar, isAlias, visit } from 'yaml'
import {
  asList,
  asMap,
  readConfig,
  getValue,
  parseRule,
  edit,
  checkEditablePath,
  setValue,
  names,
  type Path,
  type Value,
  type Mapping,
} from './model'
export function changeExisting(source: string, path: Path, value: Value): string {
  if (getValue(readConfig(source), path) === undefined) throw new Error('Field does not exist')
  return setValue(source, path, value)
}
// New rules only: preserve the existing sequence and insert before its first MATCH.
export function ruleInsertIndex(items: Value[], type: string): number {
  if (type === 'MATCH') return items.length
  const first = items.findIndex((v) => typeof v === 'string' && parseRule(v).type === 'MATCH')
  return first < 0 ? items.length : first
}
export function insertRule(
  source: string,
  path: Path,
  value: string,
  position?: number,
): { source: string; index: number } {
  if (
    !(path.length === 1 && path[0] === 'rules') &&
    !(path.length === 2 && path[0] === 'sub-rules' && typeof path[1] === 'string')
  )
    throw new Error('Expected a rule list')
  const rule = parseRule(value)
  if (!rule.structured) throw new Error('Invalid rule')
  const existing = getValue(readConfig(source), path)
  if (existing === undefined && path.length !== 1) throw new Error('Rule list does not exist')
  if (existing !== undefined && !Array.isArray(existing))
    throw new Error('Expected a YAML sequence')
  const items = asList(existing)
  if (
    rule.type === 'MATCH' &&
    items.some((v) => typeof v === 'string' && parseRule(v).type === 'MATCH')
  )
    throw new Error('MATCH already exists')
  const index = position === undefined ? ruleInsertIndex(items, rule.type) : position - 1
  if (!Number.isInteger(index) || index < 0 || index > items.length)
    throw new Error('Invalid position')
  const result = edit(source, (doc) => {
    checkEditablePath(doc, path)
    if (existing === undefined) {
      doc.setIn(path, doc.createNode([value]))
      return
    }
    const seq = doc.getIn(path, true)
    if (!isSeq(seq)) throw new Error('Expected a YAML sequence')
    seq.items.splice(index, 0, doc.createNode(value))
  })
  return { source: result, index }
}
// Group edits preserve all untouched YAML nodes, including comments and anchors.
export function saveGroup(source: string, index: number, position: number, group: Mapping): string {
  const config = readConfig(source),
    path: Path = ['proxy-groups']
  const existing = getValue(config, path)
  if (existing !== undefined && !Array.isArray(existing))
    throw new Error('Expected a group sequence')
  const groups = asList(existing),
    adding = index < 0
  if (
    !Number.isSafeInteger(position) ||
    position < 1 ||
    position > groups.length + (adding ? 1 : 0)
  )
    throw new Error('Invalid position')
  if (!adding && index >= groups.length) throw new Error('Invalid group')
  const original = asMap(groups[index])
  if (!adding && position === index + 1 && JSON.stringify(original) === JSON.stringify(group))
    return source
  return edit(source, (doc) => {
    checkEditablePath(doc, path)
    if (existing === undefined) {
      if (!adding) throw new Error('Missing group')
      doc.setIn(path, doc.createNode([group]))
      return
    }
    const seq = doc.getIn(path, true)
    if (!isSeq(seq)) throw new Error('Expected a group sequence')
    if (adding) {
      seq.items.splice(position - 1, 0, doc.createNode(group))
      return
    }
    const full = [...path, index]
    checkEditablePath(doc, full)
    const node = seq.items[index]
    if (!isMap(node)) throw new Error('Invalid group')
    for (const key of new Set([...Object.keys(original), ...Object.keys(group)])) {
      if (JSON.stringify(original[key]) === JSON.stringify(group[key])) continue
      checkEditablePath(doc, [...full, key])
      if (!Object.hasOwn(group, key)) node.delete(key)
      else if (
        (key === 'proxies' || key === 'use') &&
        Array.isArray(group[key]) &&
        isSeq(node.get(key, true))
      ) {
        const old = node.get(key, true)
        if (!isSeq(old)) throw new Error('Invalid sequence')
        const unused = [...old.items]
        old.items = (group[key] as Value[]).map((v) => {
          const i = unused.findIndex((n) => isScalar(n) && n.value === v)
          if (i >= 0) return unused.splice(i, 1)[0]!
          return doc.createNode(v)
        })
      } else if (
        original[key] !== null &&
        group[key] !== null &&
        typeof original[key] === 'object' &&
        typeof group[key] === 'object' &&
        Array.isArray(original[key]) === Array.isArray(group[key])
      ) {
        const update = (path: Path, prev: Value | undefined, next: Value | undefined) => {
          if (JSON.stringify(prev) === JSON.stringify(next)) return
          checkEditablePath(doc, path)
          if (Array.isArray(prev) && Array.isArray(next) && prev.length === next.length) {
            next.forEach((v, i) => update([...path, i], prev[i], v))
            return
          }
          if (
            prev &&
            next &&
            typeof prev === 'object' &&
            typeof next === 'object' &&
            !Array.isArray(prev) &&
            !Array.isArray(next)
          ) {
            for (const k of new Set([...Object.keys(prev), ...Object.keys(next)]))
              update([...path, k], prev[k], next[k])
            return
          }
          if (next === undefined) doc.deleteIn(path)
          else doc.setIn(path, next)
        }
        update([...full, key], original[key], group[key])
      } else doc.setIn([...full, key], group[key])
    }
    if (index !== position - 1) {
      const moved = seq.items.splice(index, 1)[0]
      seq.items.splice(position - 1, 0, moved)
    }
  })
}
export function duplicateEntry(
  source: string,
  path: Path,
  index: number,
  noDefault: boolean,
): string {
  const config = readConfig(source)
  const value = asList(getValue(config, path))[index]
  if (value === undefined) throw new Error('Invalid entry')
  return edit(source, (doc) => {
    checkEditablePath(doc, [...path, index])
    const seq = doc.getIn(path, true)
    if (!isSeq(seq)) throw new Error('Expected a sequence')
    const item = seq.items[index]
    if (!isMap(item) && !isScalar(item)) throw new Error('Unsupported entry')
    let anchor = false
    visit(item, (_key, node) => {
      if (isAlias(node) || ((isScalar(node) || isMap(node) || isSeq(node)) && node.anchor))
        anchor = true
    })
    if (anchor) throw new Error('Cannot duplicate anchors or aliases; use YAML editor')
    const clone = item.clone()
    if (path[0] === 'proxy-groups') {
      if (!isMap(clone) || typeof asMap(value).name !== 'string')
        throw new Error('Group requires a name')
      const used = new Set(names(config, noDefault))
      const name = String(asMap(value).name)
      let i = 2
      while (used.has(name + ' (' + i + ')')) i++
      clone.set('name', name + ' (' + i + ')')
    }
    seq.items.splice(index + 1, 0, clone)
  })
}
