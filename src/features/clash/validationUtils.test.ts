import { expect, it } from 'vitest'
import { dependencyCycles } from './validationUtils'
import { simulatePacket } from './simulation'

it('checks a long dependency chain without recursive stack growth', () => {
  const graph = new Map(Array.from({ length: 12000 }, (_, i) => [String(i), [String(i + 1)]]))
  expect(dependencyCycles(graph)).toEqual([])
  graph.set('12000', ['11999'])
  expect(dependencyCycles(graph)).toEqual([['11999', '12000', '11999']])
})

it.each(['10.0.0.1', '172.16.0.1', '192.168.1.1', '127.0.0.1', '169.254.1.1', '224.0.0.1', '0.0.0.0', 'fc00::1', '::', '::1', 'ff02::1', 'fe80::1'])('classifies the public local address class %s without DNS', ip => {
  expect(simulatePacket({ rules: ['GEOIP,LAN,DIRECT', 'MATCH,REJECT'] }, { domain: '', network: 'tcp', ip }).target).toBe('DIRECT')
})
