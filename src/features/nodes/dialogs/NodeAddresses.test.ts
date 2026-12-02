import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { i18n } from '@/locales'
import Http from '@/plugins/httputil'
import type { NodeAddresses as AddressView } from '../types/nodeAddresses'
import type { NodeRecord } from '../types/nodes'
import NodeAddresses from './NodeAddresses.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const node: NodeRecord = {
  id: 1, name: 'Fixture', address: 'https://node.example', linkaddress: 'node.example',
  enable: true, template_id: 0, desired_revision: 1, applied_revision: 1, last_seen: 100,
}
const value: AddressView = {
  node_id: 1, supported: true, managed_domain: true, management_ip: '192.0.2.1',
  pool: { node_id: 1, version: 1, automatic: false, method: 'sequential', interval_seconds: 60,
    published_ip: '192.0.2.1', next_switch_at: 0, last_switch_at: 0 },
  members: [{ ip: '192.0.2.1', rotate: true }, { ip: '192.0.2.2', rotate: true }],
  inventory: [], observed_at: 100, changes: [],
}

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

function open() {
  vi.useFakeTimers()
  vi.mocked(Http.get).mockResolvedValue({ success: true, msg: '', obj: structuredClone(value) })
  return mount(NodeAddresses, {
    props: { visible: true, node },
    global: {
      plugins: [i18n], renderStubDefaultSlot: true,
      directives: { tooltip: () => {} },
      stubs: {
        VDialog: true, VCard: true, VCardTitle: true, VCardText: true, VCardActions: true,
        VContainer: true, VDivider: true, VRow: true, VCol: true, VSpacer: true,
        VAlert: true, VTable: true,
        VCheckbox: { name: 'VCheckbox', props: ['modelValue'], template: '<div/>' },
        VExpansionPanels: true, VExpansionPanel: true, VExpansionPanelTitle: true, VExpansionPanelText: true,
        VSwitch: { name: 'VSwitch', props: ['modelValue'], template: '<div/>' },
        VSelect: { name: 'VSelect', props: ['modelValue'], template: '<div/>' },
        VTextField: { name: 'VTextField', props: ['modelValue'], template: '<div/>' },
        VCombobox: { name: 'VCombobox', props: ['modelValue'], template: '<div/>' },
        VBtn: { template: '<button><slot/></button>' },
      },
    },
  })
}

it('preserves the draft through node-object refreshes and address polling', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    wrapper.getComponent({ name: 'VSwitch' }).vm.$emit('update:modelValue', true)
    wrapper.getComponent({ name: 'VSelect' }).vm.$emit('update:modelValue', 'random')
    wrapper.getComponent({ name: 'VTextField' }).vm.$emit('update:modelValue', 15)
    wrapper.getComponent({ name: 'VCombobox' }).vm.$emit('update:modelValue', '192.0.2.3')
    wrapper.findAllComponents({ name: 'VCheckbox' })[0]!.vm.$emit('update:modelValue', false)
    await wrapper.find('button[aria-label="Move down"]').trigger('click')
    await wrapper.setProps({ node: { ...node, last_seen: 105 } })
    expect(Http.get).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(15000)
    await flushPromises()
    expect(wrapper.getComponent({ name: 'VSwitch' }).props('modelValue')).toBe(true)
    expect(wrapper.getComponent({ name: 'VSelect' }).props('modelValue')).toBe('random')
    expect(wrapper.getComponent({ name: 'VTextField' }).props('modelValue')).toBe(15)
    expect(wrapper.getComponent({ name: 'VCombobox' }).props('modelValue')).toBe('192.0.2.3')
    expect(wrapper.findAllComponents({ name: 'VCheckbox' }).map(field => field.props('modelValue'))).toEqual([true, false])
    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true })
    await flushPromises()
    expect(wrapper.getComponent({ name: 'VSwitch' }).props('modelValue')).toBe(false)
    await wrapper.setProps({ node: { ...node, id: 2 } })
    await flushPromises()
    expect(Http.get).toHaveBeenLastCalledWith('api/node-addresses', { node_id: 2, refresh: 0 })
  } finally { wrapper.unmount() }
})
