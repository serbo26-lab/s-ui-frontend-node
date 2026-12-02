import { expect, it } from 'vitest'
import { validAddress } from './nodeAddresses'

it('accepts IPv4 members and rejects endpoints, subnets and ambiguous input', () => {
  expect(validAddress('192.0.2.1')).toBe(true)
  expect(validAddress(' 198.51.100.2 ')).toBe(true)
  for (const value of ['0.0.0.0', '127.0.0.1', '224.0.0.1', '169.254.1.1', '192.0.2.256', '192.0.2.01', '192.0.2.1:443', '192.0.2.1/32', '::1', 'node.example']) {
    expect(validAddress(value), value).toBe(false)
  }
})
