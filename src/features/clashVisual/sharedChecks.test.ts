import { describe, expect, it } from 'vitest'
import { defaults, readSchedule, validSharedChecks } from './sharedChecks'

describe('Shared proxy checks', () => {
  it('accepts defaults and servers without the option', () => {
    expect(validSharedChecks(undefined)).toBe(true)
    expect(validSharedChecks(JSON.stringify(defaults))).toBe(true)
    expect(validSharedChecks(JSON.stringify({ enabled: true, interval: 1, timeout: 999 }))).toBe(true)
  })

  it('keeps partially edited values visible but blocks saving', () => {
    for (const patch of [{ interval: '' }, { timeout: '' }, { interval: 0 }, { interval: 86401 },
      { interval: 2.5 }, { timeout: 1.5 }, { timeout: -1 }, { timeout: 60000 }]) {
      const draft = { ...defaults, enabled: true, ...patch }
      const raw = JSON.stringify(draft)
      expect(readSchedule(raw)).toEqual(draft)
      expect(validSharedChecks(raw)).toBe(false)
    }
  })

  it.each(['', 'false', 'null', '{}', '{', '{"enabled":"true","interval":1,"timeout":1}'])(
    'rejects malformed schedules (%s)', raw => expect(validSharedChecks(raw)).toBe(false),
  )
})
