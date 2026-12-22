import type { Options } from './types'

export const presetNames = ['default', 'alternative', 'minimal', 'custom'] as const
export type Preset = typeof presetNames[number]

export function applyPreset(o: Options, defaults: Options, preset: Exclude<Preset, 'custom'>) {
  o.noise = true
  o.jc = defaults.jc
  o.jmin = defaults.jmin
  o.jmax = defaults.jmax
  o.initial = true
  o.custom_initial = false
  o.timings = preset !== 'minimal'
  if (o.timings) o.ranges = { ...defaults.ranges }
  o.extensions = true
  o.random_trailers = preset === 'default'
  o.disable_cookies = true
}

export function detectPreset(o: Options, defaults: Options): Preset {
  if (!o.noise || o.jc !== defaults.jc || o.jmin !== defaults.jmin || o.jmax !== defaults.jmax) return 'custom'
  if (!o.initial || o.custom_initial || !o.extensions || !o.disable_cookies) return 'custom'
  // Disabled ranges are retained for manual editing and do not reach the subscription.
  if (!o.timings) return o.random_trailers ? 'custom' : 'minimal'
  if (Object.entries(defaults.ranges).some(([key, value]) => o.ranges[key] !== value)) return 'custom'
  return o.random_trailers ? 'default' : 'alternative'
}
