import type { Client } from '@/types/clients'

export function directNodeIDs(client: Client): number[] {
  return client.direct_nodes ?? (client.nodes ?? []).filter(id => !client.group_nodes?.includes(id))
}

export function setDirectNodeIDs(client: Client, ids: number[]) {
  client.direct_nodes = [...new Set(ids)].sort((a, b) => a - b)
  client.nodes = [...new Set([...client.direct_nodes, ...client.group_nodes ?? []])].sort((a, b) => a - b)
}
