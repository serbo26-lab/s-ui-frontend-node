import { ipPrefix } from '@/plugins/ipPrefix'
import {
  asMap,
  logicalTypes,
  mapping,
  parseCondition,
  ruleTypes,
  scalarText,
  type Mapping,
  type Value,
} from './model'
import { validLeaf } from './ruleValidation'
import { leafParts, validConditions } from './logical'

export const vehicles = ['inline', 'http', 'file']
export const behaviors = ['domain', 'ipcidr', 'classical']
export const formats = ['yaml', 'text', 'mrs']
export const httpExtras = ['interval', 'size-limit', 'proxy']

// Mihomo keeps a single DNS policy key intact. Lists in DNS and sniffer
// use comma-separated names up to the next colon.
export function ruleSetNames(entry: string, policyKey = false): string[] {
  if (!/^rule-set:/i.test(entry)) return []
  if (policyKey && !entry.includes(',')) return [entry.slice(9)]
  return entry.split(':', 2)[1]!.split(',')
}

export function payloadExample(behavior: string) {
  if (behavior === 'ipcidr') return '192.0.2.0/24\n2001:db8::/32'
  if (behavior === 'classical') return 'DOMAIN-SUFFIX,example.test\nDST-PORT,443'
  return '+.example.test\nservice.test'
}

function validClassical(raw: string): boolean {
  const part = parseCondition('(' + raw + ')')
  if (
    !part ||
    !ruleTypes.includes(part.type) ||
    ['MATCH', 'RULE-SET', 'SUB-RULE'].includes(part.type)
  )
    return false
  if (logicalTypes.includes(part.type)) return validConditions(part.type, part.children, 0, {})
  const { value, options } = leafParts(part)
  return validLeaf(part.type, value, options)
}

function badPayload(value: Value, behavior: string) {
  if (!Array.isArray(value)) return 'payload'
  const invalid = value.findIndex((line) => {
    if (typeof line !== 'string' || !line.trim()) return true
    if (behavior === 'ipcidr') return !ipPrefix(line)
    if (behavior === 'classical') return !validClassical(line)
    return /[/\s,]/.test(line) || line.includes('..')
  })
  return invalid < 0 ? '' : 'payload #' + (invalid + 1)
}

export function headerMap(value: Value | undefined): boolean {
  return (
    mapping(value) &&
    Object.entries(value).every(
      ([key, vals]) =>
        /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key) &&
        Array.isArray(vals) &&
        vals.every((s) => typeof s === 'string' && !/[\r\n]/.test(s)),
    )
  )
}

function badHttp(provider: Mapping) {
  try {
    const raw = scalarText(provider.url)
    if (!/^https?:\/\/[^/\s]/i.test(raw) || /[\r\n]/.test(raw)) return 'url'
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'url'
  } catch {
    return 'url'
  }
  for (const key of ['interval', 'size-limit']) {
    const field = provider[key]
    if (
      field !== undefined &&
      (!/^\d+$/.test(scalarText(field)) || !Number.isSafeInteger(Number(field)))
    )
      return key
  }
  if (provider.header !== undefined && !headerMap(provider.header)) return 'header'
  return ''
}

export function providerIssue(value: Value): string {
  const p = asMap(value),
    type = scalarText(p.type),
    behavior = scalarText(p.behavior)
  if (!vehicles.includes(type)) return 'type'
  if (!behaviors.includes(behavior)) return 'behavior'
  if (p.format !== undefined && !formats.includes(scalarText(p.format))) return 'format'
  if (type !== 'inline' && behavior === 'classical' && p.format === 'mrs') return 'format'
  if (type === 'file' && !scalarText(p.path).trim()) return 'path'
  if (type === 'inline' && (!Array.isArray(p.payload) || !p.payload.length)) return 'payload'
  if (p.payload !== undefined) {
    const issue = badPayload(p.payload, behavior)
    if (issue) return issue
  }
  return type === 'http' ? badHttp(p) : ''
}

function removeInactiveFields(out: Mapping, original: Mapping) {
  if (out.type === 'inline') {
    for (const key of ['path', 'format', 'path-in-bundle']) {
      if (original.type !== 'inline' || !(key in original)) delete out[key]
    }
  }
  if (out.type !== 'http') {
    for (const key of ['url', ...httpExtras, 'header']) {
      if (original.type === 'http' || !(key in original)) delete out[key]
    }
  }
}
export function normalizeProvider(p: Mapping, original: Mapping) {
  const out = { ...p }
  removeInactiveFields(out, original)
  for (const key of ['path', 'format', 'path-in-bundle', ...httpExtras]) {
    if (out[key] === '' && original[key] !== '') delete out[key]
  }
  for (const key of ['interval', 'size-limit']) {
    if (out[key] !== original[key] && /^\d+$/.test(scalarText(out[key])))
      out[key] = Number(out[key])
  }
  return out
}
