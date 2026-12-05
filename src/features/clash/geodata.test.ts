import { describe,expect,it } from 'vitest'
import { simulatePacket } from './analysis'
describe('geo-aware conditional simulation',()=>{
  const rules={rules:['GEOIP,private,DIRECT,no-resolve','GEOIP,LAN,DIRECT,no-resolve','DST-PORT,123,DIRECT','DOMAIN-SUFFIX,chatgpt.com,AI','GEOSITE,category-ru,DIRECT','GEOIP,RU,DIRECT,no-resolve','MATCH,Rules']}
  it('does not silently guess unresolved geographical facts',()=>{
    expect(simulatePacket(rules,{domain:'chatgpt.com',network:'tcp',ip:'192.0.2.1',port:443}).status).toBe('unknown')
  })
  it('skips no-resolve rules under explicitly unresolved metadata',()=>{
    expect(simulatePacket(rules,{domain:'chatgpt.com',network:'tcp',unresolvedIP:true,port:443})).toMatchObject({status:'match',target:'AI',index:3})
  })
  it('uses supplied complete geographic metadata and LAN',()=>{
    expect(simulatePacket(rules,{domain:'chatgpt.com',network:'tcp',ip:'192.0.2.1',geoIP:['US'],port:443})).toMatchObject({status:'match',target:'AI'})
    expect(simulatePacket(rules,{domain:'chatgpt.com',network:'tcp',ip:'192.168.1.1',geoIP:[],port:443})).toMatchObject({status:'match',target:'DIRECT',index:1})
    expect(simulatePacket(rules,{domain:'other.invalid',network:'tcp',ip:'192.0.2.1',geoIP:['RU'],geoSite:[],port:443})).toMatchObject({status:'match',target:'DIRECT',index:5})
    expect(simulatePacket(rules,{domain:'other.invalid',network:'tcp',ip:'192.0.2.1',geoIP:['US'],geoSite:['category-ru'],port:443})).toMatchObject({status:'match',target:'DIRECT',index:4})
  })
  it('continues past PASS',()=>{
    expect(simulatePacket({rules:['DOMAIN,chatgpt.com,PASS','MATCH,AI']},{domain:'chatgpt.com',network:'tcp'})).toMatchObject({status:'match',target:'AI'})
  })
})
