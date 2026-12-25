import { isHttpUrl } from '@/plugins/httpUrl'
import { dependencyCycles } from '@/features/clashVisual/validationUtils'
import {
  builtins, generalFields, ipTypes, maxBytes, rows, splitFields, toggles, udpKey, updateKey,
  type Document, type Line, type Rule,
} from './document'

const generalKeys = new Set(Object.values(generalFields).flat())
type Code = 'opaque' | 'duplicate' | 'shadowed' | 'missing' | 'cycle' | 'unresolved'
  | 'badCidr' | 'badPort' | 'badSet' | 'tooLarge' | 'binary' | 'badBoolean'
  | 'multipleUpdates' | 'managed' | 'shared' | 'badUdp' | 'badDomain' | 'modifier'
  | 'badGroup' | 'badBulk' | 'badSection' | 'badNumber' | 'afterFinal' | 'badRule'
  | 'extensions' | 'active' | 'badList' | 'badEol' | 'noHeader' | 'badFile' | 'stale'

export type Issue = { index: number; code: Code; error: boolean; previous?: number }
function error(index: number, code: Code): Issue {
  return { index, code, error: true }
}
function warning(index: number, code: Code, previous?: number): Issue {
  return { index, code, error: false, previous }
}

function validCidr(value: string) {
  const [addr, bits, extra] = value.split('/')
  if (extra !== undefined || !/^\d{1,3}$/.test(bits)) return false
  if (addr.includes(':')) {
    if (!/^[\da-f:.]{2,45}$/i.test(addr) || Number(bits) > 128) return false
    return isHttpUrl('https://[' + addr + ']/')
  }
  const bytes = addr.split('.')
  return bytes.length === 4 && Number(bits) <= 32 &&
    bytes.every(b => /^(0|[1-9]\d{0,2})$/.test(b) && Number(b) <= 255)
}

function validSet(value: string) {
  return /^https?:\/\//i.test(value) && isHttpUrl(value)
}

function checkValue(index: number, rule: Rule): Issue | undefined {
  const { type, value } = rule
  switch (type) {
    case 'DST-PORT':
      if (!/^\d+$/.test(value)) return warning(index, 'badPort')
      if (Number(value) < 1 || Number(value) > 65535) return error(index, 'badPort')
      break
    case 'DOMAIN':
    case 'DOMAIN-SUFFIX':
      if (/[/:@\s]/.test(value)) return warning(index, 'badDomain')
      break
    case 'IP-CIDR':
      if (!validCidr(value)) return error(index, 'badCidr')
      break
    case 'RULE-SET':
    case 'DOMAIN-SET':
      if (!validSet(value)) return warning(index, 'badSet')
      break
  }
}

function modifiers(rule: Rule) {
  return rule.flags.some(f => f !== 'no-resolve' || !ipTypes.includes(rule.type))
}

export function checkRule(index: number, rule: Rule, targets: Set<string>) {
  const issues: Issue[] = []
  if (!rule.target || (rule.type !== 'FINAL' && !rule.value)) {
    return [error(index, 'missing')]
  }
  const valueIssue = checkValue(index, rule)
  if (valueIssue) issues.push(valueIssue)
  if (modifiers(rule)) issues.push(warning(index, 'modifier'))
  if (!targets.has(rule.target)) issues.push(warning(index, 'unresolved'))
  return issues
}

