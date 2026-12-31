import type { InitialDraft } from './initial'
import { numeric, type Generator, type Options } from './types'
import { singleLine } from './packets'

export type GeneratorAction = 'set' | 'regenerate' | 'clear'
export const idFields = ['branch', 'tag', 'call_id'] as const
export const kinds = ['dns_edns0', 'stun_priority', 'stun_fingerprint', 'sip_options']

function attribute(o: Options) {
  if (o.i1_generator?.kind === 'stun_priority') return 'priority'
  if (o.i1_generator?.kind === 'stun_fingerprint') return 'fingerprint'
  return o.i1_mode === 'stun' && !o.i1_software ? 'none' : 'software'
}

function generatedIDs(expression = '') {
  const hex = /^<b 0x([0-9a-f]+)>$/i.exec(expression)?.[1]
  if (!hex || hex.length > 2700) return []
  const text = hex.replace(/../g, pair => String.fromCodePoint(Number.parseInt(pair, 16)))
  return /branch=z9hG4bK([a-f0-9]{16})\r\n.*\r\n.*\r\n.*;tag=([a-f0-9]{16})\r\nCall-ID: ([a-f0-9]{16})@/i.exec(text)?.slice(1) ?? []
}

export function generatorDraft(o: Options) {
  const g = o.i1_generator
  const sip = g?.kind === 'sip_options' ? g : undefined
  const ids = sip?.auto_ids ? generatedIDs(o.i1) : []
  return {
    edns: g?.kind === 'dns_edns0',
    udpSize: g?.kind === 'dns_edns0' ? g.udp_size : 1232,
    attribute: attribute(o),
    priority: g?.kind === 'stun_priority' ? g.priority : 1862270975,
    sipDomain: sip?.domain ?? 'example.com',
    host: sip?.host ?? 'client.example.test',
    port: sip?.port ?? 5060,
    auto: sip?.auto_ids ?? true,
    branch: sip?.branch ?? ids[0] ?? '',
    tag: sip?.tag ?? ids[1] ?? '',
    call_id: sip?.call_id ?? ids[2] ?? '',
  }
}

export function generatorMode(g: Generator): 'dns' | 'stun' | 'sip' | 'manual' {
  switch (g.kind) {
    case 'dns_edns0': return 'dns'
    case 'stun_priority':
    case 'stun_fingerprint': return 'stun'
    case 'sip_options': return 'sip'
    default: return 'manual'
  }
}

export function generatorFor(d: InitialDraft): Generator | undefined {
  if (d.mode === 'dns' && d.edns) {
    return { kind: 'dns_edns0', domain: d.dns.trim(), query: d.query, udp_size: Number(d.udpSize) }
  }
  if (d.mode === 'stun') {
    if (d.attribute === 'priority') return { kind: 'stun_priority', priority: Number(d.priority) }
    if (d.attribute === 'fingerprint') return { kind: 'stun_fingerprint' }
  }
  if (d.mode === 'sip') {
    const ids = d.auto ? {} : { branch: d.branch, tag: d.tag, call_id: d.call_id }
    return { kind: 'sip_options', domain: d.sipDomain.trim(), host: d.host.trim(), port: Number(d.port), auto_ids: d.auto, ...ids }
  }
}

export function renewGenerator(d: InitialDraft, o: Options) {
  const g = generatorFor(d)
  const old = o.i1_generator
  if (g?.kind === 'stun_fingerprint') return old?.kind === g.kind
  return g?.kind === 'sip_options' && g.auto_ids && old?.kind === g.kind && old.auto_ids &&
    g.domain === old.domain && g.host === old.host && g.port === old.port
}

// Use a suffix to keep the browser from treating numeric labels as an IPv4 address.
export function asciiName(value: string) {
  const name = value.trim().replace(/[。．｡]/g, '.').replace(/\.$/, '')
  if (!name.includes('.') || !/^[\p{L}\p{N}\p{M}.-]+$/u.test(name)) return ''
  try {
    const ascii = new URL('https://' + name + '.invalid/').hostname.slice(0, -8)
    if (ascii.length > 253 || /^[\d.]+$/.test(ascii)) return ''
    return ascii.split('.').every(part => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)) ? ascii : ''
  } catch {
    return ''
  }
}

// The request line and To contain the domain. Via, From and Call-ID contain the host.
export function sipLength(d: InitialDraft) {
  return 207 + 2 * asciiName(d.sipDomain).length + 3 * asciiName(d.host).length + String(Number(d.port)).length
}

export function generatorProblem(d: InitialDraft) {
  if (d.mode === 'dns' && d.edns && !numeric(d.udpSize, 512, 65535)) return 'edns_size'
  if (d.mode === 'stun' && d.attribute === 'priority' && !numeric(d.priority, 1, 2147483647)) return 'stun_priority'
  if (d.mode !== 'sip') return
  if (!asciiName(d.sipDomain) || !singleLine(d.sipDomain)) return 'sip_domain'
  if (!asciiName(d.host) || !singleLine(d.host)) return 'sip_host'
  if (!numeric(d.port, 1, 65535)) return 'sip_port'
  if (!d.auto && idFields.some(key => !/^[0-9a-f]{16}$/i.test(d[key]))) return 'sip_ids'
  if (sipLength(d) > 1350) return 'initial_too_large'
}
