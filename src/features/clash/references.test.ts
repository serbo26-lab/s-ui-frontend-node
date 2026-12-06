import { describe,expect,it } from 'vitest'
import { renameEntity, entityReferences } from './references'
import { readConfig,readDocument,setValue,moveSelected,groupPreview,asMap } from './model'
import { detailedValidation } from './diagnostics'
import { proxyFields,protocolSchemas } from './schema'

const original = `# preserved
proxy-groups:
  - name: Choice
    type: select
    proxies: [DIRECT]
  - name: Auto
    type: select
    proxies: [Choice]
proxies:
  - {name: Fixture, type: socks5, server: 192.0.2.1, port: 1080, dialer-proxy: Choice}
rule-providers:
  Domains: {type: inline, behavior: domain, payload: [example.invalid]}
proxy-providers:
  Remote: {type: http, url: 'https://example.invalid/proxies', proxy: Choice}
dns:
  nameserver-policy:
    rule-set:Domains: 1.1.1.1
  fake-ip-filter: ['rule-set:Domains']
sub-rules:
  extra: ['MATCH,Choice']
rules:
  - RULE-SET,Domains,Choice
  - AND,((NETWORK,udp),(RULE-SET,Domains)),Choice
  - SUB-RULE,(DOMAIN,example.invalid),extra
  - MATCH,Choice
unknown: {Choice: Choice}
`
describe('reference updates',()=>{
  it('updates the default member when a referenced group is renamed',()=>{
    const source='proxy-groups:\n  - {name: Pool, type: select, proxies: [DIRECT]}\n  - {name: Choice, type: select, proxies: [Pool], default-selected: Pool}\n'
    const changed=renameEntity(source,['proxy-groups',0],'Renamed')
    expect(asMap((readConfig(changed)['proxy-groups'] as unknown[])[1])['default-selected']).toBe('Renamed')
    expect(entityReferences(readConfig(source),['proxy-groups',0])).toHaveLength(2)
  })
  it('renames a group including nested rule lists and proxy dialers',()=>{
    const s=renameEntity(original,['proxy-groups',0],'New choice')
    const c=readConfig(s)
    expect(s).toContain('# preserved')
    expect(c.unknown).toEqual({Choice:'Choice'})
    expect(s).toContain('MATCH,New choice')
    expect(s).toContain('RULE-SET,Domains,New choice')
    expect(s).toContain('dialer-proxy: New choice')
    expect(entityReferences(c,['proxy-groups',0])).toHaveLength(7)
  })
  it('renames a group whose draft already has a new name',()=>{
    const s=setValue(original,['proxy-groups',0,'name'],'Updated')
    expect(renameEntity(s,['proxy-groups',0],'Updated','Choice')).toContain('MATCH,Updated')
  })
  it('updates logical rule providers and DNS keys',()=>{
    const s=renameEntity(original,['rule-providers','Domains'],'Other')
    expect(s).toContain('RULE-SET,Other,Choice')
    expect(s).toContain('(RULE-SET,Other)')
    expect(asMap(readConfig(s).dns)['nameserver-policy']).toEqual({'rule-set:Other':'1.1.1.1'})
    expect(asMap(readConfig(s).dns)['fake-ip-filter']).toEqual(['rule-set:Other'])
  })
  it('updates sub-rule references',()=>{
    expect(renameEntity(original,['sub-rules','extra'],'nested')).toContain('SUB-RULE,(DOMAIN,example.invalid),nested')
  })
  it('rejects duplicate names and reserved policies',()=>{
    expect(()=>renameEntity(original,['proxy-groups',0],'Auto')).toThrow()
    expect(()=>renameEntity(original,['proxy-groups',0],'DIRECT')).toThrow()
    expect(()=>renameEntity(original,['proxy-groups',0],'bad,name')).toThrow()
  })
})
describe('safe editing',()=>{
  it('rejects cyclic aliases and protects aliases and merged values from accidental mutation',()=>{
    expect(()=>readDocument('x: &x {self: *x}')).toThrow()
    const source='base: &base {a: 1}\ncopy: *base\nmerged: {<<: *base, b: 2}'
    expect(()=>setValue(source,['copy','a'],2)).toThrow()
    expect(()=>setValue(source,['merged','a'],2)).toThrow()
    expect(readConfig(setValue(source,['merged','b'],3)).merged).toEqual({a:1,b:3})
  })
  it('rejects fractional bulk positions',()=>{
    expect(()=>moveSelected('rules: [a,b,c]',['rules'],[0],0.5)).toThrow()
  })
  it('does not execute arbitrary user regexps in the browser',()=>{
    expect(groupPreview({}, {filter:'(a+)+$'},true,['a'.repeat(10000)+'!'])).toEqual({members:[],uncertain:true})
  })
})
describe('catalog and diagnostics',()=>{
  it('covers all cataloged adapter types',()=>{
    expect(Object.keys(protocolSchemas)).toHaveLength(28)
    for(const type of Object.keys(protocolSchemas))expect(proxyFields(type).length,type).toBeGreaterThan(1)
    expect(proxyFields('vless').map(f=>f.key)).toContain('xhttp-opts')
    expect(proxyFields('wireguard').map(f=>f.key)).toContain('private-key')
  })
  it('detects mixed group/dialer cycle, bad port and nested missing rule-set',()=>{
    const issues=detailedValidation({
      proxies:[{name:'P',type:'socks5',server:'192.0.2.1',port:99999,'dialer-proxy':'G'}],
      'proxy-groups':[{name:'G',type:'select',proxies:['P']}],
      rules:['AND,((NETWORK,udp),(RULE-SET,missing)),G'],
    })
    expect(issues.some(i=>i.message.includes('Dialer dependency cycle'))).toBe(true)
    expect(issues.some(i=>i.path==='proxies[0].port')).toBe(true)
    expect(issues.some(i=>i.message.includes('Unknown nested rule provider'))).toBe(true)
  })
})


it('renames composite DNS rule-set references without touching unrelated lists', () => {
  const raw = "rule-providers: {old: {type: inline}, other: {type: inline}}\ndns:\n  nameserver-policy: {'rule-set:old, other': [system]}\n  fake-ip-filter: ['rule-set:other,old']\nrules: ['AND,((DOMAIN, example.invalid),(NETWORK, tcp)),DIRECT']\n"
  const next = renameEntity(raw, ['rule-providers', 'old'], 'new')
  const config = readConfig(next)
  expect(asMap(asMap(config.dns)['nameserver-policy'])['rule-set:new, other']).toEqual(['system'])
  expect(asMap(config.dns)['fake-ip-filter']).toEqual(['rule-set:other,new'])
  expect(config.rules).toEqual(readConfig(raw).rules)
})
