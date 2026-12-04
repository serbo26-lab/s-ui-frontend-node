import { expect, it } from 'vitest'
import { configurationApplied, configurationVersion } from './nodeConfiguration'
import type { NodeConfiguration, NodeConfigurationLive } from './nodeConfiguration'

const desired: NodeConfiguration = { node_id: 7, settings_version: 3, template_target_version: 2,
  management_generation: 1, authoring_digest: 'fixture-authoring', epoch: 'fixture-epoch', desired_spec_revision: 4,
  desired_spec_digest: 'fixture-digest', applied_settings_version: 2, applied_template_version: 1,
  applied_spec_revision: 3, applied_spec_digest: 'previous-digest', inbound_identities: [], unresolved_fields: [], config: {} }
const live: NodeConfigurationLive = { node_id: 7, epoch: 'fixture-epoch', spec_revision: 4,
  spec_digest: 'fixture-digest', access_revision: 1, access_digest: 'fixture-access',
  applied_access_revision: 1, applied_access_digest: 'fixture-access',
  running: true, captured_at: 100, config: {} }

it('reports application only for the exact compiled revision, digest and agent epoch', () => {
  expect(configurationApplied(desired, live)).toBe(true)
  expect(configurationApplied(desired, { ...live, node_id: 8 })).toBe(false)
  expect(configurationApplied(desired, { ...live, epoch: 'other-epoch' })).toBe(false)
  expect(configurationApplied(desired, { ...live, spec_revision: 3 })).toBe(false)
  expect(configurationApplied(desired, { ...live, spec_digest: 'other-digest' })).toBe(false)
  expect(configurationApplied(desired, { ...live, running: false })).toBe(false)
  expect(configurationApplied(desired, { ...live, config: null })).toBe(false)
  expect(configurationApplied({ ...desired, desired_spec_revision: 0, desired_spec_digest: '' }, live)).toBe(false)
  expect(configurationApplied(desired)).toBe(false)
})

it('treats a changed resolved authoring value as a conflict even when revision counters match', () => {
  expect(configurationVersion(desired)).not.toBe(configurationVersion({ ...desired, authoring_digest: 'changed-domain-or-certificate' }))
})