function checkGeneral(l: Line, used: Map<string, number>, issues: Issue[]) {
  if (!l.entry) {
    issues.push(/^(?:update-url)(?:\s|$)/i.test(l.content) ? error(l.index, 'missing') : warning(l.index, 'opaque'))
    return
  }
  const key = l.entry.key.toLowerCase()
  const value = l.entry.value
  const previous = used.get(key)
  if (key === updateKey) {
    if (!value || /^(#|;|\/\/)/.test(value)) issues.push(error(l.index, 'missing'))
    issues.push(previous === undefined ? warning(l.index, 'managed') : error(l.index, 'multipleUpdates'))
  } else {
    if (previous !== undefined) issues.push(warning(l.index, 'duplicate', previous))
    const issue = directiveIssue(l.index, key, value)
    if (issue) issues.push(issue)
  }
  used.set(key, l.index)
}

function directiveIssue(index: number, key: string, value: string): Issue | undefined {
  if (!generalKeys.has(key)) return warning(index, 'extensions')
  if (!value) return error(index, 'missing')
  if (toggles.has(key)) return /^(true|false)$/i.test(value) ? undefined : error(index, 'badBoolean')
  if (key === udpKey) return /^(DIRECT|REJECT)$/i.test(value) ? undefined : error(index, 'badUdp')
  const entries = splitFields(value)
  if (!entries || entries.some(v => !v.trim())) return warning(index, 'badList')
  if (key === 'tun-excluded-routes' && entries.some(v => !validCidr(v.trim()))) return warning(index, 'badCidr')
}

// Index by literal name. No DNS queries, regex evaluation, URL fetches or
// automatic Unicode conversion. Only basic first-match ordering is inferred.
class RuleOrder {
  readonly matches = new Map<string, number>()
  final?: number

  private previousSuffix(value: string) {
    if (value.length > 254) return
    const labels = value.toLowerCase().split('.')
    for (let i = 0; i < labels.length; i++) {
      const match = this.matches.get('DOMAIN-SUFFIX:' + labels.slice(i).join('.'))
      if (match !== undefined) return match
    }
  }

  inspect(rule: Rule, index: number) {
    if (modifiers(rule)) return
    if (this.final !== undefined) return warning(index, 'afterFinal', this.final)
    if (rule.type === 'FINAL') this.final = index
    const domain = ['DOMAIN', 'DOMAIN-SUFFIX'].includes(rule.type)
    const key = rule.type + ':' + (domain ? rule.value.toLowerCase() : rule.value)
    const previous = this.matches.get(key)
    if (previous !== undefined) return warning(index, 'duplicate', previous)
    const parent = domain ? this.previousSuffix(rule.value) : undefined
    this.matches.set(key, index)
    if (parent !== undefined) return warning(index, 'shadowed', parent)
  }
}

export function policies(doc: Document) {
  const keys = (section: string) => rows(doc, section).flatMap(l => l.entry ? [l.entry.key] : [])
  return new Set([...builtins, ...keys('proxy group'), ...keys('proxy')])
}

function checkGroups(doc: Document, targets: Set<string>, issues: Issue[]) {
  const indices = new Map<string, number>()
  const edges = new Map<string, string[]>()
  for (const l of rows(doc, 'proxy group')) {
    if (!l.group) {
      issues.push(warning(l.index, 'opaque'))
      continue
    }
    const { name, members, options } = l.group
    if (indices.has(name) || builtins.includes(name)) issues.push(warning(l.index, 'duplicate', indices.get(name)))
    indices.set(name, l.index)
    edges.set(name, members)
    checkMembers(l.index, members, options, targets, issues)
  }
  // Reuse only the graph traversal, never Mihomo policy syntax.
  for (const [name] of dependencyCycles(edges)) {
    issues.push(error(indices.get(name)!, 'cycle'))
  }
}

function checkMembers(index: number, members: string[], options: string[], targets: Set<string>, issues: Issue[]) {
  if (!members.length && !options.length) issues.push(error(index, 'badGroup'))
  if (members.some(m => !targets.has(m))) issues.push(warning(index, 'unresolved'))
  if (members.length > new Set(members).size) issues.push(warning(index, 'duplicate'))
  if (options.some(o => /^(?:interval|timeout|tolerance)\s*=/.test(o) && !/^\d+$/.test(o.split('=')[1].trim()))) {
    issues.push(warning(index, 'badNumber'))
  }
}

function checkHeaders(doc: Document, issues: Issue[]) {
  for (const l of doc.lines) {
    if (l.eol === '\r' && l.index + 1 < doc.lines.length) issues.push(error(l.index, 'badEol'))
    if (l.raw.includes('\0')) issues.push(error(l.index, 'binary'))
    checkSection(l, issues)
  }
}

function checkSection(l: Line, issues: Issue[]) {
  if (!l.content) return
  if (l.header && l.section === 'proxy') issues.push(warning(l.index, 'shared'))
  if (l.header && ['script', 'mitm', 'url rewrite', 'body rewrite', 'header rewrite'].includes(l.section)) {
    issues.push(warning(l.index, 'active'))
  }
  if (!l.header && l.content.startsWith('[')) issues.push(warning(l.index, 'badSection'))
  if (!l.section) issues.push(warning(l.index, 'noHeader'))
}

export function inspect(doc: Document, source: string): Issue[] {
  const issues: Issue[] = []
  if (new TextEncoder().encode(source).length > maxBytes) return [error(0, 'tooLarge')]
  checkHeaders(doc, issues)
  const used = new Map<string, number>()
  for (const l of rows(doc, 'general')) checkGeneral(l, used, issues)
  const targets = policies(doc)
  checkGroups(doc, targets, issues)
  const order = new RuleOrder()
  for (const l of rows(doc, 'rule')) {
    if (!l.rule) {
      issues.push(warning(l.index, 'opaque'))
      continue
    }
    issues.push(...checkRule(l.index, l.rule, targets))
    const overlap = order.inspect(l.rule, l.index)
    if (overlap) issues.push(overlap)
  }
  return issues.sort((a, b) => Number(b.error) - Number(a.error) || a.index - b.index)
}
