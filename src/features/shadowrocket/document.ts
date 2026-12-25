// Track physical lines rather than serializing an INI object. Repeated sections,
// comments, unparsed lines and each line ending belong to the administrator.
export const maxBytes = 512 * 1024
export const ruleTypes = [
  'DOMAIN', 'DOMAIN-SUFFIX', 'DOMAIN-KEYWORD', 'DOMAIN-WILDCARD', 'USER-AGENT',
  'URL-REGEX', 'IP-CIDR', 'IP-ASN', 'DST-PORT', 'GEOIP', 'SCRIPT', 'RULE-SET',
  'DOMAIN-SET', 'AND', 'OR', 'NOT', 'FINAL',
]
export const ipTypes = ['IP-CIDR', 'IP-ASN', 'GEOIP', 'RULE-SET']
export const builtins = ['PROXY', 'DIRECT', 'REJECT', 'REJECT-DROP', 'REJECT-NO-DROP']
export const groupTypes = ['select', 'url-test', 'fallback', 'load-balance', 'random']
export const generalFields = {
  dns: ['dns-server', 'fallback-dns-server', 'proxy-dns-server', 'dns-direct-system', 'private-ip-answer'],
  routes: ['skip-proxy', 'tun-excluded-routes', 'bypass-system', 'ipv6', 'prefer-ipv6',
    'icmp-auto-reply', 'udp-policy-not-supported-behaviour', 'close-if-proxy-chain-missing'],
  update: ['update-url'],
}
export const toggles = new Set([
  'bypass-system', 'ipv6', 'prefer-ipv6', 'icmp-auto-reply', 'private-ip-answer',
  'dns-direct-system', 'close-if-proxy-chain-missing',
])
export const udpKey = 'udp-policy-not-supported-behaviour'
export const updateKey = 'update-url'

export type Entry = { key: string; value: string; prefix: string; suffix: string }
export type Rule = { type: string; value: string; target: string; flags: string[] }
export type Group = { name: string; type: string; members: string[]; options: string[] }

export interface Line {
  index: number
  section: string
  raw: string
  eol: string
  header?: string
  content: string
  entry?: Entry
  rule?: Rule
  group?: Group
}

export interface Document {
  bom: string
  eol: string
  lines: Line[]
}

function stripComment(text: string) {
  // A URL fragment, escaped character or a # inside a quoted string is data.
  let quote = ''
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '\\') i++
    else if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if ((i === 0 || /\s/.test(text[i - 1])) && isComment(text, i)) return text.slice(0, i)
  }
  return text
}

function isComment(text: string, index: number) {
  return text[index] === '#' || text[index] === ';' || text.startsWith('//', index)
}

const pairs = new Map([['(', ')'], ['[', ']'], ['{', '}']])

// Do not split conditions, regex ranges, quoted names or escaped commas.
// Ambiguous expressions stay available in the source editor.
export function splitFields(text: string): string[] | undefined {
  const values: string[] = []
  const closing: string[] = []
  let quote = ''
  let start = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '\\') i++
    else if (quote) {
      if (char === quote) quote = ''
    } else if (char === '"' || char === "'") quote = char
    else if (char === closing.at(-1)) closing.pop()
    else if (pairs.has(char)) closing.push(pairs.get(char)!)
    else if (char === ',' && !closing.length) {
      values.push(text.slice(start, i))
      start = i + 1
    }
  }
  if (quote || closing.length) return undefined
  return [...values, text.slice(start)]
}

function parseEntry(raw: string, content: string): Entry | undefined {
  const eq = content.indexOf('=')
  if (eq <= 0) return
  const key = content.slice(0, eq).trim()
  const value = content.slice(eq + 1).trim()
  const end = raw.indexOf(content) + content.length
  return { key, value, prefix: raw.slice(0, end - value.length), suffix: raw.slice(end) }
}

export function parseRule(content: string): Rule | undefined {
  const fields = splitFields(content)?.map(field => field.trim())
  if (!fields) return
  const type = fields.shift()?.toUpperCase() ?? ''
  if (!ruleTypes.includes(type)) return
  const value = type === 'FINAL' ? '' : fields.shift() ?? ''
  const target = fields.shift() ?? ''
  // An unquoted comma in a regex could shift the destination column.
  if (type === 'URL-REGEX' && fields.some(flag => !['extended-matching', 'pre-matching'].includes(flag))) return
  return { type, value, target, flags: fields }
}

