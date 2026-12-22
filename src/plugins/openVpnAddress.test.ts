import { expect, it } from 'vitest'
import { createEndpoint, EpTypes } from '@/types/endpoints'
import { checkOpenVpnAddress } from './openVpnAddress'

function check(address: unknown, mode = 'tls') {
  return checkOpenVpnAddress({ type: EpTypes.OpenVPNServer, address, mode })
}

it('starts each new server without a presumed subnet and preserves configured pools', () => {
  const first = createEndpoint(EpTypes.OpenVPNServer)
  expect(first.address).toEqual([])
  expect(checkOpenVpnAddress(first).error).toBeTruthy()
  first.address.push('192.0.2.1/24')
  expect(createEndpoint(EpTypes.OpenVPNServer).address).toEqual([])
  const pools = ['192.0.2.9/24', '2001:db8::17/64']
  const restored = createEndpoint(EpTypes.OpenVPNServer, { address: pools })
  expect(checkOpenVpnAddress(restored)).toEqual({})
  expect(restored.address).toEqual(pools)
})

it.each([undefined, null, '', 'bad/24', '192.0.2.1', '999.0.2.1/24', '192.0.2.01/24',
  '192.0.2.1/24/24', '2001:db8::z/64', '2001:db8::1/129', '2001:db8::1/64 ', 123,
])('rejects invalid addresses %j', address => {
  expect(check(address).error).toBe('types.openvpn.poolInvalid')
})

it('rejects empty pools and duplicate address families in either mode', () => {
  for (const mode of ['tls', 'static_key']) {
    for (const pools of [[], [null], ['192.0.2.1/24', '198.51.100.1/24'], ['2001:db8::1/64', '2001:db8:1::1/64']]) {
      expect(check(pools, mode).error).toBe('types.openvpn.poolInvalid')
    }
  }
})

it.each(['192.0.2.1/15', '192.0.2.1/30', '192.0.2.0/24', '192.0.2.255/24', '192.0.2.8/29', '192.0.2.15/29'])(
  'checks the TLS pool size and usable host for %s without limiting static-key tunnels', address => {
    expect(check(address).error).toBe('types.openvpn.poolHost')
    expect(check(address, 'static_key')).toEqual({})
  })

it.each(['192.0.2.1/16', '192.0.2.9/29', '192.0.2.14/29', '2001:db8::1/64', '2001:db8::/127'])(
  'accepts a valid pool %s', address => {
    expect(check(address)).toEqual({})
  })

it('warns when the IPv6 allocator has no lease and keeps existing static and client modes', () => {
  for (const address of ['2001:db8::1/127', '2001:db8::2/128']) {
    expect(check(address)).toEqual({ noLease: true })
    expect(check(address, 'static_key')).toEqual({})
  }
  expect(check('192.0.2.1/32', 'static_key')).toEqual({})
  expect(checkOpenVpnAddress({ type: EpTypes.OpenVPNClient })).toEqual({})
})
