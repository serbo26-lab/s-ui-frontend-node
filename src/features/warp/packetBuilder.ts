import { packetKeys, packetValue, tagBytes, type PacketKey } from './packets'
import { numeric, type Options } from './types'

export type PacketSet = Record<PacketKey, string>
export type PacketMode = 'manual' | 'fixed' | 'random' | 'disabled'
export interface Plan {
  mode: PacketMode
  count: number
  sizes: number[]
  sameSize: boolean
  distinct: boolean
}

export function packets(o: Options): PacketSet {
  return { i2: o.i2 ?? '', i3: o.i3 ?? '', i4: o.i4 ?? '', i5: o.i5 ?? '' }
}

export function packetSize(packet: string) {
  return tagBytes(packetValue(packet))
}

export function packetTotal(set: PacketSet) {
  return Object.values(set).reduce((sum, value) => sum + packetSize(value), 0)
}

export function planValid(p: Plan, limit: number) {
  if (p.mode === 'disabled') return true
  const n = p.sameSize ? 1 : p.count
  return numeric(p.count, 1, 4) && p.sizes.length >= n && p.sizes.slice(0, n).every(size => numeric(size, 1, limit))
}

export function randomHex(n: number) {
  const data = crypto.getRandomValues(new Uint8Array(n))
  return Array.from(data, b => b.toString(16).padStart(2, '0')).join('')
}

function fixedBytes(n: number) {
  return '<b 0x' + randomHex(n) + '>'
}

function fresh(n: number, used: Set<string>) {
  for (let attempt = 0; attempt < 16; attempt++) {
    const packet = fixedBytes(n)
    if (!used.has(packet)) {
      used.add(packet)
      return packet
    }
  }
  throw new Error('warp_generator_failed')
}

export function generatePackets(p: Plan, limit: number): PacketSet {
  const result = { i2: '', i3: '', i4: '', i5: '' }
  if (p.mode === 'disabled') return result
  if (p.mode === 'manual' || !planValid(p, limit)) throw new Error('warp_invalid')
  const used = new Set<string>()
  const shared = p.mode === 'fixed' && p.sameSize && !p.distinct ? fixedBytes(p.sizes[0]) : ''
  packetKeys.slice(0, p.count).forEach((key, index) => {
    const n = p.sizes[p.sameSize ? 0 : index]
    result[key] = p.mode === 'random' ? '<r ' + n + '>' : shared || fresh(n, used)
  })
  return result
}
