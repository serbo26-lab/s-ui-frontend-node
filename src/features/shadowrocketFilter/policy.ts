// An approval always comes from a server candidate. A display label or an
// individual column is never enough to reconstruct one.
export interface Permit {
  source: string
  protocol: string
  transport: string
  tls: string
  role: 'direct' | 'exit' | 'hop' | 'standalone'
  endpoint: string
  signature: string
  profile?: number
}

export interface Policy { version: 1; enabled: boolean; allow: Permit[] }
export interface Candidate { rule: Permit; allowed: boolean; reason?: string; sni?: string; personalId?: number }
interface Source { source: string; index: number }
export interface Preview {
  count: number
  excluded: number
  deferred: number
  candidates: Candidate[]
  issues: string[]
  sources: Source[]
}

export const maxBytes = 512 * 1024
export const sourceKind = (p: Permit) => p.source.split('.')[0]
export const ruleId = (p: Permit) => [
  p.source, p.protocol, p.transport, p.tls, p.role, p.endpoint, p.signature, p.profile,
].join('|')

const count = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
const id = (v: string) => /^[1-9]\d*$/u.test(v) && Number.isSafeInteger(Number(v))
const remote = /^sub\.[a-f0-9]{64}$/u
const identity = (value: string) => {
  const [kind, ...parts] = value.split('.')
  if (kind === 'node') return parts.length === 2 && parts.every(id)
  if (kind === 'local' || kind === 'warp') return parts.length === 1 && id(parts[0])
  return /^(external|sub|personal)\.[a-f0-9]{64}$/u.test(value)
}

function endpoint(value: string) {
  const match = /^([a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*\.?|\[[0-9a-fA-F:.]+\]):([1-9]\d{0,4})$/u.exec(value)
  if (!match || match[1].length > 254 || Number(match[2]) > 65535 || match[1] === '0.0.0.0') return false
  if (!match[1].startsWith('[')) return true
  try {
    return new URL('https://' + match[1]).hostname !== '[::]'
  } catch {
    return false
  }
}

function validRole(p: Permit) {
  const kind = sourceKind(p)
  if (kind === 'personal') return p.role === 'direct' && p.protocol === 'wireguard' && p.transport === 'udp' && p.tls === 'none'
  if (p.role === 'direct') return kind !== 'warp'
  if (p.role === 'exit') {
    return (kind === 'node' || kind === 'local') && typeof p.profile === 'number' &&
      p.profile > 0 && Number.isSafeInteger(p.profile) && p.protocol === 'vless' && p.transport === 'ws' && p.tls === 'none'
  }
  return (p.role === 'hop' || p.role === 'standalone') &&
    kind === 'warp' && p.protocol === 'wireguard' && p.transport === 'udp' && p.tls === 'none'
}

function validPermit(p: Permit) {
  if (!p || typeof p !== 'object' || Object.keys(p).length !== (p.role === 'exit' ? 8 : 7)) return false
  return typeof p.source === 'string' && identity(p.source) && typeof p.endpoint === 'string' && endpoint(p.endpoint) &&
    typeof p.signature === 'string' && /^[a-f0-9]{64}$/u.test(p.signature) &&
    ['vless', 'vmess', 'ss', 'snell', 'socks5', 'http', 'tuic', 'trojan', 'anytls', 'hysteria', 'hysteria2', 'wireguard'].includes(p.protocol) &&
    ['tcp', 'ws', 'httpupgrade', 'grpc', 'http', 'udp', 'quic', 'h2'].includes(p.transport) &&
    ['none', 'tls', 'reality', 'insecure'].includes(p.tls) && validRole(p)
}

export function readPolicy(raw: string): Policy | undefined {
  try {
    if (new TextEncoder().encode(raw).length > maxBytes) return
    const model: Policy = JSON.parse(raw)
    if (model?.version !== 1 || typeof model.enabled !== 'boolean' || !Array.isArray(model.allow) ||
      Object.keys(model).length !== 3 || !model.allow.every(validPermit)) return
    // JSON.parse collapses repeated keys and normalizes fractional numbers.
    // Count member separators outside quoted strings (including IPv6 addresses).
    const syntax = raw.replace(/"(?:[^"\\]|\\.)*"/gu, '')
    const members = model.allow.reduce((total, p) => total + Object.keys(p).length, 3)
    if (syntax.split(':').length !== members + 1 || /\d[.eE]/u.test(syntax)) return
    if (new Set(model.allow.map(ruleId)).size !== model.allow.length) return
    return model
  } catch {
    return undefined
  }
}

export function readPreview(obj: Partial<Preview>): Preview | undefined {
  const { count: shown, excluded, deferred } = obj
  if (!count(shown) || !count(excluded) || !count(deferred)) return
  const candidates = obj.candidates ?? []
  const sources = obj.sources ?? []
  const issues = obj.issues ?? []
  if (!Array.isArray(candidates) || !Array.isArray(sources) || !Array.isArray(issues)) return
  if (sources.some(s => !s || !count(s.index) || typeof s.source !== 'string' || !remote.test(s.source))) return
  if (issues.some(s => typeof s !== 'string') || candidates.some(c => !c || !validPermit(c.rule) ||
    typeof c.allowed !== 'boolean' || (c.reason !== undefined && typeof c.reason !== 'string') ||
    (c.personalId !== undefined && (sourceKind(c.rule) !== 'personal' || !count(c.personalId) || !c.personalId)) ||
    (c.sni !== undefined && typeof c.sni !== 'string'))) return
  return { count: shown, excluded, deferred, candidates, sources, issues }
}
