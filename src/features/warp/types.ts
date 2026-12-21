export interface Options {
  server: string
  port: number
  ipv6: boolean
  udp: boolean
  mtu: number
  remote_dns: boolean
  dns_mode: 'google' | 'cloudflare' | 'quad9' | 'custom'
  custom_dns: string[]
  persistent: boolean
  keepalive: number
  noise: boolean
  jc: number
  jmin: number
  jmax: number
  initial: boolean
  custom_initial: boolean
  domain: string
  timings: boolean
  ranges: Record<string, string>
  extensions: boolean
  random_trailers: boolean
  disable_cookies: boolean
}
export interface Profile { id: number; tag: string; options: Options }
export type RevokeAction = 'remove' | 'replace'
export interface Entry { action?: RevokeAction | 'expire'; revoke_after?: number; profile_id: number; number: number; error?: string; uncertain?: boolean; revision?: string; published: boolean }
export interface Status {
  removed?: number[]
  retry_after?: number
  limit: number
  source: 'single' | 'client' | 'group' | 'default'
  entries: Entry[]
  busy: number[]
  assigned: number[]
}
export type Chain = { profile_id: number } & (
  | { node_id: number; inbound_id?: never }
  | { inbound_id: number; node_id?: never }
)

export function splitDNS(value: string) {
  return value.trim() ? value.split(',').map(addr => addr.trim()) : []
}

export function setTargets(chains: Chain[], profile: number, nodes: number[], inbounds: number[]) {
  const next = chains.filter(c => c.profile_id !== profile)
  for (const node_id of new Set(nodes)) next.push({ profile_id: profile, node_id })
  for (const inbound_id of new Set(inbounds)) next.push({ profile_id: profile, inbound_id })
  return next.sort((a, b) => a.profile_id - b.profile_id ||
    (a.node_id ?? 0) - (b.node_id ?? 0) || (a.inbound_id ?? 0) - (b.inbound_id ?? 0))
}

export function mergeTargets(chains: Chain[], profile: number, nodes: number[], inbounds: number[]) {
  const existing = chains.filter(c => c.profile_id === profile)
  return setTargets(chains, profile,
    [...nodes, ...existing.flatMap(c => c.node_id ? [c.node_id] : [])],
    [...inbounds, ...existing.flatMap(c => c.inbound_id ? [c.inbound_id] : [])])
}

export function rangeValid(input: string) {
  if (input === '') return true
  const match = /^(\d+)-(\d+)$/.exec(input)
  return !!match && Number(match[1]) <= Number(match[2]) && Number(match[2]) <= 2147483647
}
export function numeric(value: unknown, min: number, max: number) {
  return /^\d+$/.test(String(value)) && Number(value) >= min && Number(value) <= max
}
