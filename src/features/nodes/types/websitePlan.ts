export interface WebsiteConnectionPlan {
  id: number
  tag: string
  protocol: string
  original_port: number
  port: number
  masked: boolean
  shared: boolean
  reason: 'off' | 'pending' | 'unsupported' | 'separate' | 'shared'
}

export interface WebsitePlan {
  node_id: number
  enabled: boolean
  applied: boolean
  pending: boolean
  public_port: number
  udp_port?: number
  connections: WebsiteConnectionPlan[]
}

export function websitePlanState(plan: WebsitePlan, enabled: boolean): string {
  if (enabled !== plan.enabled || plan.pending) return 'pending'
  if (!plan.applied) return 'offline'
  return plan.enabled ? 'applied' : 'disabled'
}

export function websiteConnectionState(row: WebsiteConnectionPlan): string {
  if (row.reason === 'pending') return 'nodes.state.pending'
  if (row.reason === 'unsupported') return 'nodeUI.websitePlan.unsupported'
  if (row.masked && row.shared && row.reason === 'shared') return 'nodeUI.websitePlan.shared'
  if (row.masked && row.reason === 'separate') return 'nodeUI.websitePlan.separate'
  return 'nodes.state.disabled'
}
