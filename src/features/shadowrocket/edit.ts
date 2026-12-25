import {
  addRules, changeLine, formatGroup, formatRule, insertLines, parseDocument, rows,
  type Document, type Group, type Rule,
} from './document'
import { inspect, type Issue } from './checks'

export interface Edit {
  mode: 'rule' | 'bulk' | 'group'
  index?: number
  before?: number
}

export interface Proposal {
  text: string
  sample: string
  diagnostics: Issue[]
}

function invalid(sample: string, index: number, code: 'badRule' | 'badBulk' | 'badGroup'): Proposal {
  return { text: '', sample, diagnostics: [{ index, code, error: true }] }
}

function review(text: string, sample: string, index: number, count = 1): Proposal {
  const diagnostics = inspect(parseDocument(text), text).filter(i =>
    i.code === 'tooLarge' || (i.index >= index && i.index < index + count),
  )
  return { text, sample, diagnostics }
}

function insertionIndex(doc: Document, section: string, before?: number) {
  const last = doc.lines.findLastIndex(l => l.section === section)
  return before ?? (last < 0 ? doc.lines.length + 1 : last + 1)
}

export function proposeGroup(doc: Document, edit: Edit, value: Group) {
  const index = edit.index ?? insertionIndex(doc, 'proxy group')
  const sample = formatGroup(value, doc.lines[edit.index ?? -1])
  const parsed = parseDocument('[Proxy Group]\n' + sample).lines[1]?.group
  if (!parsed || !value.name || /[\r\n]/.test(sample) || JSON.stringify(parsed) !== JSON.stringify(value)) {
    return invalid(sample, index, 'badGroup')
  }
  const text = edit.index === undefined ? insertLines(doc, 'Proxy Group', [sample]) : changeLine(doc, index, sample)
  return review(text, sample, index)
}

export function proposeRule(doc: Document, edit: Edit, value: Rule) {
  const sample = formatRule(value, doc.lines[edit.index ?? -1])
  const parsed = parseDocument('[Rule]\n' + sample).lines[1]?.rule
  if (!parsed || /[\r\n]/.test(sample) || JSON.stringify(parsed) !== JSON.stringify(value)) {
    return invalid(sample, edit.index ?? 0, 'badRule')
  }
  if (edit.index !== undefined) return review(changeLine(doc, edit.index, sample), sample, edit.index)
  const final = value.type === 'FINAL' ? undefined : rows(doc, 'rule').find(l => l.rule?.type === 'FINAL')
  const index = insertionIndex(doc, 'rule', edit.before ?? final?.index)
  return review(addRules(doc, [sample], edit.before), sample, index)
}

export function proposeBulk(doc: Document, edit: Edit, text: string) {
  const additions = parseDocument('[Rule]\n' + text).lines.slice(1)
  const bad = additions.find(l => l.content && !l.rule)
  if (bad || !additions.some(l => l.rule)) return invalid(text, (bad?.index ?? 1) - 1, 'badBulk')
  const hasFinal = additions.some(l => l.rule?.type === 'FINAL')
  const final = hasFinal ? undefined : rows(doc, 'rule').find(l => l.rule?.type === 'FINAL')
  const index = insertionIndex(doc, 'rule', edit.before ?? final?.index)
  const result = insertLines(doc, 'Rule', additions.map(l => l.raw), index)
  return review(result, text, index, additions.length)
}
