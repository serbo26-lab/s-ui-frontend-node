import { expect, it } from 'vitest'
import { passTarget } from './ruleTargets'
import { validate } from './validation'
import { extraDiagnostics, simulatePacket } from './analysis'
import type { Mapping } from './model'

it('distinguishes known PASS paths from mixed, dynamic and cyclic groups',()=>{
  const config:Mapping={proxies:[{name:'Skip',type:'pass'}],'proxy-groups':[
    {name:'OnlyPass',type:'select',proxies:['Skip','PASS']},
    {name:'Nested',type:'select',proxies:['OnlyPass']},
    {name:'Mixed',type:'select',proxies:['OnlyPass','DIRECT']},
    {name:'Dynamic',type:'select',proxies:['PASS'],'include-all':true},
    {name:'Cycle',type:'select',proxies:['Cycle']},
  ]}
  for(const name of ['PASS','Skip','OnlyPass','Nested'])expect(passTarget(name,config)).toBe(true)
  for(const name of ['DIRECT','Mixed','Dynamic','Cycle','Unknown'])expect(passTarget(name,config)).toBe(false)
})

it('does not report following rules as unreachable after MATCH to a known PASS path',()=>{
  const config={proxies:[{name:'Skip',type:'pass'}],rules:['MATCH,Skip','DOMAIN,example.test,DIRECT']}
  expect(validate(config,true).some(issue=>issue.message.includes('follows MATCH'))).toBe(false)
  expect(simulatePacket(config,{domain:'example.test',network:'tcp'})).toMatchObject({status:'match',index:1,target:'DIRECT'})
  expect(validate({...config,rules:['MATCH,DIRECT','DOMAIN,example.test,REJECT']},true).some(issue=>issue.message.includes('follows MATCH'))).toBe(true)
})

it('keeps suffix overlap advisory and excludes known PASS predecessors',()=>{
  const config={'proxy-groups':[{name:'Skip',type:'select',proxies:['PASS']}],rules:['DOMAIN-SUFFIX,example.test,Skip','DOMAIN,one.example.test,DIRECT']}
  expect(extraDiagnostics(config,'Mihomo').some(issue=>issue.message.includes('covered'))).toBe(false)
  const issues=extraDiagnostics({...config,rules:['DOMAIN-SUFFIX,example.test,DIRECT','DOMAIN,one.example.test,REJECT']},'Mihomo')
  expect(issues).toContainEqual({level:'warning',path:'rules[1]',message:'Domain condition may be covered by earlier rule #1'})
  expect(extraDiagnostics({...config,rules:['DOMAIN-SUFFIX,example.test,DIRECT','DOMAIN,notexample.test,REJECT']},'Mihomo').some(issue=>issue.message.includes('covered'))).toBe(false)
})
