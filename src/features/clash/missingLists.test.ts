import { expect, it } from 'vitest'
import { insertValue, readConfig } from './model'

it('creates an actual YAML sequence for the first proxy or group',()=>{
  const source='# keep\ncustom: &shared {count: 0}\ncopy: *shared\n'
  for(const key of ['proxies','proxy-groups']){
    const value={name:'First',type:key==='proxies'?'socks5':'select'}
    const next=insertValue(source,[key],0,value)
    expect(readConfig(next)[key]).toEqual([value])
    expect(next).toContain('# keep')
    expect(next).toContain('&shared')
    expect(next).toContain('*shared')
  }
})
