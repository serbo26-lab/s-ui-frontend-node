import { describe, it, expect } from 'vitest'
import { parseMiniRule, parseMiniGroup } from './miniYaml'
import { canonicalRule } from './logical'
import { formatRule } from './model'
import { stringify } from 'yaml'
describe('mini YAML', () => {
  it('reads one rule, plain or as a YAML sequence item', () => {
    const text = 'AND,((DOMAIN-SUFFIX,telegram.org),(NETWORK,udp)),Proxy'
    expect(parseMiniRule(text)).toEqual(parseMiniRule('- ' + text))
    expect(parseMiniRule('DOMAIN-REGEX,^a{1,2}\\.test$,DIRECT').value).toBe('^a{1,2}\\.test$')
    expect(
      formatRule(canonicalRule(parseMiniRule('IP-CIDR,10.0.0.0/8,DIRECT,SRC,NO-RESOLVE'))),
    ).toBe('IP-CIDR,10.0.0.0/8,DIRECT,src')
    expect(parseMiniRule('- "MATCH,DIRECT"').type).toBe('MATCH')
  })
  it('keeps incomplete or multiple rule edits out of the form', () => {
    for (const s of [
      '',
      'DOMAIN,,DIRECT',
      'DOMAIN,example.org,',
      'AND,((NETWORK,tcp),DIRECT',
      '- MATCH,DIRECT\n- MATCH,REJECT',
      'MATCH,DIRECT\nMATCH,REJECT',
    ])
      expect(() => parseMiniRule(s)).toThrow()
  })
  it('reads exactly one mapping with added and removed parameters, including unknown fields', () => {
    const group = {
      name: 'Auto',
      type: 'url-test',
      proxies: ['DIRECT', 'REJECT'],
      tolerance: 50,
      hidden: false,
      extra: { x: [1, 2] },
    }
    expect(parseMiniGroup(stringify([group]))).toEqual(group)
    expect(parseMiniGroup(stringify(group))).toEqual(group)
    expect(parseMiniGroup('- name: A\n  type: select\n  proxies: [DIRECT]')).toEqual({
      name: 'A',
      type: 'select',
      proxies: ['DIRECT'],
    })
  })
  it('rejects invalid YAML, multiple groups and unsafe representations', () => {
    for (const s of [
      '',
      '- name: A\n- name: B',
      'proxies: [',
      'name: A\nname: B',
      '__proto__: {}',
      'nested: {constructor: 1}',
      'n: 9007199254740993',
      'n: .inf',
      '- &a {name: A}',
      'a: &a 1\nb: *a',
      '<<: {name: A}',
      '1: x',
    ])
      expect(() => parseMiniGroup(s)).toThrow()
    expect(() => parseMiniGroup('name: A # comment')).toThrow('full-editor')
  })
})
