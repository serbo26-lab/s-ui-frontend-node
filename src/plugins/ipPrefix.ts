export interface IpPrefix {
  family: 4 | 6
  address: string
  bits: number
}

function ipv4(value: string) {
  const parts = value.split('.')
  return parts.length === 4 && parts.every(x => /^(0|[1-9]\d{0,2})$/.test(x) && Number(x) <= 255)
}

// Parse a single literal prefix locally. The URL constructor only validates
// and canonicalizes IPv6 text, including an optional IPv4 suffix.
export function ipPrefix(value: unknown): IpPrefix | undefined {
  if (typeof value !== 'string') return
  const parts = value.split('/')
  if (parts.length !== 2) return
  const [address, length] = parts
  if (!/^(0|[1-9]\d{0,2})$/.test(length)) return
  const bits = Number(length)
  if (ipv4(address)) return bits <= 32 ? { family: 4, address, bits } : undefined
  if (!address.includes(':') || !/^[a-fA-F0-9:.]+$/.test(address) || bits > 128) return
  try {
    const host = new URL('https://[' + address + ']/').hostname
    if (host.startsWith('[')) return { family: 6, address: host.slice(1, -1), bits }
  } catch {
    return undefined
  }
}
