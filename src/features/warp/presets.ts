import { packetKeys, packetValue } from './packets'
import type { Options } from './types'

export const presetNames = ['default', 'alternative', 'minimal', 'variantB', 'custom'] as const
export type Preset = typeof presetNames[number]

const variantB = {
  jc: 12, jmin: 24, jmax: 1250,
  i2: '<b 0x0102030405060708>',
  i3: '<b 0x3e3f404142434445>',
  i4: '<b 0x7b7c7d7e7f808182>',
  i5: '<b 0xb8b9babbbcbdbebf>',
}

export function applyPreset(o: Options, defaults: Options, preset: Exclude<Preset, 'custom'>) {
  o.noise = true
  if (preset === 'variantB') Object.assign(o, variantB)
  else Object.assign(o, { jc: defaults.jc, jmin: defaults.jmin, jmax: defaults.jmax })
  o.initial = true
  o.custom_initial = false
  o.timings = preset !== 'minimal'
  if (o.timings) o.ranges = { ...defaults.ranges }
  o.extensions = true
  o.random_trailers = preset === 'default'
  o.disable_cookies = true
}

export function detectPreset(o: Options, defaults: Options): Preset {
  if (!o.noise || !o.initial || o.custom_initial || !o.extensions || !o.disable_cookies) return 'custom'
  if (o.timings && Object.entries(defaults.ranges).some(([key, value]) => o.ranges[key] !== value)) return 'custom'
  if (packetKeys.some(key => packetValue(o[key]))) {
    const matches = o.timings && !o.random_trailers && o.jc === variantB.jc && o.jmin === variantB.jmin &&
      o.jmax === variantB.jmax && packetKeys.every(key => packetValue(o[key]) === variantB[key])
    return matches ? 'variantB' : 'custom'
  }
  if (o.jc !== defaults.jc || o.jmin !== defaults.jmin || o.jmax !== defaults.jmax) return 'custom'
  // Disabled ranges are retained for manual editing and do not reach the subscription.
  if (!o.timings) return o.random_trailers ? 'custom' : 'minimal'
  return o.random_trailers ? 'default' : 'alternative'
}
