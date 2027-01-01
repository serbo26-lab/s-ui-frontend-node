export interface ClientIPPolicy { limit: number | null }
export interface GroupIPRule { group: string; limit: number }
export interface IPConfiguration {
  revision: number
  enabled: boolean
  default_limit?: number
  activity_seconds: number
  transition_seconds: number
  trusted_proxies: string[]
  groups: GroupIPRule[]
}
export interface ClientIPStatus {
  client_id: number
  client_created_at?: number
  last_exceeded_at?: number | null
  limit_source: "" | "client" | "group" | "default"
  requested_revision: number
  applied_revision: number
  limit: number
  available: boolean
  partial?: boolean
  active_count: number | null
  checking: boolean
  applied: boolean
  updated_at: number
  denied: number
}
export interface ClientIPStatuses {
  scope: string
  enabled: boolean
  clients: ClientIPStatus[]
}
export interface IPEvent {
  id: number
  at: number
  client_id?: number
  client_created_at?: number
  code: 'configuration_changed' | 'admission_changed' | 'limit_exceeded' | 'client_limit_set' | 'client_limit_reset'
  denied: number
  active_count?: number | null
  limit?: number | null
  checking?: boolean
}

export interface IPEventFilter {
  client_id?: number
  client_created_at?: number
  confirmed_only?: boolean
}

export function validLimit(value: unknown): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 0xFFFFFFFF
}

export function effectiveLimit(policy: ClientIPPolicy | undefined, group: string, config: IPConfiguration | null): number {
  return policy?.limit ?? config?.groups.find(rule => rule.group === group)?.limit ?? config?.default_limit ?? 0
}
