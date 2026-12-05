import { isAlias, isMap, isSeq, parseDocument, type Document } from 'yaml'
import { defaultConfig } from './defaults'

export type Key = string | number
export type Path = Key[]
export type Value = null | boolean | number | string | Value[] | Mapping
export interface Mapping { [key: string]: Value }
export interface Issue { level: 'error' | 'warning'; path: string; message: string }

export const ruleTypes = [
  'DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'DOMAIN-REGEX', 'DOMAIN-WILDCARD', 'GEOSITE',
  'IP-CIDR', 'IP-CIDR6', 'IP-SUFFIX', 'IP-ASN', 'GEOIP', 'SRC-IP-CIDR', 'SRC-IP-SUFFIX',
  'SRC-IP-ASN', 'SRC-GEOIP', 'SRC-PORT', 'DST-PORT', 'IN-PORT', 'DSCP', 'PROCESS-NAME',
  'PROCESS-PATH', 'PROCESS-NAME-REGEX', 'PROCESS-PATH-REGEX', 'PROCESS-NAME-WILDCARD',
  'PROCESS-PATH-WILDCARD', 'NETWORK', 'UID', 'IN-TYPE', 'IN-USER', 'IN-NAME', 'REMATCH-NAME',
  'RULE-SET', 'AND', 'OR', 'NOT', 'SUB-RULE', 'MATCH',
]
export const builtins = ['DIRECT', 'REJECT', 'REJECT-DROP', 'PASS', 'COMPATIBLE', 'GLOBAL']
export const groupTypes = ['select', 'url-test', 'fallback', 'load-balance']
const blocked = new Set(['__proto__', 'prototype', 'constructor'])
const unsafePath = (path: Path) => path.some(x => typeof x === 'string' && blocked.has(x))
export function mapping(value: unknown): value is Mapping {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function asMap(value: unknown): Mapping { return mapping(value) ? value : {} }
export function asList(value: unknown): Value[] { return Array.isArray(value) ? value : [] }
export function strings(value: unknown): string[] { return asList(value).filter((x): x is string => typeof x === 'string') }

export function readDocument(source: string): Document {
  const doc = parseDocument(source === '' ? defaultConfig : source, { merge: true, uniqueKeys: true, strict: true })
  if (doc.errors.length) throw new Error(doc.errors[0]?.message ?? 'Invalid YAML')
  if (!isMap(doc.contents)) throw new Error('Expected one YAML mapping')
  // Resolve aliases with a bounded expansion before allowing visual edits.
  const expanded = doc.toJS({ maxAliasCount: 100 })
  // Cyclic aliases and excessive nesting cannot be safely represented by the recursive form.
  const active = new Set<object>()
  let count = 0
  function inspect(value: unknown, depth: number) {
    if (++count > 150000 || depth > 80) throw new Error('YAML exceeds visual editor limits')
    if (typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value)) throw new Error('Integer exceeds visual editor precision; use raw YAML')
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
    else if (mapping(value) && typeof key === 'string' && Object.hasOwn(value, key)) value = value[key]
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
  for (let i=1;i<=path.length;i++) {
    const prefix=path.slice(0,i)
    if (isAlias(doc.getIn(prefix,true))) throw new Error('Alias-backed field: edit its anchor or use raw YAML')
    if (!doc.hasIn(prefix) && getValue(asMap(doc.toJS({maxAliasCount:100})),prefix)!==undefined)
      throw new Error('Merged field: edit its source or use raw YAML')
  }
}
function checkPath(path: Path) {
  if (!path.length || unsafePath(path)) throw new Error('Unsupported or unsafe path')
}
export function setValue(source: string, path: Path, value: Value): string {
  checkPath(path)
  if (JSON.stringify(getValue(readConfig(source), path)) === JSON.stringify(value)) return source
  return edit(source, doc => { checkEditablePath(doc,path); doc.setIn(path,value) })
}
export function deleteValue(source: string, path: Path): string {
  checkPath(path)
  if (getValue(readConfig(source), path) === undefined) return source
  return edit(source, doc => {
    checkEditablePath(doc,path)
    if (!doc.deleteIn(path)) throw new Error('Unable to remove the selected value')
  })
}
export function insertValue(source: string, path: Path, index: number, value: Value): string {
  checkPath(path)
  return edit(source, doc => {
    checkEditablePath(doc,path)
    if (!doc.hasIn(path)) doc.setIn(path, [])
    checkEditablePath(doc,path)
    const seq = doc.getIn(path, true)
    if (!isSeq(seq) || index < 0 || index > seq.items.length) throw new Error('Expected a sequence')
    seq.items.splice(index, 0, doc.createNode(value))
  })
}
export function moveValue(source: string, path: Path, from: number, to: number): string {
  checkPath(path)
  if (from === to) return source
  return edit(source, doc => {
    checkEditablePath(doc,path)
    const seq = doc.getIn(path, true)
    if (!isSeq(seq) || from < 0 || to < 0 || from >= seq.items.length || to >= seq.items.length) throw new Error('Invalid position')
    const item = seq.items.splice(from, 1)[0]
    seq.items.splice(to, 0, item)
  })
}
interface Delimiters { depth: number; bracket: number; escaped: boolean }
function separator(ch: string, state: Delimiters): boolean {
  if (state.escaped) { state.escaped = false; return false }
  if (ch === '\\') { state.escaped = true; return false }
  if (ch === '[') state.bracket++
  if (ch === ']' && state.bracket) state.bracket--
  if (state.bracket) return false
  if (ch === '(') state.depth++
  if (ch === ')') state.depth--
  return ch === ',' && state.depth === 0
}
// Commas inside logical expressions and regexp groups/classes are preserved.
export function splitTopLevel(text: string): string[] {
  const state: Delimiters = { depth: 0, bracket: 0, escaped: false }
  let start = 0
  const parts: string[] = []
  for (let i = 0; i < text.length; i++) {
    if (!separator(text[i]!, state)) continue
    parts.push(text.slice(start, i).trim())
    start = i + 1
  }
  parts.push(text.slice(start).trim())
  return parts
}
export interface Rule { type: string; value: string; target: string; options: string[]; raw: string; structured: boolean }
export function parseRule(raw: string): Rule {
  const parts = splitTopLevel(raw)
  const type = parts[0] ?? ''
  const match = type === 'MATCH'
  const value = match ? '' : parts[1] ?? ''
  const target = parts[match ? 1 : 2] ?? ''
  const options = parts.slice(match ? 2 : 3)
  const logicalOK = structuredCondition(type,value)
  const structured = ruleTypes.includes(type) && !!target && (match || !!value) && logicalOK && options.every(x => ['no-resolve','src'].includes(x.toLowerCase()))
  return { type, value, target, options, raw, structured }
}
function structuredCondition(type: string, value: string): boolean {
  if (logicalTypes.includes(type)) return !!parseChildren(value)
  if (type === 'SUB-RULE') return !!parseCondition(value)
  return true
}
export function formatRule(rule: Pick<Rule, 'type' | 'value' | 'target' | 'options'>): string {
  if (!rule.type.trim() || !rule.target.trim() || (rule.type !== 'MATCH' && !rule.value.trim())) throw new Error('Rule requires a condition and target')
  return [rule.type.trim(), ...(rule.type === 'MATCH' ? [] : [rule.value.trim()]), rule.target.trim(), ...rule.options].join(',')
}
export interface Condition { type: string; value: string; children: Condition[] }
export const logicalTypes = ['AND','OR','NOT']
export function parseCondition(text: string, depth=0): Condition | undefined {
  if (depth>64 || !text.startsWith('(') || !text.endsWith(')')) return undefined
  const [type, ...parts] = splitTopLevel(text.slice(1,-1))
  if (!type || !parts.length) return undefined
  const value = parts.join(',')
  if (!logicalTypes.includes(type)) return {type,value,children:[]}
  const children = parseChildren(value,depth+1)
  return children ? {type,value:'',children} : undefined
}
export function parseChildren(text: string, depth=0): Condition[] | undefined {
  if (depth>64 || !text.startsWith('(') || !text.endsWith(')')) return undefined
  const list = splitTopLevel(text.slice(1,-1)).map(x=>parseCondition(x,depth))
  return list.every((x): x is Condition => !!x) ? list : undefined
}
export function formatCondition(c: Condition): string {
  return '(' + c.type + ',' + (logicalTypes.includes(c.type) ? formatChildren(c.children) : c.value) + ')'
}
export function formatChildren(children: Condition[]): string {
  return '(' + children.map(formatCondition).join(',') + ')'
}
export function ruleLists(config: Mapping): {path: Path; rules: Value[]}[] {
  return [{path:['rules'],rules:asList(config.rules)}, ...Object.entries(asMap(config['sub-rules'])).map(([key,v])=>({path:['sub-rules',key],rules:asList(v)}))]
}
export function names(config: Mapping, noDefault: boolean) {
  const groups = asList(config['proxy-groups']).map(asMap)
  const proxies = asList(config.proxies).map(asMap)
  const known = [...builtins, ...groups.map(x=>x.name), ...proxies.map(x=>x.name)]
  if (!noDefault) known.push('Proxy','Auto')
  return [...new Set(known.filter((x):x is string=>typeof x==='string' && !!x))]
}
export function groupPreview(config: Mapping, group: Mapping, all: boolean, generated: string[] = []): {members:string[]; uncertain:boolean} {
  const explicit = strings(group.proxies)
  const staticNames = asList(config.proxies).map(asMap).map(x=>x.name).filter((x):x is string=>typeof x==='string')
  const candidates = [...new Set([...staticNames,...generated])]
  let uncertain = false
  const members = explicit.flatMap(x=>all && x.toLowerCase()==='all'?generated:[x])
  if (group['include-all'] || group['include-all-proxies']) members.push(...candidates)
  if (typeof group.filter==='string' && group.filter) {
    const insensitive=group.filter.startsWith('(?i)')
    const pattern=group.filter.replace(/^\(\?i\)/,'')
    const terms=pattern.split('|')
    if(terms.length<=64 && terms.every(t=>/^[\p{L}\p{N} _.-]+$/u.test(t) && !t.includes('.'))) {
      members.push(...generated.filter(n=>terms.some(t=>insensitive?n.toLowerCase().includes(t.toLowerCase()):n.includes(t))))
    }
    uncertain=true
  }
  if (group['exclude-filter'] || group['exclude-type'] || strings(group.use).length || group['include-all-providers'] || group['include-all']) uncertain = true
  return {members:[...new Set(members)],uncertain}
}

export function moveSelected(source:string,path:Path,indices:number[],to:number):string {
  checkPath(path)
  return edit(source,doc=>{
    checkEditablePath(doc,path)
    const seq=doc.getIn(path,true)
    if(!isSeq(seq))throw new Error('Expected a sequence')
    const selected=[...new Set(indices)].sort((a,b)=>a-b)
    if(selected.some(i=>!Number.isInteger(i)||i<0||i>=seq.items.length)||!Number.isInteger(to)||to<0||to>seq.items.length-selected.length)throw new Error('Invalid position')
    const moved=selected.map(i=>seq.items[i])
    const selectedSet=new Set(selected)
    const remaining=seq.items.filter((_,i)=>!selectedSet.has(i))
    remaining.splice(to,0,...moved)
    seq.items=remaining
  })
}
export function deleteSelected(source:string,path:Path,indices:number[]):string {
  checkPath(path)
  return edit(source,doc=>{
    checkEditablePath(doc,path)
    const seq=doc.getIn(path,true)
    if(!isSeq(seq))throw new Error('Expected a sequence')
    const selected=new Set(indices)
    if(indices.some(i=>!Number.isInteger(i)||i<0||i>=seq.items.length))throw new Error("Invalid position")
    seq.items=seq.items.filter((_,i)=>!selected.has(i))
  })
}
