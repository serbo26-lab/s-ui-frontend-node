import { expect, it } from 'vitest'
import { readConfig } from './model'
import { quickRules, changeQuickRules, mergeQuickSelection } from './quickRules'

const extra = 'GEOIP,Private,DIRECT'
it.each(['MATCH,Proxy', 'MATCH,REJECT', 'MATCH,Custom', 'MATCH,DIRECT'])(
  'keeps %s as the only final rule',
  (match) => {
    const next = changeQuickRules(
      'rules:\n  - ' + match + ' # final\nprofile: {store-selected: true}',
      [...quickRules([match]).keys(), extra],
    )
    expect(readConfig(next).rules).toEqual([extra, match])
    expect(next).toContain('# final')
    expect(readConfig(next).profile).toEqual({ 'store-selected': true })
  },
)
it('retains a missing or non-final MATCH and only removes the selected entry', () => {
  const first = 'DOMAIN,example.test,REJECT'
  const source = 'rules: ["' + first + '"]'
  expect(readConfig(changeQuickRules(source, [0, extra])).rules).toEqual([first, extra])
  const entries = ['MATCH,Proxy', first]
  expect(
    readConfig(changeQuickRules(JSON.stringify({ rules: entries }), [0, 1, extra])).rules,
  ).toEqual([extra, ...entries])
  expect(readConfig(changeQuickRules('rules: ["' + extra + '","MATCH,Proxy"]', [])).rules).toEqual([
    'MATCH,Proxy',
  ])
  expect(() => changeQuickRules('rules: [{unknown: true}]', [extra])).toThrow()
})

it('removes the selected occurrence without moving comments or changing the final rule', () => {
  const s =
    'rules:\n  - GEOIP,Private,DIRECT # first\n  - MATCH,REJECT\n  - GEOIP,Private,DIRECT # last\n  - MATCH,Proxy\n'
  const result = changeQuickRules(s, [1, 2])
  expect(readConfig(result).rules).toEqual(['MATCH,REJECT', extra, 'MATCH,Proxy'])
  expect(result).toContain('# last')
  expect(result).not.toContain('# first')
  expect(changeQuickRules(s, [0, 1])).toContain('# first')
})
it('refuses to edit a shared rule list in either direction', () => {
  const s = 'rules: &shared ["GEOIP,Private,DIRECT","MATCH,Proxy"]\nsub-rules: {Other: *shared}'
  expect(() => changeQuickRules(s, [])).toThrow()
})

it('keeps off-page rules on page edits, including repeated text and menu selections', () => {
  const indexes = Array.from({ length: 10000 }, (_, i) => i)
  const page = [4999, 5000, 5001, 25].map((value) => ({ value }))
  const selected = page.filter(({ value }) => value !== 5000)
  expect(mergeQuickSelection(10000, page, selected)).toEqual(indexes.filter((n) => n !== 5000))
  expect(mergeQuickSelection(10000, page, [...page, { value: extra }])).toEqual([...indexes, extra])
  expect(mergeQuickSelection(10000, page, page.slice(0, 3))).toEqual(indexes.filter((n) => n !== 25))
})
