import type { NodeInbound, NodeRecord } from '@/features/nodes/types/nodes'
import { isManagedNode } from '@/features/nodes/types/nodes'
import type { Inbound } from '@/types/inbounds'
import { setTargets, type Chain, type Profile } from './types'

type Choice = { title: string; value: number }
type Target = 'node_id' | 'inbound_id'

const isID = (id: unknown): id is number => typeof id === 'number' && Number.isSafeInteger(id) && id > 0

// Go expects exactly two unsigned integer members per row. JSON.parse drops
// duplicate keys and rounds numbers. In this flat schema no allowed key or
// value contains a colon, so each colon must start one integer field.
function integerMembers(value: string, count: number) {
  const members = value.split(':').slice(1)
  return members.length === count * 2 && members.every(v => /^\s*[1-9]\d*\s*[,}]/u.test(v))
}

// A malformed server response must never become an empty assignment on save.
export function readChains(value: string): Chain[] | undefined {
  try {
    const rows = JSON.parse(value)
    if (!Array.isArray(rows) || !integerMembers(value, rows.length)) return
    const seen = new Set<string>()
    for (const row of rows) {
      if (!isID(row?.profile_id) || Object.keys(row).length !== 2) return
      const kind = 'node_id' in row ? 'node_id' : 'inbound_id'
      const key = kind + ':' + row[kind]
      if (!isID(row[kind]) || seen.has(key)) return
      seen.add(key)
    }
    return rows
  } catch {
    return
  }
}

function eligible({ options: o }: Profile) {
  return o?.udp && (o.noise || o.initial || o.timings || (o.extensions && (o.random_trailers || o.disable_cookies)))
}

export function targetLists(local: Inbound[], nodes: NodeRecord[], remote: NodeInbound[]) {
  const withVless = new Set(remote.filter(i => i.enable && !i.retired && i.type === 'vless').map(i => i.node_id))
  return {
    inbound_id: local.filter(i => isID(i.id) && i.enable !== false && i.type === 'vless')
      .map(i => ({ title: i.tag, value: i.id })),
    node_id: nodes.flatMap(n =>
      isID(n.id) && n.enable && isManagedNode(n) && withVless.has(n.id) ? [{ title: n.name, value: n.id }] : []),
  }
}

export function chainGroups(rows: Chain[], profiles: Profile[], lists: ReturnType<typeof targetLists>, missing: string) {
  const usable = new Map(profiles.filter(eligible).map(p => [p.id, p.tag]))
  const ids = new Set([...usable.keys(), ...rows.map(r => r.profile_id)])
  const owners = (kind: Target) => new Map(rows.map(r => [r[kind], r.profile_id]))
  const ownersByKind = { node_id: owners('node_id'), inbound_id: owners('inbound_id') }
  function field(profile: number, kind: Target) {
    const selected = rows.flatMap(r => r.profile_id === profile && r[kind] ? [r[kind]] : [])
    const taken = ownersByKind[kind]
    const choices: Choice[] = usable.has(profile)
      ? lists[kind].filter(i => !taken.has(i.value) || taken.get(i.value) === profile)
      : []
    // Keep unavailable selections visible and removable. Select all must not
    // silently remove an existing dependency or offer it to another profile.
    const stale = selected.filter(id => !choices.some(i => i.value === id))
    for (const value of stale) choices.push({ title: '#' + value + ' · ' + missing, value })
    return { selected, choices, stale: stale.length > 0 }
  }
  return [...ids].sort((a, b) => a - b).map(id => ({
    id, tag: usable.get(id) ?? 'WARP-AWG #' + id + ' · ' + missing,
    inbound_id: field(id, 'inbound_id'), node_id: field(id, 'node_id'),
  }))
}

export function changeTarget(rows: Chain[], group: ReturnType<typeof chainGroups>[number], kind: Target, ids: number[]) {
  const choices = new Set(group[kind].choices.map(i => i.value))
  if (!ids.every(id => choices.has(id))) return
  return setTargets(rows, group.id,
    kind === 'node_id' ? ids : group.node_id.selected,
    kind === 'inbound_id' ? ids : group.inbound_id.selected)
}
