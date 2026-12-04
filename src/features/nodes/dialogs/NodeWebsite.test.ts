import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Nodes from '@/features/nodes/state/nodes'
import Http from '@/plugins/httputil'
import NodeWebsite from './NodeWebsite.vue'
import type { NodeRecord } from '@/features/nodes/types/nodes'
import type { WebsitePlan } from '@/features/nodes/types/websitePlan'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

let plan: WebsitePlan
beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  plan = { node_id: 7, enabled: false, applied: true, pending: false, public_port: 0, connections: [] }
  vi.mocked(Http.get).mockImplementation(async () => ({ success: true, msg: '', obj: structuredClone(plan) }))
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

const node: NodeRecord = { id: 7, name: 'Fixture', enable: true, website: false,
  address: '', linkaddress: 'node.example.com', template_id: 1,
  desired_revision: 1, applied_revision: 1, last_seen: 0,
  settings_version: 3, management_generation: 2, agent_website_version: 2 }

function open() {
  return mount(NodeWebsite, {
    props: { visible: true, node, domain: 'node.example.com' },
    global: { plugins: [i18n], renderStubDefaultSlot: true,
      stubs: { VDialog: true, VCard: true, VCardTitle: true, VCardText: true,
        VCardActions: true, VContainer: true, VRow: true, VCol: true,
        VDivider: true, VSpacer: true, VAlert: true, VTable: { template: '<table><slot/></table>' },
        VBtn: { template: '<button><slot/></button>' },
        VTextField: { props: ['modelValue'], template: '<span>{{modelValue}}</span>' },
        VSwitch: { props: ['modelValue'], emits: ['update:modelValue'], template: '<input type="checkbox" :checked="modelValue" @change="$emit(\'update:modelValue\', !modelValue)" />' } },
    },
  })
}

it('keeps unsaved selection and the confirmed target through background refreshes', async () => {
  const store = Nodes()
  const save = vi.spyOn(store, 'saveWebsite').mockResolvedValue(true)
  const wrapper = open()
  expect(save).not.toHaveBeenCalled()
  await wrapper.find('input').trigger('change')
  await wrapper.setProps({ node: { ...node, settings_version: 4 }, domain: 'other.example.com' })
  expect(wrapper.find('input').element.checked).toBe(true)
  expect(wrapper.text()).toContain('node.example.com')
  expect(wrapper.text()).not.toContain('other.example.com')
  await wrapper.findAll('button')[1]!.trigger('click')
  await flushPromises()
  expect(save).toHaveBeenCalledWith(node, true)
  expect(wrapper.emitted('close')).toHaveLength(1)
  wrapper.unmount()
})

it('cancel leaves the node unchanged', async () => {
  const save = vi.spyOn(Nodes(), 'saveWebsite').mockResolvedValue(true)
  const wrapper = open()
  await wrapper.find('input').trigger('change')
  await wrapper.findAll('button')[0]!.trigger('click')
  expect(save).not.toHaveBeenCalled()
  expect(wrapper.emitted('close')).toHaveLength(1)
  wrapper.unmount()
})

it('shows confirmed shared ports and unsupported protocols without projecting the unsaved switch', async () => {
  plan = { ...plan, enabled: true, public_port: 443, connections: [
    { id: 11, tag: 'fixture-vless', protocol: 'vless', original_port: 8443, port: 443, masked: true, shared: true, reason: 'shared' },
    { id: 12, tag: 'fixture-tuic', protocol: 'tuic', original_port: 9443, port: 9443, masked: false, shared: false, reason: 'unsupported' },
  ] }
  const wrapper = open()
  try {
    await flushPromises()
    const rows = wrapper.findAll('tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.findAll('td')[2]!.text()).toBe('443')
    expect(rows[0]!.text()).toContain(i18n.global.t('nodeUI.websitePlan.shared'))
    expect(rows[1]!.text()).toContain(i18n.global.t('nodeUI.websitePlan.unsupported'))
    expect(wrapper.text()).toContain(i18n.global.t('nodes.state.pending'))
    expect(Http.get).toHaveBeenCalledWith('api/node-website-plan', { id: 7 })
    expect(Http.post).not.toHaveBeenCalled()
  } finally { wrapper.unmount() }
})

it('refreshes confirmed application while preserving the unsaved switch', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    await wrapper.find('input').trigger('change')
    expect(wrapper.text()).toContain(i18n.global.t('nodes.state.pending'))
    plan = { ...plan, enabled: true, pending: true, applied: false }
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.find('input').element.checked).toBe(true)
    expect(wrapper.text()).toContain(i18n.global.t('nodes.state.pending'))
    plan = { ...plan, pending: false, applied: true }
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.find('input').element.checked).toBe(true)
    expect(wrapper.text()).toContain(i18n.global.t('nodes.state.applied'))
    expect(Http.post).not.toHaveBeenCalled()
  } finally { wrapper.unmount() }
})

it('ignores a late result for another node', async () => {
  let resolve!: (value: { success: boolean; msg: string; obj: WebsitePlan }) => void
  vi.mocked(Http.get).mockImplementationOnce(() => new Promise(done => { resolve = done }))
  const wrapper = open()
  try {
    await wrapper.setProps({ node: { ...node, id: 8 } })
    plan = { ...plan, node_id: 8 }
    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    resolve({ success: true, msg: '', obj: { ...plan, node_id: 7, enabled: true, connections: [
      { id: 99, tag: 'stale-node', protocol: 'vless', original_port: 443, port: 443, masked: true, shared: true, reason: 'shared' },
    ] } })
    await flushPromises()
    expect(wrapper.text()).not.toContain('stale-node')
  } finally { wrapper.unmount() }
})

it('retains the last confirmed plan after a failed read and retries only on request', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    vi.mocked(Http.get).mockResolvedValueOnce({ success: false, msg: 'read_failed', obj: null })
    await vi.advanceTimersByTimeAsync(5000)
    expect(wrapper.text()).toContain(i18n.global.t('nodeUI.websitePlan.loadFailed'))
    const count = vi.mocked(Http.get).mock.calls.length
    await vi.advanceTimersByTimeAsync(10000)
    expect(Http.get).toHaveBeenCalledTimes(count)
    await wrapper.findAll('button').find(button => button.text() === i18n.global.t('nodes.retry'))!.trigger('click')
    await flushPromises()
    expect(Http.get).toHaveBeenCalledTimes(count + 1)
    expect(wrapper.text()).not.toContain(i18n.global.t('nodeUI.websitePlan.loadFailed'))
  } finally { wrapper.unmount() }
})
