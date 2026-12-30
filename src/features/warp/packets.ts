import type { Options } from './types'

export const packetKeys = ['i2', 'i3', 'i4', 'i5'] as const
export type PacketKey = typeof packetKeys[number]

export function singleLine(value: string) {
  return !/[\p{Cc}\u2028\u2029]/u.test(value)
}

export function packetValue(value?: string | null) {
  return value && singleLine(value) ? value.trim() : value ?? ''
}

export function randomLimit(o: Options) {
  return o.timings || (o.extensions && (o.random_trailers || o.disable_cookies)) ? 1350 : 1000
}

export function tagBytes(value: string) {
  const hex = /^<b 0x([0-9a-fA-F]+)>$/.exec(value)?.[1]
  if (hex) return hex.length % 2 === 0 ? hex.length / 2 : 0
  const size = Number(/^<r[cd]? (\d+)>$/.exec(value)?.[1])
  return size >= 1 && size <= 1350 ? size : 0
}

export function packetProblem(o: Options, key: PacketKey) {
  const value = packetValue(o[key])
  if (!value) return
  if (!singleLine(value)) return 'packet'
  if (!o.initial) return
  const size = tagBytes(value)
  if (!size || size > 1350 || !/^<(?:b|r) /.test(value)) return 'packet'
  if (randomLimit(o) === 1350) return
  if (value.startsWith('<r ') && size > 1000) return 'packetLegacy'
  if (packetKeys.slice(0, packetKeys.indexOf(key)).some(k => !packetValue(o[k]))) return 'packetGap'
}

export function packetMessage(message: string) {
  const match = /\bwarp_packet(_gap)?_(i[2-5])\b/.exec(message)
  if (match) return { code: match[1] ? 'packetGap' : 'packet', field: match[2].toUpperCase() }
}
