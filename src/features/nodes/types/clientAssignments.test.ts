import { expect, it } from 'vitest'
import { createClient } from '@/types/clients'
import { directNodeIDs, setDirectNodeIDs } from './clientAssignments'

it('bulk removal drops a manual source while preserving the inherited node', () => {
  const client = createClient({ nodes: [1, 2], direct_nodes: [1], group_nodes: [1, 2] })
  setDirectNodeIDs(client, directNodeIDs(client).filter(id => id !== 1))
  expect(client.direct_nodes).toEqual([])
  expect(client.nodes).toEqual([1, 2])
  client.group_nodes = []
  setDirectNodeIDs(client, directNodeIDs(client))
  expect(client.nodes).toEqual([])
})

it('bulk add explicitly pins a group node without duplicating effective assignments', () => {
  const client = createClient({ nodes: [1, 2], direct_nodes: [], group_nodes: [1, 2] })
  setDirectNodeIDs(client, [...directNodeIDs(client), 1, 3])
  expect(client.direct_nodes).toEqual([1, 3])
  expect(client.nodes).toEqual([1, 2, 3])
  client.group_nodes = []
  setDirectNodeIDs(client, directNodeIDs(client))
  expect(client.nodes).toEqual([1, 3])
})
