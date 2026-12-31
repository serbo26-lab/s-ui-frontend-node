import { expect, it, vi } from 'vitest'
import { initialDraft, initialProblem, setInitial } from './initial'
import { generatorFor, renewGenerator } from './generators'
import { generatePackets, packetTotal, planValid, type Plan } from './packetBuilder'
import { packetLength } from './packetLength'
import type { Generator, Options } from './types'

const profile = { initial: true, domain: '', i2: '<r 4>', saved_quic_domain: 'original.example' } as Options
const recipes: [Generator, number][] = [
  [{ kind: 'dns_edns0', domain: 'example.com', query: 'A', udp_size: 1232 }, 40],
  [{ kind: 'stun_priority', priority: 1862270975 }, 28],
  [{ kind: 'stun_fingerprint' }, 28],
  [{ kind: 'sip_options', domain: 'example.com', host: 'client.example.test', port: 5060, auto_ids: true }, 290],
]

it.each(recipes)('retains the editor metadata and only renews a saved static packet on request: %j', (g, bytes) => {
  const saved: Options = { ...profile, i1_mode: 'manual', i1: '<b 0xaaff>', i1_generator: g }
  const draft = initialDraft(saved)
  expect(initialProblem(draft, saved)).toBeUndefined()
  expect(packetLength(draft, saved)).toBe(bytes)
  expect(generatorFor(draft)).toEqual(g)
  const outgoing = { ...saved }
  expect(setInitial(outgoing, draft)).toBe('set')
  expect(outgoing.i1).toBeUndefined()
  expect(outgoing.i2).toBe(saved.i2)
  expect(outgoing.i1_generator).toEqual(g)
  draft.regenerate = true
  const canRenew = ['sip_options', 'stun_fingerprint'].includes(g.kind)
  expect(renewGenerator(draft, saved)).toBe(canRenew)
  expect(setInitial({ ...saved }, draft)).toBe(canRenew ? 'regenerate' : 'set')
  const dormant = { ...saved, initial: false }
  expect(setInitial(dormant, draft)).toBeUndefined()
  expect(dormant.i1).toBe(saved.i1)
  draft.mode = 'manual'
  expect(setInitial(outgoing, draft)).toBe('clear')
  expect(outgoing.i1).toBe(saved.i1)
  expect(outgoing.i1_generator).toBeUndefined()
})

it('validates independent inputs without changing literal legacy text', () => {
  const d = initialDraft({ ...profile, i1_mode: 'stun', i1_software: 'PRIORITY' })
  expect(d.attribute).toBe('software')
  expect(generatorFor(d)).toBeUndefined()
  expect(initialProblem({ ...d, attribute: 'priority', priority: 0 }, profile)).toBe('stun_priority')
  expect(initialProblem({ ...d, mode: 'dns', edns: true, udpSize: 65536 }, profile)).toBe('edns_size')
  d.mode = 'sip'
  expect(initialProblem({ ...d, port: 0 }, profile)).toBe('sip_port')
  expect(initialProblem({ ...d, host: 'example.test\n' }, profile)).toBe('sip_host')
  d.auto = false
  expect(initialProblem(d, profile)).toBe('sip_ids')
  d.tag = d.branch = d.call_id = 'ABCDEF0123456789'
  expect(initialProblem(d, profile)).toBeUndefined()
  expect(generatorFor(d)).toMatchObject({ auto_ids: false, branch: d.branch, call_id: d.call_id, tag: d.tag })
})

it('counts all three occurrences of the SIP host on the wire and rejects oversized packets', () => {
  const draft = initialDraft({ ...profile, i1_generator: recipes[3][0] })
  draft.host = 'a.test'
  expect(packetLength(draft, profile)).toBe(251)
  draft.host = 'тест.example'
  expect(packetLength(draft, profile)).toBe(233 + 3 * 'xn--e1aybc.example'.length)
  const prefix = ('a'.repeat(63) + '.').repeat(3)
  draft.sipDomain = prefix + 'b'.repeat(61)
  draft.host = prefix + 'c'.repeat(19)
  expect(packetLength(draft, profile)).toBe(1350)
  expect(initialProblem(draft, profile)).toBeUndefined()
  draft.port = 10000
  expect(initialProblem(draft, profile)).toBe('initial_too_large')
})

const fixed: Plan = { mode: 'fixed', count: 4, sizes: [8, 16, 24, 32], sameSize: true, distinct: false }
it('previews fixed, dynamic, mixed-size and cleared slots without reusing the tail', () => {
  const same = generatePackets(fixed, 1350)
  expect(packetTotal(same)).toBe(32)
  expect(new Set(Object.values(same)).size).toBe(1)
  const different = generatePackets({ ...fixed, distinct: true }, 1350)
  expect(new Set(Object.values(different)).size).toBe(4)
  expect(packetTotal(generatePackets({ ...fixed, sameSize: false }, 1350))).toBe(80)
  expect(generatePackets({ ...fixed, mode: 'random', sameSize: false, count: 2 }, 1000))
    .toEqual({ i2: '<r 8>', i3: '<r 16>', i4: '', i5: '' })
  expect(packetTotal(generatePackets({ ...fixed, mode: 'disabled' }, 1350))).toBe(0)
  for (const n of [0, 1001, 1351]) expect(planValid({ ...fixed, sizes: [n] }, 1000)).toBe(false)
  expect(planValid({ ...fixed, sizes: [1350] }, 1350)).toBe(true)
})
it('fails a bounded generation attempt when the byte source repeats', () => {
  const stub = vi.spyOn(crypto, 'getRandomValues').mockImplementation(value => value)
  try {
    expect(() => generatePackets({ ...fixed, distinct: true }, 1350)).toThrow('warp_generator_failed')
    expect(stub.mock.calls.length).toBeLessThan(20)
  } finally {
    stub.mockRestore()
  }
})
