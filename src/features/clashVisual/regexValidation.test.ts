import { effectScope } from 'vue'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import HttpUtils from '@/plugins/httputil'
import { useRegexValidation } from './regexValidation'
import type { Finding } from './checks'
import type { Mapping } from './model'
import { regexLexicallyValid } from './ruleValidation'

vi.mock('@/plugins/httputil', () => ({ default: { post: vi.fn() } }))
const post = vi.mocked(HttpUtils.post)
const response = (obj: number[]) => ({ success: true, obj, msg: '' })
const invalid = 'DOMAIN-REGEX,^[z-a]+$,REJECT'

async function check(after: Mapping, before?: Mapping) {
  const scope = effectScope()
  const validator = scope.run(useRegexValidation)!
  try {
    return await new Promise<Finding[]>((done) => validator.validate(after, before, done))
  } finally {
    scope.stop()
  }
}

describe('Mihomo regex checks', () => {
  beforeEach(() => post.mockReset())
  it('sends expressions only and maps compiler errors to the right rows', async () => {
    post.mockResolvedValue(response([0, 1, 2, 3, 4, 5]))
    const issues = await check({
      rules: [invalid, 'SUB-RULE,(PROCESS-NAME-REGEX,foo{4,1}),LAN'],
      'sub-rules': { LAN: ['AND,((NETWORK,TCP),(PROCESS-PATH-REGEX,[z-a])),DIRECT'] },
      'proxy-groups': [
        { filter: '[z-a]' + String.fromCodePoint(96) + 'a++', 'exclude-filter': 'a{5,1}' },
      ],
      'rule-providers': { Plain: { behavior: 'domain', payload: ['+.example.test'] } },
      extra: 'ignored',
    })
    expect(issues.map((i) => i.path)).toEqual([
      ['rules', 0],
      ['rules', 1],
      ['sub-rules', 'LAN', 0],
      ...Array(3).fill(['proxy-groups', 0]),
    ])
    const sent = post.mock.calls[0]![1] as { patterns: string }
    expect(JSON.parse(sent.patterns)).toEqual([
      { pattern: '^[z-a]+$', filter: false },
      { pattern: 'foo{4,1}', filter: false },
      { pattern: '[z-a]', filter: false },
      { pattern: '[z-a]', filter: true },
      { pattern: 'a++', filter: true },
      { pattern: 'a{5,1}', filter: true },
    ])
  })
  it.each(['inline', 'file', 'http'])(
    'checks %s classical payloads including nested conditions',
    async (type) => {
      post.mockResolvedValue(response([0]))
      const issues = await check({
        'rule-providers': {
          Local: {
            type,
            behavior: 'classical',
            payload: ['NETWORK,TCP', 'AND,((DOMAIN-REGEX,a{2,1}),(NETWORK,UDP))'],
          },
        },
      })
      expect(issues[0]).toMatchObject({
        term: 'invalidRegex',
        path: ['rule-providers', 'Local'],
        detail: expect.stringContaining('payload #2'),
      })
    },
  )
  it('permits moving an existing expression but checks newly added occurrences', async () => {
    const old = { rules: [invalid, 'MATCH,DIRECT'] }
    expect(await check({ rules: ['DOMAIN,example.test,DIRECT', ...old.rules] }, old)).toEqual([])
    expect(post).not.toHaveBeenCalled()
    post.mockResolvedValue(response([0]))
    expect((await check({ rules: [invalid, ...old.rules] }, old))[0]?.path).toEqual(['rules', 1])
  })
  it('checks large lists in batches and handles failures separately from invalid input', async () => {
    post.mockResolvedValueOnce(response([])).mockResolvedValueOnce(response([0]))
    expect((await check({ rules: Array(257).fill(invalid) }))[0]?.path).toEqual(['rules', 256])
    post.mockResolvedValueOnce({ success: false, msg: '', obj: null })
    expect((await check({ rules: [invalid] }))[0]?.term).toBe('regexUnavailable')
    expect(regexLexicallyValid('(?#ignore ()foo')).toBe(true)
  })
  it('does not apply a stale response after the dialog closes', async () => {
    const scope = effectScope()
    const validator = scope.run(useRegexValidation)!
    const done = vi.fn()
    post.mockResolvedValueOnce(response([]))
    validator.validate({ rules: [invalid] }, undefined, done)
    expect(validator.validating.value).toBe(true)
    scope.stop()
    await vi.waitFor(() => expect(validator.validating.value).toBe(false))
    expect(done).not.toHaveBeenCalled()
  })
})
