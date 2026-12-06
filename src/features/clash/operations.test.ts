import { describe,expect,it } from 'vitest'
import { retargetRules,transferRules,importRules,parseImport,countImportedRules } from './ruleOperations'
import { readConfig,asMap } from './model'
import { cidrMatch,simulatePacket,groupGraph,extraDiagnostics } from './analysis'
const raw="rules:\n  - DOMAIN,a.invalid,Proxy # comment\n  - MATCH,Proxy\nsub-rules:\n  local: ['MATCH,DIRECT']\nunknown: {keep: true}\n"
describe('bulk rule operations',()=>{
  it('previews exactly how many pasted rules will be added after deduplication',()=>{
    const existing=['DOMAIN,a.example.test,DIRECT']
    const pasted=[existing[0]!,existing[0]!,'DOMAIN,b.example.test,DIRECT','DOMAIN,b.example.test,DIRECT']
    expect(countImportedRules(existing,pasted,true)).toBe(1)
    expect(countImportedRules(existing,pasted,false)).toBe(4)
    expect(countImportedRules(existing,[existing[0]!],true)).toBe(0)
    const result=readConfig(importRules('rules: ["DOMAIN,a.example.test,DIRECT"]', ['rules'], pasted,true))
    expect(countImportedRules(result.rules as unknown[],pasted,true)).toBe(0)
  })
  it('creates a missing destination list before importing rules',()=>{
    const source='# keep\ncustom: {count: 0}\n'
    const next=importRules(source,['rules'],['DOMAIN,example.test,DIRECT'],true)
    expect(readConfig(next)).toEqual({custom:{count:0},rules:['DOMAIN,example.test,DIRECT']})
    expect(next).toContain('# keep')
  })
  it('updates selected nodes in one document and retains comments',()=>{
    const s=retargetRules(raw,['rules'],[0],'DIRECT')
    expect(s).toContain('DOMAIN,a.invalid,DIRECT # comment')
    expect(readConfig(s).unknown).toEqual({keep:true})
    expect(readConfig(s).rules).toEqual(['DOMAIN,a.invalid,DIRECT','MATCH,Proxy'])
  })
  it('refuses opaque rules and sub-rule references for target replacement',()=>{
    expect(()=>retargetRules("rules: ['SUB-RULE,(NETWORK,tcp),local']",['rules'],[0],'DIRECT')).toThrow()
    expect(()=>retargetRules("rules: ['FUTURE,a,Proxy']",['rules'],[0],'DIRECT')).toThrow()
  })
  it('copies and moves rules before MATCH retaining order',()=>{
    const copy=readConfig(transferRules(raw,['rules'],['sub-rules','local'],[0],true))
    expect(asMap(copy['sub-rules']).local).toEqual(['DOMAIN,a.invalid,Proxy','MATCH,DIRECT'])
    expect(copy.rules).toEqual(readConfig(raw).rules)
    const move=readConfig(transferRules(raw,['rules'],['sub-rules','local'],[0],false))
    expect(move.rules).toEqual(['MATCH,Proxy'])
    expect(asMap(move['sub-rules']).local).toEqual(asMap(copy['sub-rules']).local)
  })
  it('imports lines with preflight and deduplication',()=>{
    const parsed=parseImport('# list\nDOMAIN,a.invalid,Proxy\nNETWORK,udp,DIRECT\nbad\n')
    expect(parsed.invalid).toEqual([4])
    expect(readConfig(importRules(raw,['rules'],parsed.rules,true)).rules).toEqual(['DOMAIN,a.invalid,Proxy','NETWORK,udp,DIRECT','MATCH,Proxy'])
  })
  it('handles a 10000-rule single transaction',()=>{
    const input=Array.from({length:10000},(_,i)=>'DOMAIN,case-'+i+'.invalid,DIRECT')
    const s=importRules('rules: []',['rules'],input,true)
    expect(readConfig(s).rules).toHaveLength(10000)
    const next=retargetRules(s,['rules'],[0,9999],'REJECT')
    expect((readConfig(next).rules as string[])[9999]).toBe('DOMAIN,case-9999.invalid,REJECT')
  })
})
describe('conservative routing and dependency analysis',()=>{
  it('matches IPv4 and IPv6 prefixes and rejects malformed addresses',()=>{
    expect(cidrMatch('192.0.2.3','192.0.2.0/24')).toBe(true)
    expect(cidrMatch('192.0.3.3','192.0.2.0/24')).toBe(false)
    expect(cidrMatch('2001:db8::1','2001:db8::/32')).toBe(true)
    expect(cidrMatch('2001:db9::1','2001:db8::/32')).toBe(false)
    expect(cidrMatch('bad','192.0.2.0/24')).toBeUndefined()
  })
  it('handles nested sub-rules and port metadata',()=>{
    const c={'sub-rules':{local:['DST-PORT,400-500,DIRECT']},rules:['SUB-RULE,(NETWORK,tcp),local','MATCH,Proxy']}
    expect(simulatePacket(c,{domain:'a.invalid',network:'tcp',port:443})).toMatchObject({status:'match',list:'local',target:'DIRECT'})
    expect(simulatePacket(c,{domain:'a.invalid',network:'tcp',port:80})).toMatchObject({status:'match',target:'Proxy'})
    expect(simulatePacket(c,{domain:'a.invalid',network:'tcp'}).status).toBe('unknown')
  })
  it('does not skip unknown earlier rules or loop on cyclic sub-rules',()=>{
    expect(simulatePacket({rules:['GEOIP,US,DIRECT','MATCH,Proxy']},{domain:'a.invalid',network:'tcp'}).status).toBe('unknown')
    expect(simulatePacket({rules:['SUB-RULE,(NETWORK,tcp),a'],'sub-rules':{a:['SUB-RULE,(NETWORK,tcp),a']}},{domain:'a.invalid',network:'tcp'}).status).toBe('unknown')
  })
  it('builds a group dependency graph without recursive expansion',()=>{
    expect(groupGraph({'proxy-groups':[{name:'G',proxies:['A','DIRECT']},{name:'A',proxies:['G']}]})).toMatchObject([{name:'G',children:['A'],members:['DIRECT']},{name:'A',children:['G']}])
  })
  it('detects earlier suffix coverage and platform caveats',()=>{
    const issues=extraDiagnostics({rules:['DOMAIN-SUFFIX,example.invalid,DIRECT','DOMAIN,a.example.invalid,Proxy','IP-ASN,1,DIRECT'],'rule-providers':{unused:{type:'inline'}}},'Clash Mi iOS')
    expect(issues.some(i=>i.message.includes('covered'))).toBe(true)
    expect(issues.some(i=>i.message.includes('ASN'))).toBe(true)
    expect(issues.some(i=>i.message.includes('No known reference'))).toBe(true)
  })
})
