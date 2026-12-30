import { ipPrefix } from '@/plugins/ipPrefix'
import { asMap, type Mapping } from './model'
import { parameterChoices } from './ruleChoices'

// Mihomo constant.ParseType plus the SOCKS shorthand accepted by IN-TYPE.
export const inboundTypes = [
  'HTTP',
  'HTTPS',
  'SOCKS',
  'SOCKS4',
  'SOCKS5',
  'SHADOWSOCKS',
  'SNELL',
  'VMESS',
  'VLESS',
  'REDIR',
  'TPROXY',
  'TROJAN',
  'TUNNEL',
  'TUN',
  'TUIC',
  'HYSTERIA2',
  'ANYTLS',
  'MIERU',
  'SUDOKU',
  'TRUSTTUNNEL',
  'NAIVE',
  'SHADOWQUIC',
  'INNER',
]
export function portParts(value: string) {
  return value.split('/').filter((part) => part !== '')
}
export function hasEmptyPortPart(type: string, value: string) {
  return portTypes.has(type) && (value.startsWith('/') || value.endsWith('/') || value.includes('//'))
}
function validRanges(value: string, maximum: number, allowEmptyParts = false) {
  const ranges = value.split('/')
  // Mihomo counts separators before skipping empty port ranges.
  if (ranges.length > 28 || !ranges.some(Boolean)) return false
  return ranges.every((range) => {
    if (allowEmptyParts && range === '') return true
    const parts = range.split('-').map((part) => part.trim())
    return parts.length <= 2 && parts.every((n) => /^\d+$/.test(n) && Number(n) <= maximum)
  })
}
const ipTypes = new Set(['IP-CIDR', 'IP-CIDR6', 'SRC-IP-CIDR', 'IP-SUFFIX', 'SRC-IP-SUFFIX'])
const portTypes = new Set(['DST-PORT', 'SRC-PORT', 'IN-PORT'])
// regexp2 has .NET syntax, not ECMAScript. Only reject definite lexical
// problems here; the core remains authoritative for full compilation.
class RegexScanner {
  escaped = false
  depth = 0
  inClass = false
  firstClass = false
  canRepeat = false
  private classCharacter(ch: string) {
    if (ch === ']' && !this.firstClass) {
      this.inClass = false
      this.canRepeat = true
    } else if (!(this.firstClass && ch === '^')) this.firstClass = false
  }
  private openGroup(value: string, index: number): boolean {
    if (value[index + 1] === '?' && !/^[:=!<>#('Pimnsx-]/.test(value.slice(index + 2, index + 3)))
      return false
    this.depth++
    this.canRepeat = false
    return true
  }
  accept(value: string, index: number): boolean {
    const ch = value[index]!
    if (this.escaped) {
      this.escaped = false
      this.firstClass = false
      this.canRepeat = true
      return true
    }
    if (ch === '\\') {
      this.escaped = true
      return true
    }
    if (this.inClass) {
      this.classCharacter(ch)
      return true
    }
    if (ch === '[') {
      this.inClass = true
      this.firstClass = true
      return true
    }
    if (ch === '(') return this.openGroup(value, index)
    if (ch === ')') {
      this.canRepeat = true
      return --this.depth >= 0
    }
    if (ch === '|') {
      this.canRepeat = false
      return true
    }
    if (ch === '?' && value[index - 1] === '(') {
      this.canRepeat = true
      return true
    }
    if (['*', '+', '?'].includes(ch) && !this.canRepeat) return false
    this.canRepeat = true
    return true
  }
  get complete() {
    return !this.escaped && !this.inClass && this.depth === 0
  }
}
export function regexLexicallyValid(value: string): boolean {
  if (/^(?:[?*+]|\{\d)/.test(value)) return false
  const scanner = new RegexScanner()
  let i = 0
  while (i < value.length) {
    if (!scanner.inClass && !scanner.escaped && value.startsWith('(?#', i)) {
      const end = value.indexOf(')', i + 3)
      if (end === -1) return false
      i = end + 1
    } else {
      if (!scanner.accept(value, i)) return false
      i++
    }
  }
  return scanner.complete
}
// The Mihomo logic parser counts every parenthesis, including regex escapes
// and character classes. A regex leaf must not escape its enclosing range.
export function coreBalanced(value: string): boolean {
  let depth = 0
  for (const ch of value) {
    if (ch === '(') depth++
    else if (ch === ')' && --depth < 0) return false
  }
  return depth === 0
}
export function validDomain(value: string, wildcard = false): boolean {
  const v = value.endsWith('.') ? value.slice(0, -1) : value
  if (!v || v.length > 253 || /[\s/:@#%\\,]/u.test(v)) return false
  const chars = wildcard ? /^[\p{L}\p{N}\p{M}_*?-]+$/u : /^[\p{L}\p{N}\p{M}_-]+$/u
  return v
    .split('.')
    .every(
      (label) =>
        label.length > 0 &&
        label.length <= 63 &&
        chars.test(label) &&
        !label.startsWith('-') &&
        !label.endsWith('-'),
    )
}
export function validLeaf(
  type: string,
  value: string,
  options: string[],
  config?: Mapping,
): boolean {
  const v = value.trim()
  if (!v || /[\r\n\0]/.test(value)) return false
  if (
    options.some((o) => !parameterChoices(type, [], config, v).includes(o)) ||
    new Set(options).size !== options.length ||
    (options.includes('src') && options.includes('no-resolve'))
  )
    return false
  if (type === 'NETWORK') return ['tcp', 'udp'].includes(v.toLowerCase())
  if (type === 'RULE-SET') return !config || Object.hasOwn(asMap(config['rule-providers']), v)
  if (ipTypes.has(type)) return !!ipPrefix(v)
  if (portTypes.has(type)) return validRanges(v, 65535, true)
  if (type === 'DSCP') return v === '*' || validRanges(v, 63)
  if (type === 'UID') return validRanges(v, 4294967295)
  if (type === 'IP-ASN' || type === 'SRC-IP-ASN') return /^\d+$/.test(v) && Number(v) <= 4294967295
  if (type === 'IN-TYPE')
    return v.split('/').every((part) => inboundTypes.includes(part.trim().toUpperCase()))
  if (['IN-NAME', 'IN-USER', 'REMATCH-NAME'].includes(type))
    return !v.includes(',') && v.split('/').every((part) => !!part.trim())
  return validPattern(type, v)
}

function validPattern(type: string, v: string): boolean {
  // Do not validate Mihomo's regexp dialect using JavaScript RegExp.
  // Regex may contain commas, ordinary payloads cannot.
  if (type.endsWith('-REGEX')) return regexLexicallyValid(v)
  if (type === 'DOMAIN' || type === 'DOMAIN-SUFFIX') return validDomain(v)
  if (type === 'DOMAIN-WILDCARD') return validDomain(v, true)
  if (type === 'DOMAIN-KEYWORD') return !/[\s/:@#%\\,]/u.test(v)
  return !v.includes(',')
}
