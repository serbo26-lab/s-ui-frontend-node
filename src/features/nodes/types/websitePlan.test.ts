import { expect, it } from 'vitest'
import { websiteConnectionState, websitePlanState } from './websitePlan'
import type { WebsiteConnectionPlan, WebsitePlan } from './websitePlan'

const plan: WebsitePlan = { node_id: 7, enabled: true, applied: true, pending: false, public_port: 443, connections: [] }
const row: WebsiteConnectionPlan = { id: 11, tag: 'fixture-vless', protocol: 'vless', original_port: 8443,
  port: 443, masked: true, shared: true, reason: 'shared' }

it('separates a draft or pending delivery from applied and unavailable states', () => {
  expect(websitePlanState(plan, true)).toBe('applied')
  expect(websitePlanState(plan, false)).toBe('pending')
  expect(websitePlanState({ ...plan, pending: true }, true)).toBe('pending')
  expect(websitePlanState({ ...plan, applied: false }, true)).toBe('offline')
  expect(websitePlanState({ ...plan, enabled: false }, false)).toBe('disabled')
})

it('requires confirmed masking flags before presenting a shared or separate socket', () => {
  expect(websiteConnectionState(row)).toBe('nodeUI.websitePlan.shared')
  expect(websiteConnectionState({ ...row, shared: false })).toBe('nodes.state.disabled')
  expect(websiteConnectionState({ ...row, masked: false })).toBe('nodes.state.disabled')
  expect(websiteConnectionState({ ...row, reason: 'separate', shared: false })).toBe('nodeUI.websitePlan.separate')
  expect(websiteConnectionState({ ...row, reason: 'unsupported', masked: false })).toBe('nodeUI.websitePlan.unsupported')
  expect(websiteConnectionState({ ...row, reason: 'pending' })).toBe('nodes.state.pending')
  expect(websiteConnectionState({ ...row, reason: 'off', masked: false })).toBe('nodes.state.disabled')
})
