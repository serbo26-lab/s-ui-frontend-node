export interface NodeConfigurationIdentity {
  tag: string
  node_inbound_id: number
  connection_key: string
  name: string
  enable: boolean
}

export interface NodeConfiguration {
  node_id: number
  settings_version: number
  template_target_version: number
  management_generation: number
  authoring_digest: string
  epoch: string
  desired_spec_revision: number
  desired_spec_digest: string
  applied_settings_version: number
  applied_template_version: number
  applied_spec_revision: number
  applied_spec_digest: string
  inbound_identities: NodeConfigurationIdentity[]
  unresolved_fields: string[]
  config: Record<string, unknown>
}

export interface NodeConfigurationLive {
  node_id: number
  epoch: string
  spec_revision: number
  spec_digest: string
  access_revision: number
  access_digest: string
  applied_access_revision: number
  applied_access_digest: string
  running: boolean
  captured_at: number
  config: Record<string, unknown> | null
}

export interface NodeConfigurationSave {
  node_id: number
  expected_version: number
  expected_template_version: number
  expected_generation: number
  expected_digest: string
  inbound_identities: NodeConfigurationIdentity[]
  config: Record<string, unknown>
}

export function configurationVersion(value: NodeConfiguration): string {
  return JSON.stringify([value.settings_version, value.template_target_version, value.management_generation, value.authoring_digest])
}

export function configurationApplied(desired?: NodeConfiguration, live?: NodeConfigurationLive): boolean {
  return !!desired && !!live && live.running && live.config !== null && desired.node_id === live.node_id &&
    !!desired.epoch && desired.epoch === live.epoch && desired.desired_spec_revision > 0 &&
    desired.desired_spec_revision === live.spec_revision &&
    !!desired.desired_spec_digest && desired.desired_spec_digest === live.spec_digest
}
