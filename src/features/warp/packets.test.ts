import { expect, it } from 'vitest'
import { packetKeys, packetMessage, packetProblem, packetValue } from './packets'
import type { Options } from './types'

const active = {
  initial: true, timings: false, extensions: false, random_trailers: true, disable_cookies: false,
} as Options

it('accepts one fixed or random packet of 1–1350 bytes and preserves its contents', () => {
  for (const value of ['<r 1>', '<r 1350>', '<b 0x00aA>', '<b 0x' + 'Ab'.repeat(1350) + '>']) {
    expect(packetValue('  ' + value + ' ')).toBe(value)
    expect(packetProblem({ ...active, timings: true, i2: value, i3: value }, 'i3')).toBeUndefined()
  }
  expect(packetValue(null)).toBe('')
  expect(packetValue('    ')).toBe('')
})

it('rejects malformed, oversized and multiline packets', () => {
  for (const value of ['<r 0>', '<r 1351>', '<r -2>', '<r +2>', '<r 3.5>', '<b 0x>', '<b 0xA>', '<b 0xGG>',
    '<b 0x' + 'aa'.repeat(1351) + '>', '<t>', '<r 8>\n', '\t<r 8>', '<r 8>\u2029', '<r 8>\0', '<r 8><r 2>', 'x<r 8>']) {
    expect(packetProblem({ ...active, i2: value }, 'i2')).toBe('packet')
  }
  expect(packetProblem({ ...active, initial: false, i5: 'draft' }, 'i5')).toBeUndefined()
})

it('checks gaps against the effective AWG version and identifies the field in server errors', () => {
  const sparse = { ...active, i5: '<r 8>' }
  expect(packetProblem(sparse, 'i5')).toBe('packetGap')
  expect(packetProblem({ ...sparse, timings: true }, 'i5')).toBeUndefined()
  expect(packetProblem({ ...sparse, extensions: true }, 'i5')).toBeUndefined()
  expect(packetProblem({ ...sparse, extensions: true, random_trailers: false }, 'i5')).toBe('packetGap')
  expect(packetProblem({ ...sparse, extensions: true, random_trailers: false, disable_cookies: true }, 'i5')).toBeUndefined()
  for (const key of packetKeys) {
    expect(packetMessage(': warp_packet_' + key)).toEqual({ code: 'packet', field: key.toUpperCase() })
    expect(packetMessage('warp_packet_gap_' + key)).toEqual({ code: 'packetGap', field: key.toUpperCase() })
  }
  expect(packetMessage('warp_packet_i6')).toBeUndefined()
})
