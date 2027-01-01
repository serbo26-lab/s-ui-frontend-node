import { packetKeys, packetValue } from './packets'
import type { Options } from './types'

export const presetNames = ['default', 'alternative', 'minimal', 'custom'] as const
export type Preset = typeof presetNames[number]

const alternative = { jc: 6, jmin: 10, jmax: 50, random_trailers: false }

export function applyPreset(o: Options, defaults: Options, preset: Exclude<Preset, 'custom'>, independentI1 = false) {
  const values = preset === 'default' ? defaults : alternative
  o.noise = true
  o.jc = values.jc
  o.jmin = values.jmin
  o.jmax = values.jmax
  o.initial = true
  if (!independentI1) o.custom_initial = false
  for (const key of packetKeys) {
    if (preset === 'default' && defaults[key]) o[key] = defaults[key]
    else delete o[key]
  }
  o.timings = preset !== 'minimal'
  if (o.timings) o.ranges = { ...defaults.ranges }
  o.extensions = true
  o.random_trailers = values.random_trailers
  o.disable_cookies = true
}

function matchesNoise(o: Options, values: typeof alternative) {
  return o.jc === values.jc && o.jmin === values.jmin && o.jmax === values.jmax && o.random_trailers === values.random_trailers
}

export function matchesRanges(o: Options, defaults: Options) {
  return Object.entries(defaults.ranges).every(([key, value]) => o.ranges?.[key] === value)
}

export function detectPreset(o: Options, defaults: Options, independentI1 = false): Preset {
  if (!o.noise || !o.initial || (!independentI1 && o.custom_initial) || !o.extensions || !o.disable_cookies) return 'custom'
  // Disabled ranges are retained for manual editing and do not reach the subscription.
  if (o.timings && !matchesRanges(o, defaults)) return 'custom'
  if (o.timings && matchesNoise(o, defaults) && packetKeys.every(key => packetValue(o[key]) === packetValue(defaults[key]))) {
    return 'default'
  }
  if (!matchesNoise(o, alternative) || packetKeys.some(key => packetValue(o[key]))) return 'custom'
  return o.timings ? 'alternative' : 'minimal'
}
