import { describe, expect, it } from 'vitest'
import { defaultConfig } from './defaults'
import { validate } from './validation'
import { renameEntity } from './references'
import { simulatePacket } from './analysis'
import {
  deleteSelected, deleteValue, formatChildren, formatRule, groupPreview, insertValue, moveSelected, moveValue, parseChildren,
  parseRule, readConfig, readDocument, setValue,
} from './model'

const original = '# user template\ncustom: &custom {flag: true, n: 9}\nproxy-groups:\n  - name: Choice # keep this\n    type: select\n    proxies: [DIRECT, REJECT]\n    unknown: *custom\nrules:\n  - DOMAIN-SUFFIX,example.com,Choice # first\n  - MATCH,Choice\nextra-section:\n  enabled: true\n  nested: {foo: [a, b]}\n'
describe('YAML editing', () => {
  it('uses the exact implicit S-UI default without changing empty storage', () => {
    expect(readConfig('')).toEqual(readConfig(defaultConfig))
    expect(setValue('', ['mode'], 'rule')).toBe('')
    expect(readConfig(setValue('', ['mode'], 'global')).dns).toEqual(readConfig('').dns)
  })
  it('does not reserialize an unchanged source', () => {
    expect(setValue(original,['proxy-groups',0,'type'],'select')).toBe(original)
    expect(deleteValue(original,['missing'])).toBe(original)
  })
  it('preserves unknown keys, unrelated anchors and comments', () => {
    const next=setValue(original,['proxy-groups',0,'type'],'fallback')
    expect(readConfig(next)['extra-section']).toEqual(readConfig(original)['extra-section'])
    expect(readConfig(next).custom).toEqual(readConfig(original).custom)
    expect(next).toContain('# keep this')
    expect(next).toContain('&custom')
    expect(next).toContain('*custom')
    expect(next).toContain('# first')
  })
  it('rejects invalid YAML before mutating', () => {
    for(const invalid of ['a: [','a: 1\na: 2','[]','null','a: 1\n---\nb: 2','  ']){
      expect(()=>readDocument(invalid)).toThrow()
      expect(()=>setValue(invalid,['mode'],'rule')).toThrow()
    }
  })
  it('adds nested paths without replacing existing fields',()=>{
    const source='dns:\n  unknown-field: true\n'
    const next=setValue(source,['dns','nameserver'],['https://example.invalid/dns-query'])
    expect(readConfig(next).dns).toEqual({'unknown-field':true,nameserver:['https://example.invalid/dns-query']})
    expect(readConfig(setValue('{}',['rule-providers','sample'],{type:'inline'}))['rule-providers']).toEqual({sample:{type:'inline'}})
  })
  it('reorders AST nodes together with their comments',()=>{
    const next=moveValue(original,['rules'],0,1)
    expect(readConfig(next).rules).toEqual(['MATCH,Choice','DOMAIN-SUFFIX,example.com,Choice'])
    expect(next).toContain('DOMAIN-SUFFIX,example.com,Choice # first')
  })
  it('preserves surrounding data when inserting and deleting entries',()=>{
    const next=insertValue(original,['rules'],1,'NETWORK,udp,DIRECT')
    expect(readConfig(next).rules).toEqual(['DOMAIN-SUFFIX,example.com,Choice','NETWORK,udp,DIRECT','MATCH,Choice'])
    expect(readConfig(deleteValue(next,['rules',1]))).toEqual(readConfig(original))
  })
  it('supports stable bulk move and deletion',()=>{
    const source='rules: [a, b, c, d, e]'
    expect(readConfig(moveSelected(source,['rules'],[1,3],0)).rules).toEqual(['b','d','a','c','e'])
    expect(readConfig(deleteSelected(source,['rules'],[0,2,4])).rules).toEqual(['b','d'])
  })
  it('renames map keys without losing their nested values',()=>{
    const source='rule-providers:\n  old: # comment\n    type: inline\n    payload: [example.com]\n'
    const next=renameEntity(source,['rule-providers','old'],'new')
    expect(readConfig(next)['rule-providers']).toEqual({new:{type:'inline',payload:['example.com']}})
    expect(next).toContain('# comment')
  })
  it('rejects unsafe paths',()=>{
    expect(()=>setValue('{}',['__proto__','bad'],true)).toThrow()
  })
})
describe('routing syntax',()=>{
  it('round-trips basic and logical rules',()=>{
    for(const text of ['MATCH,Proxy','DOMAIN-SUFFIX,example.com,DIRECT','IP-CIDR,192.0.2.0/24,DIRECT,no-resolve','AND,((NETWORK,udp),(DOMAIN-SUFFIX,example.com)),Auto','OR,((DOMAIN,a.test),(NOT,((NETWORK,tcp)))),Proxy','SUB-RULE,(NETWORK,tcp),special']){
      const r=parseRule(text)
      expect(r.structured,text).toBe(true)
      expect(formatRule(r)).toBe(text)
      if(['AND','OR','NOT'].includes(r.type))expect(formatChildren(parseChildren(r.value)!)).toBe(r.value)
    }
  })
  it('preserves unsupported or ambiguous rules as raw',()=>{
    for(const text of ['FUTURE-TYPE,x,Proxy','AND,malformed,Proxy','DOMAIN-REGEX,foo{1,2},Proxy','DOMAIN,x,Proxy,custom-option']){
      expect(parseRule(text).structured).toBe(false)
      expect(parseRule(text).raw).toBe(text)
    }
  })
  it('does not claim a match after an unknown preceding rule',()=>{
    expect(simulatePacket({rules:['GEOIP,US,DIRECT','MATCH,Proxy']},{domain:'example.com',network:'tcp'}).status).toBe('unknown')
    expect(simulatePacket({rules:['DOMAIN-SUFFIX,example.com,DIRECT','MATCH,Proxy']},{domain:'api.example.com',network:'tcp'}).target).toBe('DIRECT')
    expect(simulatePacket({rules:['AND,((NETWORK,udp),(DOMAIN-SUFFIX,example.com)),Auto','MATCH,Proxy']},{domain:'api.example.com',network:'udp'}).target).toBe('Auto')
    expect(simulatePacket({rules:['DOMAIN-SUFFIX,example.com,DIRECT','MATCH,Proxy']},{domain:'notexample.com',network:'tcp'}).target).toBe('Proxy')
  })
})
describe('static validation',()=>{
  it('reports cycles, missing providers and unreachable rules',()=>{
    const issues=validate({
      'proxy-groups':[{name:'A',type:'select',proxies:['B']},{name:'B',type:'select',proxies:['A']}],
      rules:['RULE-SET,unknown,A','MATCH,A','DOMAIN,x,A'],
      'sub-rules':{a:['SUB-RULE,(NETWORK,tcp),b'],b:['SUB-RULE,(NETWORK,tcp),a']},
    },true)
    expect(issues.some(i=>i.message.includes('Group dependency cycle'))).toBe(true)
    expect(issues.some(i=>i.message.includes('Sub-rule dependency cycle'))).toBe(true)
    expect(issues.some(i=>i.message.includes('Unknown rule provider'))).toBe(true)
    expect(issues.some(i=>i.message.includes('unreachable'))).toBe(true)
  })
  it('warns about generated names rather than deleting them',()=>{
    const issues=validate({rules:['MATCH,Dynamic country']},true)
    expect(issues).toEqual([{level:'warning',path:'rules[0]',message:'Target may be generated for a client: Dynamic country'}])
  })
  it('reports compatibility and MRS constraints',()=>{
    const issues=validate({'rule-providers':{bad:{type:'http',url:'https://example.invalid',behavior:'classical',format:'mrs'}},rules:['IP-ASN,1,DIRECT']},true,true)
    expect(issues.some(i=>i.message.includes('MRS'))).toBe(true)
    expect(issues.some(i=>i.message.includes('Platform limitation'))).toBe(true)
  })
  it('expands legacy all placeholders only when enabled',()=>{
    expect(groupPreview({}, {proxies:['all','DIRECT']},true,['A','B']).members).toEqual(['A','B','DIRECT'])
    expect(groupPreview({}, {proxies:['all','DIRECT']},false,['A','B']).members).toEqual(['all','DIRECT'])
  })
})
