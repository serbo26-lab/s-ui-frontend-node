import { expect, it } from 'vitest'
import { initialDraft, initialProblem, manualBytes, modes, setInitial } from './initial'
import { packetKeys, packetProblem } from './packets'
import type { Options } from './types'

const legacy = { initial: true, custom_initial: false, domain: '', timings: false, extensions: false } as Options
const modern = { ...legacy, extensions: true, disable_cookies: true }

it('limits each random tag using the effective device, including when only AWG 3.1 is active', () => {
  for (const key of packetKeys) {
    const o = { ...legacy, i2: '<r 1>', i3: '<r 1>', i4: '<r 1>', i5: '<r 1>' }
    o[key] = '<r 1000>'
    expect(packetProblem(o, key)).toBeUndefined()
    o[key] = '<r 1001>'
    expect(packetProblem(o, key)).toBe('packetLegacy')
    expect(packetProblem({ ...o, timings: true }, key)).toBeUndefined()
    expect(packetProblem({ ...o, extensions: true, disable_cookies: true }, key)).toBeUndefined()
    o[key] = '<b 0x' + 'ab'.repeat(1350) + '>'
    expect(packetProblem(o, key)).toBeUndefined()
    o[key] = '<rc 4>'
    expect(packetProblem(o, key)).toBe('packet')
  }
})

it('checks the complete I1 expression and the timestamp size on each device', () => {
  for (const invalid of ['<r 2>\n', '<b 0x>', '<b 0x0>', 'a<r 1>', '<t><t>', '<r -1>', '<r 8>bad', '<r 999><r 352>', '<wt 1>']) {
    expect(manualBytes(invalid, 1350)).toBe(0)
  }
  expect(manualBytes('<t><b 0x00><rc 3><rd 3><r 5>', 1350)).toBe(16)
  expect(manualBytes('<t><r 1000><r 345>', 1000)).toBe(0)
  expect(manualBytes('<t><r 1000><r 345>', 1350)).toBe(1349)
  expect(manualBytes('<r 1001>', 1000)).toBe(0)
})

it('round-trips the selected mode, omitting inactive inputs and preserving legacy QUIC', () => {
  expect(initialDraft({ ...legacy, custom_initial: true, domain: 'test.example' })).toMatchObject({ mode: 'quic', quic: 'test.example' })
  for (const mode of modes) {
    const o = { ...modern, i1: 'previous' }
    const draft = { ...initialDraft(o), mode, quic: 'q.example', dns: 'пример.test', manual: '<r 8>', software: 'Lab', size: 1200 }
    expect(initialProblem(draft, o)).toBeUndefined()
    setInitial(o, draft)
    expect(initialDraft(o).mode).toBe(mode)
    if (mode === 'quic') expect(initialDraft(o).quic).toBe(draft.quic)
    expect(o.domain).toBe(mode === 'quic' ? draft.quic : mode === 'dns' ? draft.dns : '')
    expect(o.i1).toBe(mode === 'manual' ? draft.manual : undefined)
    expect(o.i1_software).toBe(mode === 'stun' ? draft.software : undefined)
    expect(o.i1_size).toBe(mode === 'random' ? 1200 : undefined)
  }
})

it('keeps a dormant QUIC name when editing unrelated fields on an older profile', () => {
  const o = { ...legacy, domain: 'previous.example' }
  setInitial(o, initialDraft(o))
  expect(o.domain).toBe('previous.example')
  expect(o.custom_initial).toBe(false)
})

it('rejects malformed names, invalid STUN text and out-of-range I1 sizes', () => {
  const draft = initialDraft(legacy)
  for (const dns of ['https://test.example', 'a..test', 'a.test:80', 'a'.repeat(64) + '.test', '192.0.2.1']) {
    expect(initialProblem({ ...draft, mode: 'dns', dns }, legacy)).toBe('domain')
  }
  for (const software of ['a\nb', 'x'.repeat(128)]) {
    expect(initialProblem({ ...draft, mode: 'stun', software }, legacy)).toBe('initial_software')
  }
  expect(initialProblem({ ...draft, mode: 'random', size: 1001 }, legacy)).toBe('initial_size')
  expect(initialProblem({ ...draft, mode: 'manual', manual: '<r 1><b 0x>' }, modern)).toBe('initial_manual')
})

it('keeps the previous mode only for invalid hidden manual drafts', () => {
  const saved = { ...modern, initial: false, i1_mode: 'dns' as const, domain: 'query.example', i1_query: 'A' as const }
  for (const manual of ['<r 0>', '<r 2>\n<b 0xff>', '']) {
    const o = { ...saved }
    setInitial(o, { ...initialDraft(o), mode: 'manual', manual })
    expect(o).toEqual(saved)
  }
  const o = { ...saved }
  setInitial(o, { ...initialDraft(o), mode: 'manual', manual: '<r 2>' })
  expect(o).toMatchObject({ i1_mode: 'manual', i1: '<r 2>' })
})
