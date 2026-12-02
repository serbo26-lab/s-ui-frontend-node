export interface AddressMember { ip: string; rotate: boolean }
export interface AddressPool {
  node_id: number; version: number; automatic: boolean; method: 'sequential' | 'random'
  interval_seconds: number; published_ip: string; pending_id?: number
  next_switch_at: number; last_switch_at: number; last_error?: string
}
export interface AddressChange {
  id: number; previous_ip: string; target_ip: string; state: string
  created_at: number; completed_at: number; last_error?: string
}
export interface NodeAddresses {
  node_id: number; supported: boolean; managed_domain: boolean; management_ip: string
  pool: AddressPool | null; members: AddressMember[]
  inventory: { ip: string; interface: string; up: boolean }[]; observed_at: number
  changes: AddressChange[]
}

export function validAddress(value: string) {
  const parts = value.trim().split('.')
  return parts.length === 4 && parts.every(part => /^(?:0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255)
    && Number(parts[0]) > 0 && Number(parts[0]) < 224 && Number(parts[0]) !== 127
    && !(parts[0] === '169' && parts[1] === '254')
}
