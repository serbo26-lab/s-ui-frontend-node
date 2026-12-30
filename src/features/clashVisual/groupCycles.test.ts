import { expect, it } from 'vitest'
import { newGroupCycle } from './groupCycles'
import { readConfig } from './model'

function groups(...rows: [string, string][]) {
  return { 'proxy-groups': rows.map(([name, member]) => ({ name, proxies: [member] })) }
}

it('reports the path of a new cycle, including self links and merged YAML', () => {
  const self = groups(['A', 'A'])
  expect(newGroupCycle({}, self, false)).toEqual(['A', 'A'])
  const config = readConfig(
    'x: &x {proxies: [B]}\nproxy-groups: [{name: A, <<: *x}, {name: B, proxies: [C]}, {name: C, proxies: [A]}]',
  )
  expect(newGroupCycle({}, config, false)).toEqual(['A', 'B', 'C', 'A'])
})

it('keeps old errors editable and flags a separate new cycle', () => {
  const old = groups(['A', 'B'], ['B', 'A'])
  expect(newGroupCycle(old, groups(['B', 'A'], ['A', 'B']), false)).toBeUndefined()
  expect(newGroupCycle(old, groups(['A', 'B'], ['B', 'DIRECT']), false)).toBeUndefined()
  expect(newGroupCycle(old, groups(['A', 'B'], ['B', 'A'], ['C', 'C']), false)).toEqual(['C', 'C'])
})

it('leaves dynamic targets, provider names and expanded all to the generator', () => {
  const config = groups(['A', 'all'], ['all', 'A'])
  expect(newGroupCycle({}, config, true)).toBeUndefined()
  expect(newGroupCycle({}, config, false)).toEqual(['A', 'all', 'A'])
  expect(newGroupCycle({}, { 'proxy-groups': [{ name: 'A', use: ['A'], proxies: ['node'] }] }, false)).toBeUndefined()
})
