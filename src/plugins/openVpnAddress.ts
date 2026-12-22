import { EpTypes } from '@/types/endpoints'
import { ipPrefix, type IpPrefix } from './ipPrefix'

interface ServerFields {
  type?: unknown
  mode?: unknown
  address?: unknown
}

interface PoolCheck {
  error?: 'types.openvpn.poolInvalid' | 'types.openvpn.poolHost'
  noLease?: boolean
}

export function addressList(raw: unknown): unknown[] {
  return Array.isArray(raw) ? raw : [raw]
}

// sing-openvpn configures the IPv4 TLS pool from the network and then
// reserves the operator's address. Neither end of the network is a host.
function usableHost({ address, bits }: IpPrefix) {
  if (bits < 16 || bits > 29) return false
  const value = address.split('.').reduce((n, octet) => n * 256 + Number(octet), 0)
  const size = 2 ** (32 - bits)
  const host = value % size
  return host !== 0 && host !== size - 1
}

// The allocator starts at the second address and skips the server. These
// are valid prefixes in the core, so warn without rewriting a saved profile.
function noIpv6Lease({ address, bits }: IpPrefix) {
  return bits === 128 || (bits === 127 && /[13579bdf]$/i.test(address))
}

export function checkOpenVpnAddress(endpoint: ServerFields): PoolCheck {
  if (endpoint.type !== EpTypes.OpenVPNServer) return {}
  const addresses = addressList(endpoint.address)
  if (addresses.length < 1 || addresses.length > 2) return { error: 'types.openvpn.poolInvalid' }
  const families = new Set<number>()
  const check: PoolCheck = {}
  for (const value of addresses) {
    const prefix = ipPrefix(value)
    if (!prefix || families.has(prefix.family)) return { error: 'types.openvpn.poolInvalid' }
    families.add(prefix.family)
    // Static-key tunnels have local addresses and no TLS client pool.
    if (endpoint.mode === 'static_key') continue
    if (prefix.family === 4 && !usableHost(prefix)) return { error: 'types.openvpn.poolHost' }
    if (prefix.family === 6 && noIpv6Lease(prefix)) check.noLease = true
  }
  return check
}
