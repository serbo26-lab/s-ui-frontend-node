import { expect, it } from 'vitest'
import { createClient } from '@/types/clients'
import { filterClients } from './clientFilter'

it('filters current rows, updates online status and treats a dash as a literal group', () => {
  const filter = { state: '', text: 'a[b', group: '-' }
  const before = createClient({ name: 'A[B', desc: 'old', group: '-' })
  const after = { ...before, desc: 'updated' }
  const other = { ...before, group: '' }
  expect(filterClients([before, other], filter)).toEqual([before])
  expect(filterClients([after, other], filter)).toEqual([after])
  expect(filterClients([other], filter)).toEqual([])
  expect(filterClients([after], { ...filter, state: 'online' })).toEqual([])
  expect(filterClients([after], { ...filter, state: 'online' }, [after.name])).toEqual([after])
  expect(filterClients([other], { ...filter, group: null })).toEqual([other])
})
