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
export interface Entry { profile_id: number; number: number; error?: string; uncertain?: boolean; revision?: string; published: boolean }
export interface Status {
  retry_after?: number
  limit: number
  source: 'client' | 'group' | 'default'
  entries: Entry[]
  busy: number[]
  assigned: number[]
}
export interface Chain { profile_id: number; node_id: number }

export function splitDNS(value: string) {
  return value.trim() ? value.split(',').map(addr => addr.trim()) : []
}

export function setNodes(chains: Chain[], profile: number, nodes: number[]) {
  return chains.filter(c => c.profile_id !== profile)
    .concat([...new Set(nodes)].map(node_id => ({ profile_id: profile, node_id })))
    .sort((a, b) => a.profile_id - b.profile_id || a.node_id - b.node_id)
}

export function rangeValid(input: string) {
  const match = /^(\d+)-(\d+)$/.exec(input)
  return !!match && Number(match[1]) <= Number(match[2]) && Number(match[2]) <= 2147483647
}
export function numeric(value: unknown, min: number, max: number) {
  return /^\d+$/.test(String(value)) && Number(value) >= min && Number(value) <= max
}