function parseGroup(entry: Entry): Group | undefined {
  const fields = splitFields(entry.value)?.map(f => f.trim())
  const type = fields?.shift()?.toLowerCase()
  if (!fields || !type || !groupTypes.includes(type)) return
  const firstOption = fields.findIndex(f => /^[\w-]+\s*=/.test(f))
  const members = firstOption < 0 ? fields : fields.slice(0, firstOption)
  const options = fields.slice(members.length)
  if (options.some(f => !f.includes('='))) return
  return { name: entry.key, type, members, options }
}

// Compare with Go's Unicode whitespace plus BOM. NEL is the only one JS
// trim() misses. Keep the original text for slicing, including all spacing.
function parseUpdate(raw: string, comparable: string): Entry | undefined {
  const match = /^\s*(update-url)\s*=\s*/i.exec(comparable)
  if (!match) return
  const start = match[0].length
  const data = comparable.slice(start)
  // The publisher recognizes a spaced comment even inside opaque input.
  const comment = data.search(/\s(?:#|;|\/\/)/)
  const end = start + (comment === -1 ? data : data.slice(0, comment)).trimEnd().length
  return { key: match[1], prefix: raw.slice(0, start), value: raw.slice(start, end), suffix: raw.slice(end) }
}

function parseLine(raw: string, index: number, section: string, eol: string): Line {
  const content = stripComment(raw).trim()
  const comparable = raw.replaceAll('\u0085', ' ')
  const header = /^\[([^\]]+)\]\s*(?:(?:#|;|\/\/)[^\r\n]*)?$/.exec(comparable.trim())?.[1]?.trim()
  const line: Line = { raw, index, section, content, eol }
  if (header !== undefined) return { ...line, header, section: header.toLowerCase() }
  if (!content) return line
  if (section === 'rule') line.rule = parseRule(content)
  else if (section === 'general') line.entry = parseUpdate(raw, comparable) ?? parseEntry(raw, content)
  else line.entry = parseEntry(raw, content)
  if (line.entry && section === 'proxy group') line.group = parseGroup(line.entry)
  return line
}

export function parseDocument(text: string): Document {
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : ''
  const lines: Line[] = []
  const parts = text.slice(bom.length).split(/(\r\n|\n|\r)/)
  let section = ''
  for (let i = 0; i < parts.length; i += 2) {
    if (!parts[i] && !parts[i + 1]) continue
    const line = parseLine(parts[i], lines.length, section, parts[i + 1] ?? '')
    lines.push(line)
    section = line.section
  }
  return { bom, eol: parts[1] || '\n', lines }
}

export function rows(doc: Document, section: string) {
  return doc.lines.filter(l => l.section === section && !l.header && l.content)
}

function render(doc: Document, body: (line: Line) => string) {
  return doc.bom + doc.lines.map(l => body(l) + l.eol).join('')
}

export function updateLines(doc: Document) {
  return rows(doc, 'general').filter(l => l.entry?.key.toLowerCase() === updateKey)
}

function replaceUpdate(line: Line, url: string) {
  const entry = line.entry
  if (line.section !== 'general' || !url || entry?.key.toLowerCase() !== updateKey) return line.raw
  return entry.prefix + url + entry.suffix
}

export function preview(doc: Document, url: string) {
  return render(doc, l => replaceUpdate(l, url))
}

function ruleFields(rule: Rule) {
  const prefix = rule.type === 'FINAL' ? [rule.type] : [rule.type, rule.value]
  return [...prefix, rule.target, ...rule.flags]
}

function spaces(raw: string, text: string) {
  return raw.slice(0, raw.length - raw.trimStart().length) + text + raw.slice(raw.trimEnd().length)
}

function patchFields(original: string, fields: string[]) {
  const previous = splitFields(original) ?? []
  return fields.map((value, i) => previous[i]?.trim() ? spaces(previous[i], value) : value).join(',')
}

export function formatRule(rule: Rule, line?: Line) {
  const fields = ruleFields(rule)
  if (!line?.rule) return fields.join(',')
  const { content, raw } = line
  if (line.rule.type === rule.type) fields[0] = content.split(',', 1)[0].trim()
  return raw.replace(content, () => patchFields(content, fields))
}

export function formatEntry(key: string, value: string, line?: Line) {
  const old = line?.entry
  return old ? old.prefix.replace(old.key, () => key) + value + old.suffix : key + ' = ' + value
}

export function formatGroup(group: Group, line?: Line) {
  const fields = [group.type, ...group.members, ...group.options]
  const current = line?.entry?.value ?? ''
  if (line?.group?.type === group.type) fields[0] = current.split(',', 1)[0].trim()
  return formatEntry(group.name, patchFields(current, fields), line)
}

export function changeLine(doc: Document, index: number, value: string) {
  return render(doc, l => l.index === index ? value : l.raw)
}

export function removeLine(doc: Document, index: number) {
  return render({ ...doc, lines: doc.lines.filter(l => l.index !== index) }, l => l.raw)
}

export function swapLines(doc: Document, a: number, b: number) {
  const replacements = new Map([[a, doc.lines[b].raw], [b, doc.lines[a].raw]])
  return render(doc, l => replacements.get(l.index) ?? l.raw)
}

// Reorder only occupied row slots in this section. Headers, standalone
// comments and every physical line ending stay in their original positions.
export function moveEditedRow(doc: Document, section: string, index: number, position: number, raw: string) {
  const entries = rows(doc, section)
  const from = entries.findIndex(line => line.index === index)
  if (from < 0 || !Number.isInteger(position) || position < 0 || position >= entries.length) return
  const values = entries.map(line => line.raw)
  values.splice(from, 1)
  values.splice(position, 0, raw)
  const replacements = new Map(entries.map((line, i) => [line.index, values[i]]))
  return { text: render(doc, line => replacements.get(line.index) ?? line.raw), index: entries[position].index }
}

export function insertLines(doc: Document, header: string, items: string[], before?: number) {
  const section = header.toLowerCase()
  const last = doc.lines.findLastIndex(l => l.section === section)
  const index = last < 0 ? doc.lines.length : before ?? last + 1
  const additions = last < 0 ? ['[' + header + ']', ...items] : items
  const preceding = doc.lines[index - 1]
  const separator = preceding?.eol || doc.eol
  const start = preceding && !preceding.eol ? separator : ''
  const end = index === doc.lines.length && preceding && !preceding.eol ? '' : separator
  const block = start + additions.join(separator) + end
  if (index === doc.lines.length) return render(doc, l => l.raw) + block
  return render(doc, l => (l.index === index ? block : '') + l.raw)
}

export function addRules(doc: Document, raw: string[], before?: number) {
  const final = rows(doc, 'rule').find(l => l.rule?.type === 'FINAL')
  const insertAt = raw.some(s => parseRule(s.trim())?.type === 'FINAL') ? undefined : final?.index
  return insertLines(doc, 'Rule', raw, before ?? insertAt)
}

export function normalize(text: string) {
  return text.replace(/\r\n?/g, '\n')
}

// HTML textareas expose LF only. Retain the original bytes of the untouched
// prefix and suffix when the operator edits a mixed-line-ending document.
export function reconcile(source: string, next: string) {
  const previous = normalize(source)
  if (previous === next) return source
  if (!source.includes('\r')) return next
  const a = previous.split('\n')
  const b = next.split('\n')
  const eols = source.match(/\r\n|\r|\n/g) ?? []
  let head = 0
  while (head < a.length && a[head] === b[head]) head++
  let tail = 0
  while (head + tail < Math.min(a.length, b.length) && a.at(-1 - tail) === b.at(-1 - tail)) tail++
  return b.map((line, i) => {
    if (i === b.length - 1) return line
    const oldIndex = i >= b.length - tail ? i + a.length - b.length : i
    return line + (eols[oldIndex] ?? eols[0])
  }).join('')
}

export function sectionBody(doc: Document, header: number) {
  const end = doc.lines.findIndex(l => l.index > header && l.header)
  return doc.lines.slice(header + 1, end === -1 ? undefined : end).map(l => l.raw + l.eol).join('')
}

export function replaceSection(doc: Document, header: number, body: string) {
  const source = doc.lines[header]
  const end = doc.lines.findIndex(l => l.index > header && l.header)
  const separator = source.eol || doc.eol
  const prefix = doc.lines.slice(0, header).map(l => l.raw + l.eol).join('')
  const suffix = end < 0 ? '' : doc.lines.slice(end).map(l => l.raw + l.eol).join('')
  const heading = source.raw + (body || suffix ? separator : source.eol)
  const between = suffix && body && !body.endsWith('\n') ? separator : ''
  return doc.bom + prefix + heading + body + between + suffix
}
