import { isSeq } from 'yaml'
import { edit, checkEditablePath, readConfig, strings } from './model'
import { ruleInsertIndex } from './operations'

const standardMatch = 'MATCH,Proxy'

// Only the trailing default is implicit in the compact selector. Never move a
// MATCH from the middle or invent a final destination for an imported list.
export function quickRules(rules: string[]): string[] {
  return rules.at(-1) === standardMatch ? rules.slice(0, -1) : rules
}

export function changeQuickRules(source: string, selected: string[]): string {
  const values = readConfig(source).rules
  const rules = strings(values)
  if (!Array.isArray(values) || rules.length !== values.length) throw new Error('rules')
  const visible = quickRules(rules)
  const retained = new Set(selected)
  const known = new Set(visible)
  const next = rules.filter((value, i) => i >= visible.length || retained.has(value))
  const added = selected.filter((value) => !known.has(value))
  if (!added.length && next.length === rules.length) return source
  return edit(source, (doc) => {
    checkEditablePath(doc, ['rules'])
    const seq = doc.get('rules', true)
    if (!isSeq(seq)) throw new Error('rules')
    for (let i = visible.length - 1; i >= 0; i--) {
      if (!retained.has(visible[i]!)) seq.items.splice(i, 1)
    }
    const position = ruleInsertIndex(next, 'GEOIP')
    seq.items.splice(position, 0, ...added.map((v) => doc.createNode(v)))
  })
}
