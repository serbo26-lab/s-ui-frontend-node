import type { Condition } from './model'
import { cidrMatch, parseIP, type Truth } from './address'

export interface Packet {
  domain: string; network: string; ip?: string; sourceIP?: string; port?: number; sourcePort?: number; inPort?: number
  unresolvedIP?: boolean; geoIP?: string[]; sourceGeoIP?: string[]; geoSite?: string[]; siteMatches?: Record<string, boolean>
}

function portMatch(port: number | undefined, value: string): Truth {
  if (port === undefined || !Number.isInteger(port) || port < 0 || port > 65535) return
  const range = /^(\d+)(?:-(\d+))?$/.exec(value)
  if (!range) return
  const start = Number(range[1]), end = Number(range[2] ?? range[1])
  if (start > end || end > 65535) return
  return port >= start && port <= end
}

// Public address classes, compared as prefixes without reparsing CIDR strings for each rule.
function localAddress(address: string): Truth {
  const parsed = parseIP(address)
  if (!parsed) return
  const n = parsed.n
  if (parsed.bits === 128) {
    return n <= 1n || n >> 121n === 126n || n >> 120n === 255n || n >> 118n === 1018n
  }
  return n === 0n || n >> 24n === 10n || n >> 24n === 127n || n >> 20n === 0xac1n || n >> 16n === 0xc0a8n || n >> 16n === 0xa9fen || n >> 28n === 14n
}

function siteMatch(value: string, packet: Packet): Truth {
  if (!packet.domain) return
  if (packet.geoSite !== undefined) return packet.geoSite.some(x => x.toLowerCase() === value)
  if (packet.siteMatches && Object.hasOwn(packet.siteMatches, value)) return packet.siteMatches[value]
}

function geoMatch(condition: Condition, packet: Packet): Truth {
  const parts = condition.value.toLowerCase().split(',').map(x => x.trim())
  const country = parts[0] ?? ''
  if (parts.slice(1).some(x => !['src', 'no-resolve'].includes(x))) return
  const source = condition.type === 'SRC-GEOIP' || parts.includes('src')
  const address = source ? packet.sourceIP : packet.ip
  if (!address && !source && packet.unresolvedIP && parts.includes('no-resolve')) return false
  if (!address || !parseIP(address)) return
  if (country === 'lan') return localAddress(address)
  const codes = source ? packet.sourceGeoIP : packet.geoIP
  return codes?.some(x => x.toLowerCase() === country)
}

function rangeMatch(condition: Condition, packet: Packet): Truth {
  const parts = condition.value.split(',').map(x => x.trim())
  if (parts.slice(1).some(x => !['src', 'no-resolve'].includes(x))) return
  const source = condition.type === 'SRC-IP-CIDR' || parts.slice(1).includes('src')
  if (!source && !packet.ip && packet.unresolvedIP && parts.slice(1).includes('no-resolve')) return false
  return cidrMatch(source ? packet.sourceIP : packet.ip, parts[0] ?? '')
}

function logicalMatch(condition: Condition, packet: Packet): Truth {
  const children = condition.children.map(x => matchCondition(x, packet))
  if (condition.type === 'AND' && children.length) {
    if (children.includes(false)) return false
    if (children.every(x => x === true)) return true
  }
  if (condition.type === 'OR' && children.length) {
    if (children.includes(true)) return true
    if (children.every(x => x === false)) return false
  }
  if (condition.type === 'NOT' && children.length === 1 && children[0] !== undefined) return !children[0]
}

export function matchCondition(condition: Condition, packet: Packet): Truth {
  const value = condition.value.toLowerCase(), domain = packet.domain.toLowerCase().replace(/\.$/, '')
  switch (condition.type) {
    case 'DOMAIN': return domain ? domain === value : undefined
    case 'DOMAIN-SUFFIX': return domain ? domain === value || domain.endsWith('.' + value) : undefined
    case 'DOMAIN-KEYWORD': return domain ? domain.includes(value) : undefined
    case 'NETWORK': return packet.network.toLowerCase() === value
    case 'MATCH': return true
    case 'GEOSITE': return siteMatch(value, packet)
    case 'GEOIP': case 'SRC-GEOIP': return geoMatch(condition, packet)
    case 'IP-CIDR': case 'IP-CIDR6': case 'SRC-IP-CIDR': return rangeMatch(condition, packet)
    case 'DST-PORT': return portMatch(packet.port, condition.value)
    case 'SRC-PORT': return portMatch(packet.sourcePort, condition.value)
    case 'IN-PORT': return portMatch(packet.inPort, condition.value)
    default: return logicalMatch(condition, packet)
  }
}
