import { expect, it } from 'vitest'
import { readConfig } from './model'
import { quickRules, changeQuickRules } from './quickRules'

const extra = 'GEOIP,Private,DIRECT'
it.each(['MATCH,Proxy', 'MATCH,REJECT', 'MATCH,Custom', 'MATCH,DIRECT'])(
  'keeps %s as the only final rule',
  (match) => {
    const next = changeQuickRules(
      'rules:\n  - ' + match + ' # final\nprofile: {store-selected: true}',
      [...quickRules([match]), extra],
    )
    expect(readConfig(next).rules).toEqual([extra, match])
    expect(next).toContain('# final')
    expect(readConfig(next).profile).toEqual({ 'store-selected': true })
  },
)
it('retains a missing or non-final MATCH and only removes the selected entry', () => {
  const first = 'DOMAIN,example.test,REJECT'
  const source = 'rules: ["' + first + '"]'
  expect(readConfig(changeQuickRules(source, [first, extra])).rules).toEqual([first, extra])
  const entries = ['MATCH,Proxy', first]
  expect(
    readConfig(changeQuickRules(JSON.stringify({ rules: entries }), [...entries, extra])).rules,
  ).toEqual([extra, ...entries])
  expect(readConfig(changeQuickRules('rules: ["' + extra + '","MATCH,Proxy"]', [])).rules).toEqual([
    'MATCH,Proxy',
  ])
  expect(() => changeQuickRules('rules: [{unknown: true}]', [extra])).toThrow()
})
