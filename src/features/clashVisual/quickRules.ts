import { isSeq } from 'yaml'
import { edit, checkEditablePath, readConfig, strings } from './model'
import { ruleInsertIndex } from './operations'

const standardMatch = 'MATCH,Proxy'

// Only the trailing default is implicit in the compact selector. Never move a
// MATCH from the middle or invent a final destination for an imported list.
export function quickRules(rules: string[]): string[] {
  return rules.at(-1) === standardMatch ? rules.slice(0, -1) : rules
}

// Positions identify existing chips, even when identical rules carry different comments.
// Only entries added from the menu supply a new rule string.
export function changeQuickRules(source: string, selected: (number | string)[]): string {
  const values = readConfig(source).rules
  const rules = strings(values)
  if (!Array.isArray(values) || rules.length !== values.length) throw new Error('rules')
  const visible = quickRules(rules)
  const retained = new Set(selected)
  const next = rules.filter((_, i) => i >= visible.length || retained.has(i))
  const added = selected.filter((value): value is string => typeof value === 'string')
  if (!added.length && next.length === rules.length) return source
  return edit(source, (doc) => {
    checkEditablePath(doc, ['rules'])
    const seq = doc.get('rules', true)
    if (!isSeq(seq)) throw new Error('rules')
    for (let i = visible.length - 1; i >= 0; i--) {
      if (!retained.has(i)) seq.items.splice(i, 1)
    }
    const position = ruleInsertIndex(next, 'GEOIP')
    seq.items.splice(position, 0, ...added.map((v) => doc.createNode(v)))
  })
}

// v-select only returns the current page and the selected menu presets.
// Every other index must survive unchanged, including duplicate rule text.
export function mergeQuickSelection(
  count: number,
  visible: { value: number | string }[],
  selected: { value: number | string }[],
): (number | string)[] {
  const removed = new Set(visible.map((item) => item.value))
  for (const item of selected) removed.delete(item.value)
  const next: (number | string)[] = []
  for (let i = 0; i < count; i++) if (!removed.has(i)) next.push(i)
  for (const item of selected) if (typeof item.value === 'string') next.push(item.value)
  return next
}
