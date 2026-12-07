import { asMap, type Mapping } from './model'
import { parameterChoices } from './ruleChoices'

const ipTypes = new Set(['IP-CIDR', 'IP-CIDR6', 'SRC-IP-CIDR', 'IP-SUFFIX', 'SRC-IP-SUFFIX'])
const portTypes = new Set(['DST-PORT', 'SRC-PORT', 'IN-PORT'])
function ipv4(value: string): boolean {
  const parts = value.split('.')
  return parts.length === 4 && parts.every((x) => /^(0|[1-9]\d{0,2})$/.test(x) && Number(x) <= 255)
}
function prefix(value: string): boolean {
  const parts = value.split('/')
  if (parts.length !== 2) return false
  const [address = '', bits = ''] = parts
  if (!/^(0|[1-9]\d{0,2})$/.test(bits)) return false
  if (ipv4(address)) return Number(bits) <= 32
  if (!address.includes(':') || !/^[a-fA-F0-9:.]+$/.test(address) || Number(bits) > 128)
    return false
  try {
    return new URL('https://[' + address + ']/').hostname.startsWith('[')
  } catch {
    return false
  }
}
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
  for (let i = 0; i < value.length; i++) if (!scanner.accept(value, i)) return false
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
  if (ipTypes.has(type)) return prefix(v)
  if (portTypes.has(type))
    return v.split('/').every((part) => {
      const m = /^(\d{1,5})(?:\s*-\s*(\d{1,5}))?$/.exec(part.trim())
      return (
        !!m &&
        Number(m[1]) <= 65535 &&
        Number(m[2] ?? m[1]) <= 65535 &&
        Number(m[1]) <= Number(m[2] ?? m[1])
      )
    })
  // Do not validate Mihomo's regexp dialect using JavaScript RegExp.
  // Regex may contain commas, ordinary payloads cannot.
  if (type.endsWith('-REGEX')) return regexLexicallyValid(v)
  if (type === 'DOMAIN' || type === 'DOMAIN-SUFFIX') return validDomain(v)
  if (type === 'DOMAIN-WILDCARD') return validDomain(v, true)
  if (type === 'DOMAIN-KEYWORD') return !/[\s/:@#%\\,]/u.test(v)
  return !v.includes(',')
}

// S-UI uses Go regexp (RE2), whereas the client accepts regexp2. Only
// flag definite dialect differences; neither validator executes a pattern.
export function serverFilterCompatible(value: string): boolean {
  return (
    regexLexicallyValid(value) &&
    !/\(\?(?:[=!]|<[=!]|>|\(|#|')|(?:^|[^\\])\\[1-9]|(?:^|[^\\])\\k[<{']/.test(value) &&
    !value.includes(String.fromCodePoint(96))
  )
}
