import { describe, expect, it } from 'vitest'
import { asMap, readConfig } from './model'
import { providerIssue, normalizeProvider } from './providers'
import { changeSource, type SourceAction } from './ruleSources'
import { checkConfig, newConfigErrors } from './checks'
import { insertRule } from './operations'

const table: SourceAction = { kind: 'sub-rules', original: 'LAN' }
const set: SourceAction = { kind: 'rule-providers', original: 'Local' }
const local = { type: 'inline', behavior: 'domain', payload: ['+.example.test'] }
const template = `# preserve
rule-providers:
  Local: # first
    behavior: domain
    type: inline
    payload: ['+.example.test']
sub-rules:
  LAN:
    - RULE-SET,Local,DIRECT # keep
    - MATCH,REJECT
rules:
  - SUB-RULE,(AND,((NETWORK,TCP),(RULE-SET,Local))),LAN
  - DOMAIN-REGEX,^Local{1,2}$,Local
  - MATCH,Proxy
`
describe('rule source editing', () => {
  it('creates both sections from scratch and resolves the new names', () => {
    let source = changeSource('', { ...set, original: '' }, 'Local', local)
    source = changeSource(source, { ...table, original: '' }, 'LAN')
    source = insertRule(source, ['sub-rules', 'LAN'], 'RULE-SET,Local,DIRECT').source
    source = insertRule(source, ['rules'], 'SUB-RULE,(NETWORK,TCP),LAN').source
    source = insertRule(source, ['rules'], 'MATCH,Proxy').source
    expect(checkConfig(readConfig(source), false, false)).toEqual([])
  })
  it('renames references at any depth while preserving unrelated values and comments', () => {
    const next = changeSource(changeSource(template, set, 'Sites', local), table, 'Office')
    const doc = readConfig(next)
    expect(asMap(doc['sub-rules']).Office).toEqual(['RULE-SET,Sites,DIRECT', 'MATCH,REJECT'])
    expect(doc.rules).toEqual([
      'SUB-RULE,(AND,((NETWORK,TCP),(RULE-SET,Sites))),Office',
      'DOMAIN-REGEX,^Local{1,2}$,Local',
      'MATCH,Proxy',
    ])
    expect(next).toContain('# first')
    expect(next).toContain('# keep')
    expect(next).toContain('# preserve')
    expect(asMap(doc['rule-providers']).Sites).toEqual(local)
  })
  it('protects links, aliases and unrecognized fields', () => {
    for (const action of [set, table])
      expect(() => changeSource(template, { ...action, remove: true }, '')).toThrow('inUse')
    for (const prefix of [
      'dns: {nameserver-policy: {"rule-set:Local": [system]}}',
      'tun: {route-address-set: [Local]}',
    ])
      expect(() => changeSource(prefix + '\n' + template, set, 'New', local)).toThrow('inUse')
    expect(() => changeSource('listeners: [{rule: LAN}]\n' + template, table, 'New')).toThrow(
      'inUse',
    )
    expect(() =>
      changeSource('proxies: [{target-sub-rule: LAN}]\n' + template, table, 'New'),
    ).toThrow('inUse')
    expect(() => changeSource(template.replace('LAN:', 'LAN: &source'), table, 'New')).toThrow()
    expect(() => changeSource(template, { ...set, original: '' }, 'Local', local)).toThrow(
      'duplicateName',
    )
    for (const key of ['', '__proto__', 'bad,name', 'A(B)'])
      expect(() => changeSource(template, table, key)).toThrow()
    const source = changeSource('rule-providers: {Local: {extra: keep}}', set, 'Local', {
      ...local,
      extra: 'keep',
    })
    expect(asMap(readConfig(source)['rule-providers']).Local).toMatchObject({ extra: 'keep' })
    expect(
      asMap(readConfig(changeSource(source, { ...set, remove: true }, 'Local'))['rule-providers']),
    ).toEqual({})
  })
  it('validates provider behavior, transport and inline entries', () => {
    expect(providerIssue(local)).toBe('')
    expect(providerIssue({ ...local, payload: ['bad/path'] })).toBe('payload #1')
    expect(
      providerIssue({ ...local, behavior: 'ipcidr', payload: ['2001:db8::/32', '192.0.2.1/44'] }),
    ).toBe('payload #2')
    const classic = { ...local, behavior: 'classical' }
    expect(
      providerIssue({
        ...classic,
        payload: ['DOMAIN,example.test', 'AND,((NETWORK,UDP),(DST-PORT,443))'],
      }),
    ).toBe('')
    for (const entry of [
      'RULE-SET,Local',
      'MATCH,DIRECT',
      'SUB-RULE,(NETWORK,TCP),LAN',
      'DOMAIN,example.test,DIRECT',
    ])
      expect(providerIssue({ ...classic, payload: [entry] })).toBe('payload #1')
    const remote = {
      type: 'http',
      url: 'https://rules.example.test/list',
      behavior: 'domain',
      format: 'mrs',
    }
    expect(providerIssue(remote)).toBe('')
    expect(providerIssue({ ...remote, behavior: 'classical' })).toBe('format')
    expect(providerIssue({ ...remote, interval: -1 })).toBe('interval')
    expect(providerIssue({ ...remote, header: { Test: 'value' } })).toBe('header')
    expect(providerIssue({ ...remote, url: 'file:///tmp/test' })).toBe('url')
    expect(providerIssue({ type: 'file', behavior: 'domain' })).toBe('path')
    expect(providerIssue({ ...remote, url: 'http:bad' })).toBe('url')
    expect(providerIssue({ ...remote, header: { 'Bad Name': ['value'] } })).toBe('header')
    const file = {
      type: 'file',
      behavior: 'domain',
      path: './local.zip',
      'path-in-bundle': 'local.yaml',
    }
    expect(normalizeProvider(file, {})).toEqual(file)
    expect(normalizeProvider({ ...file, ...local }, file)).toEqual(local)
    expect(normalizeProvider({ ...remote, interval: '300' }, {}).interval).toBe(300)
    expect(normalizeProvider({ ...remote, ...local }, remote)).toEqual(local)
  })
  it.each(['force-domain', 'skip-domain', 'skip-src-address', 'skip-dst-address'])(
    'checks provider behavior in sniffer.%s before applying changes',
    (field) => {
      const addresses = { ...local, behavior: 'ipcidr', payload: ['192.0.2.0/24'] }
      const [good, wrong] = field.endsWith('domain') ? [local, addresses] : [addresses, local]
      const config = (provider: typeof local) => ({
        sniffer: { [field]: ['RULE-SET:Other,Local'] },
        'rule-providers': { Local: provider, Other: good },
      })
      const before = config(good)
      const after = config(wrong)
      expect(checkConfig(before, false, false)).toEqual([])
      expect(newConfigErrors(before, after, false, false)).toContainEqual(
        expect.objectContaining({
          path: ['rule-providers', 'Local', 'behavior'],
          detail: expect.stringContaining('sniffer.' + field),
        }),
      )
      expect(newConfigErrors(after, { ...after, mode: 'rule' }, false, false)).toEqual([])
      const classic = { ...local, behavior: 'classical', payload: ['DOMAIN,example.test'] }
      expect(checkConfig(config(classic), false, false)).toEqual([])
    },
  )
  it('distinguishes complete provider names in DNS keys, filters and sniffer lists', () => {
    const source = `rule-providers:
  Local: {type: inline, behavior: domain, payload: [example.test]}
  Local2: {type: inline, behavior: domain, payload: [other.test]}
dns:
  nameserver-policy: {"rule-set:Other,Local2": [system]}
  fake-ip-filter: ["RULE-SET , Local2,real-ip"]
sniffer:
  skip-domain: ["rule-set:Local2"]
rules: ["MATCH,DIRECT"]
`
    const renamed = changeSource(source, set, 'New', local)
    expect(Object.keys(asMap(readConfig(renamed)['rule-providers']))).toEqual(['New', 'Local2'])
    expect(() => changeSource(source, { ...set, remove: true }, '')).not.toThrow()
    for (const ref of ['rule-set:Other,Local2', 'RULE-SET , Local2,real-ip', 'rule-set:Local2']) {
      const used = source.replace(ref, ref.replace('Local2', 'Local'))
      expect(() => changeSource(used, set, 'New', local)).toThrow('inUse')
      expect(() => changeSource(used, { ...set, remove: true }, '')).toThrow('inUse')
    }
  })
  it('checks the route used to download an HTTP rule set', () => {
    const remote = { type: 'http', url: 'https://rules.example.test/list', behavior: 'domain' }
    const rules = ['RULE-SET,Local,DIRECT', 'MATCH,REJECT']
    const config = { rules, 'rule-providers': { Local: remote } }
    expect(checkConfig(config, false, false)).toContainEqual(
      expect.objectContaining({ term: 'providerDownload', path: ['rule-providers', 'Local'] }),
    )
    expect(remote).not.toHaveProperty('proxy')
    const explicit = { rules, 'rule-providers': { Local: { ...remote, proxy: 'DIRECT' } } }
    expect(checkConfig(explicit, false, false)).toEqual([])
    const after = { rules, 'rule-providers': { Local: { ...remote, proxy: 'Office' } } }
    const before = { ...after, 'proxy-groups': [{ name: 'Office', type: 'select', proxies: ['DIRECT'] }] }
    expect(newConfigErrors(before, after, false, false)).toContainEqual(
      expect.objectContaining({ term: 'removedReference', detail: 'Office' }),
    )
  })
})
