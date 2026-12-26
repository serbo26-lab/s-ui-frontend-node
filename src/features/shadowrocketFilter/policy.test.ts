import { expect, it } from 'vitest'
import { i18n, languages } from '@/locales'
import messages from './messages.json'
import { readPolicy, readPreview, ruleId, type Permit } from './policy'

const signature = 'a'.repeat(64)
const base: Permit = {
  source: 'node.1.2', protocol: 'vless', transport: 'ws', tls: 'none', role: 'direct',
  endpoint: '[2001:db8::1]:443', signature,
}
const raw = (...allow: Permit[]) => JSON.stringify({ version: 1, enabled: true, allow })

it('keeps exact sources, ports, fingerprints and WARP roles separate', () => {
  const hop: Permit = { ...base, source: 'warp.12', protocol: 'wireguard', transport: 'udp', role: 'hop' }
  const rows: Permit[] = [
    base, { ...base, endpoint: 'a.invalid:443' }, { ...base, signature: 'c'.repeat(64) },
    { ...base, source: 'local.2', profile: 12, role: 'exit' },
    { ...base, source: 'external.' + signature }, { ...base, source: 'sub.' + signature },
    hop, { ...hop, role: 'standalone' },
  ]
  expect(new Set(rows.map(ruleId)).size).toBe(rows.length)
  expect(readPolicy(raw(...rows))?.allow).toEqual(rows)
  expect(readPolicy(raw())?.allow).toEqual([])
})

it.each([
  '', 'null', '[]', raw().replace('true', 'null'), raw().replace('1', '2'),
  raw().replace('1', '1e0'), raw().replace('[]', 'null'), raw(base, base),
  raw().replace('"enabled"', '"enabled":false,"enabled"'),
  raw(base).replace('"tls"', String.raw`"t\u006cs":"tls","tls"`),
  raw(base).replace('"tls"', '"other"'),
  ' '.repeat(512 * 1024) + raw(),
].map((s, i) => [i, s] as const))('refuses malformed policy %i instead of replacing it', (_, s) => {
  expect(readPolicy(s)).toBeUndefined()
})

it.each([
  { source: 'node.1' }, { source: 'sub.3' }, { source: 'warp.1' }, { source: 'node.0.2' },
  { source: 'local.1.2' }, { profile: 1 }, { role: 'exit' }, { tls: 'tls', role: 'exit', profile: 1 },
  { source: 'warp.1', role: 'hop' }, { role: 'standalone' }, { signature: 'bad' },
  { unknown: true }, { transport: 'other' }, { tls: false }, { endpoint: 'https://a.invalid:443' },
  { endpoint: '[::]:1' }, { endpoint: 'a:0' }, { endpoint: 'a:65536' }, { endpoint: 'wrong@a.invalid:443' },
])('blocks invalid candidates and approvals %j', edit => {
  const rule = { ...base, ...edit } as Permit
  expect(readPolicy(raw(rule))).toBeUndefined()
  expect(readPreview({ count: 1, excluded: 0, deferred: 0, candidates: [{ rule, allowed: true }] })).toBeUndefined()
})

it('rejects unexpected inspect selectors and accepts empty server arrays', () => {
  const stats = { count: 0, excluded: 0, deferred: 0 }
  expect(readPreview({ ...stats, sources: [{ source: 'external.' + signature, index: 1 }] })).toBeUndefined()
  expect(readPreview({ ...stats, sources: [{ source: 'sub.2', index: 2 }] })).toBeUndefined()
  expect(readPreview({ ...stats, issues: null, candidates: null, sources: null } as unknown as typeof stats))
    .toEqual({ ...stats, issues: [], candidates: [], sources: [] })
})

it('supplies every label and reason in all six languages', () => {
  for (const { value } of languages) {
    for (const key of Object.keys(messages.en)) {
      expect(i18n.global.te('srFilter.' + key, value)).toBe(true)
      expect(i18n.global.t('srFilter.' + key, {}, { locale: value }).trim()).not.toBe('')
    }
  }
})

it('accepts a signed personal WG direct row and keeps the display ID outside approvals', () => {
  const personal = { ...base, source: 'personal.' + signature, protocol: 'wireguard', transport: 'udp' }
  const preview = (rule: Permit, personalId: number) => readPreview({
    count: 1, excluded: 0, deferred: 0, candidates: [{ rule, personalId, allowed: true }],
  })
  expect(readPolicy(raw(personal))?.allow).toEqual([personal])
  expect(preview(personal, 7)?.candidates[0].personalId).toBe(7)
  expect(preview(personal, 0)).toBeUndefined()
  expect(preview(base, 7)).toBeUndefined()
  for (const change of [{ role: 'hop' }, { role: 'standalone' }, { role: 'exit', profile: 1 },
    { tls: 'tls' }, { protocol: 'vless' }, { transport: 'tcp' }, { source: 'personal.1' }, { personalId: 7 }]) {
    const rule = { ...personal, ...change } as Permit
    expect(readPolicy(raw(rule))).toBeUndefined()
    expect(preview(rule, 7)).toBeUndefined()
  }
})
