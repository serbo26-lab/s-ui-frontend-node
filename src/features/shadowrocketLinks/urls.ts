import { ipPrefix } from '@/plugins/ipPrefix'

export type BaseSettings = {
  subURI: string
  subDomain: string
  subShadowrocketIP: string
  subPort: string
  subPath: string
  subCertFile: string
  subKeyFile: string
}

// Match strings.TrimSpace in SettingService.Save. JS trim also strips a BOM
// and keeps U+0085, which would make the form disagree with the server.
export function trimSubscriptionIP(value: string) {
  const whitespace = /\p{White_Space}/u
  let start = 0
  let end = value.length
  while (start < end && whitespace.test(value[start])) start++
  while (end > start && whitespace.test(value[end - 1])) end--
  return value.slice(start, end)
}

// Mirror service.publicShadowrocketIP. Parse literals before URL can turn a
// hostname, a short IPv4 form or an octal octet into a plausible origin.
export function publicShadowrocketIP(value: string) {
  const bracketed = value.startsWith('[') && value.endsWith(']')
  const literal = bracketed ? value.slice(1, -1) : value
  const ip = ipPrefix(literal + (literal.includes(':') ? '/128' : '/32'))
  if (!ip || (bracketed && (ip.family !== 6 || ip.address !== literal))) return false

  const { address } = ip
  if (ip.family === 6) {
    // Match the canonical form for IPv4-mapped addresses. Exclude
    // multicast, unique-local and link-local prefixes by their first bits.
    const first = Number.parseInt(address.split(':')[0] || '0', 16)
    return address !== '::' && address !== '::1' && !/^::ffff:[\da-f]+:[\da-f]+$/.test(address) &&
      (first & 0xff00) !== 0xff00 && (first & 0xfe00) !== 0xfc00 && (first & 0xffc0) !== 0xfe80
  }
  const [a, b] = address.split('.').map(Number)
  return address !== '0.0.0.0' && address !== '255.255.255.255' &&
    a !== 127 && a !== 10 && !(a >= 224 && a <= 239) &&
    !(a === 169 && b === 254) && !(a === 192 && b === 168) &&
    !(a === 172 && b >= 16 && b <= 31) && !(a === 100 && b >= 64 && b <= 127)
}

function directBase(data: BaseSettings) {
  // A partial TLS configuration is rejected by the server, never downgraded.
  if (!!data.subCertFile !== !!data.subKeyFile || !data.subPath.startsWith('/')) return ''
  const domain = data.subDomain.trim()
  let host = domain || trimSubscriptionIP(data.subShadowrocketIP)
  if ((!domain || domain.includes(':')) && !publicShadowrocketIP(host)) return ''
  if (!host || /[\\/?#@]/.test(host) || !/^[1-9]\d{0,4}$/.test(data.subPort)) return ''
  if (host.includes(':') && !host.startsWith('[')) host = '[' + host + ']'
  const scheme = data.subCertFile ? 'https' : 'http'
  return scheme + '://' + host + ':' + data.subPort + data.subPath
}

export function previewBase(data: BaseSettings) {
  const raw = data.subURI.trim() || directBase(data)
  // Check before URL silently removes an empty port. A colon inside an
  // IPv6 literal or the path is valid.
  const authority = /^https?:\/\/([^/]+)/i.exec(raw)?.[1]
  if (!authority || authority.endsWith(':') || /[?#\\\s]|%(?![\da-f]{2})/i.test(raw)) return ''
  try {
    const url = new URL(raw)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        ['0.0.0.0', '[::]'].includes(url.hostname) || url.port === '0') return ''
    const href = url.href
    let end = href.length
    while (end > 0 && href[end - 1] === '/') end--
    return href.slice(0, end) + '/'
  } catch {
    return ''
  }
}

export function fitsQR(value: string) {
  return new TextEncoder().encode(value).length <= 2200
}

// The same responsive size as the panel QR dialog.
export function subscriptionQRSize(width: number) {
  if (width > 380) return 300
  if (width > 330) return 280
  return 250
}
