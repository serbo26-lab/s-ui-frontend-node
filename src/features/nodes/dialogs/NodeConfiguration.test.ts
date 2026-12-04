import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Http from '@/plugins/httputil'
import Nodes from '@/features/nodes/state/nodes'
import type { NodeRecord, NodesBundle } from '@/features/nodes/types/nodes'
import type { NodeConfiguration as Configuration, NodeConfigurationLive } from '@/features/nodes/types/nodeConfiguration'
import NodeConfiguration from './NodeConfiguration.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
vi.mock('vuetify', () => ({ useTheme: () => ({ current: { colors: { outline: '#000', surface: '#fff' } } }) }))

const node: NodeRecord = { id: 7, name: 'Fixture', enable: true, address: '', linkaddress: 'node.example',
  template_id: 1, desired_revision: 4, applied_revision: 4, last_seen: 0 }
const initial: Configuration = {
  node_id: 7, settings_version: 3, template_target_version: 2, management_generation: 1, authoring_digest: 'fixture-authoring',
  epoch: 'fixture-epoch', desired_spec_revision: 4, desired_spec_digest: 'fixture-spec-4',
  applied_settings_version: 3, applied_template_version: 2, applied_spec_revision: 4,
  applied_spec_digest: 'fixture-spec-4', unresolved_fields: [],
  inbound_identities: [{ tag: 'node-7-inbound-11', node_inbound_id: 11, connection_key: 'fixture-connection', name: 'VLESS', enable: true }],
  config: { inbounds: [{ tag: 'node-7-inbound-11', type: 'vless', listen_port: 443 }], dns: { servers: [] }, route: { final: 'direct' } },
}
const initialLive: NodeConfigurationLive = { node_id: 7, epoch: 'fixture-epoch', spec_revision: 4,
  spec_digest: 'fixture-spec-4', access_revision: 2, access_digest: 'fixture-access',
  applied_access_revision: 2, applied_access_digest: 'fixture-access',
  running: true, captured_at: 100, config: { inbounds: [{ type: 'vless', listen_port: 443, users: [{ uuid: 'fixture-user' }] }] } }
let desired: Configuration
let live: NodeConfigurationLive
let bundle: NodesBundle

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  setActivePinia(createPinia())
  desired = structuredClone(initial)
  live = structuredClone(initialLive)
  bundle = { nodes: [node], nodetemplates: [], nodeinbounds: [] }
  vi.mocked(Http.get).mockImplementation(async url => ({ success: true, msg: '', obj:
    structuredClone(url === 'api/node-configuration' ? desired : url === 'api/node-configuration-live' ? live : bundle) }))
})
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

function open() {
  return mount(NodeConfiguration, {
    props: { visible: true, node },
    global: { plugins: [i18n], renderStubDefaultSlot: true,
      stubs: {
        VDialog: true, VCard: true, VCardTitle: true, VCardText: true, VCardActions: true,
        VDivider: true, VRow: true, VCol: true, VSpacer: true, VAlert: true,
        VTabs: { name: 'VTabs', props: ['modelValue'], template: '<div><slot/></div>' },
        VTab: { template: '<span><slot/></span>' },
        VBtn: { name: 'VBtn', props: ['disabled', 'loading'], template: '<button :disabled="disabled"><slot/></button>' },
        VTextarea: { name: 'VTextarea', props: ['modelValue', 'readonly'], emits: ['update:modelValue'],
          template: '<textarea :value="modelValue" :readonly="readonly" @input="$emit(\'update:modelValue\', $event.target.value)" />' },
      },
    },
  })
}
function saveButton(wrapper: ReturnType<typeof open>) {
  return wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.save'))!
}

it('keeps a dirty draft through object refreshes and five-second polling while actual config refreshes independently', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    const draft = JSON.stringify({ ...desired.config, dns: { servers: [{ type: 'udp', server: '192.0.2.53' }] } }, null, 2)
    await wrapper.get('textarea').setValue(draft)
    await wrapper.setProps({ node: { ...node, last_seen: 105 } })
    expect(Http.get).toHaveBeenCalledTimes(2)
    live = { ...live, captured_at: 105, config: { log: { level: 'warn' } } }
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toBe(draft)
    expect(Http.post).not.toHaveBeenCalled()
    wrapper.getComponent({ name: 'VTabs' }).vm.$emit('update:modelValue', 'actual')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('textarea').element.value).toContain('warn')
    expect(wrapper.get('textarea').element.readOnly).toBe(true)
    expect(wrapper.findAll('button').some(button => button.text() === i18n.global.t('actions.save'))).toBe(false)
  } finally { wrapper.unmount() }
})

it('loads form changes into a clean editor and keeps a changed draft on a version conflict', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    desired = { ...desired, settings_version: 4, config: { ...desired.config, route: { final: 'proxy' } } }
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toContain('proxy')
    const draft = '{"route":{"final":"direct"},"dns":{"servers":[]}}'
    await wrapper.get('textarea').setValue(draft)
    desired = { ...desired, settings_version: 5, config: { ...desired.config, route: { final: 'other' } } }
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toBe(draft)
    expect(wrapper.text()).toContain(i18n.global.t('nodeUI.configuration.conflict'))
    expect(saveButton(wrapper).element.disabled).toBe(true)
    expect(Http.post).not.toHaveBeenCalled()
    await wrapper.findAll('button').find(button => button.text() === i18n.global.t('nodeUI.configuration.discard'))!.trigger('click')
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toContain('other')
    expect(wrapper.text()).not.toContain(i18n.global.t('nodeUI.configuration.conflict'))
  } finally { wrapper.unmount() }
})

it('retains the draft when the server rejects an unseen concurrent change', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    const draft = '{"route":{"final":"proxy"}}'
    await wrapper.get('textarea').setValue(draft)
    vi.mocked(Http.post).mockResolvedValue({ success: false, msg: 'node_configuration_version_conflict', obj: null })
    await saveButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toBe(draft)
    expect(wrapper.text()).toContain(i18n.global.t('nodeUI.configuration.conflict'))
    expect(saveButton(wrapper).element.disabled).toBe(true)
    expect(wrapper.emitted('saved')).toBeUndefined()
  } finally { wrapper.unmount() }
})

it('preserves a dirty draft when resolved source values change without advancing node counters', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    const draft = '{"route":{"final":"proxy"}}'
    await wrapper.get('textarea').setValue(draft)
    desired = { ...desired, authoring_digest: 'changed-domain-or-certificate', config: { ...desired.config, dns: { final: 'other' } } }
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toBe(draft)
    expect(wrapper.text()).toContain(i18n.global.t('nodeUI.configuration.conflict'))
    expect(saveButton(wrapper).element.disabled).toBe(true)
    expect(Http.post).not.toHaveBeenCalled()
  } finally { wrapper.unmount() }
})

it('saves native JSON with all fences, reloads workspace selection versions, and waits for matching applied versions', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    const config = { ...desired.config, inbounds: [{ tag: 'node-7-inbound-11', type: 'vless', listen_port: 8443 }],
      dns: { servers: [{ type: 'udp', server: '192.0.2.53' }] }, route: { final: 'proxy' } }
    await wrapper.get('textarea').setValue(JSON.stringify(config))
    vi.mocked(Http.post).mockImplementation(async () => {
      desired = { ...desired, config, settings_version: 4, desired_spec_revision: 5, desired_spec_digest: 'fixture-spec-5' }
      bundle.nodes = [{ ...node, settings_version: 4, template_target_version: 3, inbound_template_ids: [12] }]
      return { success: true, msg: '', obj: structuredClone(desired) }
    })
    await saveButton(wrapper).trigger('click')
    await flushPromises()
    expect(Http.post).toHaveBeenCalledWith('api/node-configuration', { data: JSON.stringify({
      node_id: 7, expected_version: 3, expected_template_version: 2, expected_generation: 1, expected_digest: 'fixture-authoring',
      inbound_identities: initial.inbound_identities, config,
    }) })
    expect(Nodes().nodes[0]?.settings_version).toBe(4)
    expect(Nodes().nodes[0]?.inbound_template_ids).toEqual([12])
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.get('textarea').element.value).toContain('8443')
    expect(wrapper.get('[aria-live="polite"]').text()).toContain(i18n.global.t('nodes.state.pending'))
    expect(saveButton(wrapper).element.disabled).toBe(true)
    live = { ...live, spec_revision: 5, spec_digest: 'fixture-spec-5' }
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(wrapper.get('[aria-live="polite"]').text()).toContain(i18n.global.t('nodes.state.applied'))
  } finally { wrapper.unmount() }
})

it('ignores a late response from another node and stops polling after closing', async () => {
  let finish: (value: { success: boolean; msg: string; obj: Configuration }) => void = () => {}
  vi.mocked(Http.get).mockImplementationOnce(() => new Promise(resolve => { finish = resolve }))
  const wrapper = open()
  try {
    await flushPromises()
    desired = { ...desired, node_id: 8, config: { log: { level: 'error' } } }
    await wrapper.setProps({ node: { ...node, id: 8 } })
    await flushPromises()
    finish({ success: true, msg: '', obj: initial })
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toContain('error')
    await wrapper.setProps({ visible: false })
    const calls = vi.mocked(Http.get).mock.calls.length
    await vi.advanceTimersByTimeAsync(10000)
    expect(Http.get).toHaveBeenCalledTimes(calls)
  } finally { wrapper.unmount() }
})

it('rejects invalid JSON without sending it or clearing the draft', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    await wrapper.get('textarea').setValue('{"dns":')
    await saveButton(wrapper).trigger('click')
    expect(Http.post).not.toHaveBeenCalled()
    expect(wrapper.get('textarea').element.value).toBe('{"dns":')
    expect(wrapper.text()).toContain(i18n.global.t('nodeUI.configuration.invalidJSON'))
  } finally { wrapper.unmount() }
})

it('allows only one save at a time and ignores a poll started before that save', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    let finishPoll: (value: { success: boolean; msg: string; obj: Configuration }) => void = () => {}
    let finishSave: (value: { success: boolean; msg: string; obj: Configuration }) => void = () => {}
    vi.mocked(Http.get).mockImplementationOnce(() => new Promise(resolve => { finishPoll = resolve }))
    await vi.advanceTimersByTimeAsync(5000)
    await wrapper.get('textarea').setValue('{"route":{"final":"proxy"}}')
    vi.mocked(Http.post).mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve }))
    await saveButton(wrapper).trigger('click')
    await saveButton(wrapper).trigger('click')
    expect(Http.post).toHaveBeenCalledTimes(1)
    expect(wrapper.get('textarea').element.readOnly).toBe(true)
    desired = { ...desired, settings_version: 4, config: { route: { final: 'proxy' } } }
    finishSave({ success: true, msg: '', obj: desired })
    await flushPromises()
    finishPoll({ success: true, msg: '', obj: initial })
    await flushPromises()
    expect(wrapper.get('textarea').element.value).toContain('proxy')
    expect(wrapper.text()).not.toContain(i18n.global.t('nodeUI.configuration.conflict'))
    expect(saveButton(wrapper).element.disabled).toBe(true)
  } finally { wrapper.unmount() }
})

it('pauses polling while saving and discards a late pre-save runtime response', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    let finishLive: (value: { success: boolean; msg: string; obj: NodeConfigurationLive }) => void = () => {}
    let finishSave: (value: { success: boolean; msg: string; obj: Configuration }) => void = () => {}
    let held = false
    vi.mocked(Http.get).mockImplementation(async url => {
      if (url === 'api/node-configuration-live' && !held) {
        held = true
        return new Promise(resolve => { finishLive = resolve })
      }
      return { success: true, msg: '', obj: structuredClone(url === 'api/node-configuration' ? desired : url === 'api/node-configuration-live' ? live : bundle) }
    })
    await vi.advanceTimersByTimeAsync(5000)
    await wrapper.get('textarea').setValue('{"route":{"final":"proxy"}}')
    vi.mocked(Http.post).mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve }))
    await saveButton(wrapper).trigger('click')
    const calls = vi.mocked(Http.get).mock.calls.length
    await vi.advanceTimersByTimeAsync(10000)
    expect(Http.get).toHaveBeenCalledTimes(calls)
    desired = { ...desired, settings_version: 4, desired_spec_revision: 5, desired_spec_digest: 'new-spec', config: { route: { final: 'proxy' } } }
    live = { ...live, spec_revision: 5, spec_digest: 'new-spec', config: { log: { level: 'error' } } }
    finishSave({ success: true, msg: '', obj: structuredClone(desired) })
    await flushPromises()
    finishLive({ success: true, msg: '', obj: initialLive })
    await flushPromises()
    wrapper.getComponent({ name: 'VTabs' }).vm.$emit('update:modelValue', 'actual')
    await wrapper.vm.$nextTick()
    expect(wrapper.get('textarea').element.value).toContain('error')
    expect(wrapper.get('[aria-live="polite"]').text()).toContain(i18n.global.t('nodes.state.applied'))
  } finally { wrapper.unmount() }
})

it('does not repeatedly query an old agent until the administrator retries', async () => {
  vi.mocked(Http.get).mockImplementation(async url => url === 'api/node-configuration-live'
    ? { success: false, msg: 'node_runtime_configuration_upgrade_required', obj: null }
    : { success: true, msg: '', obj: structuredClone(desired) })
  const wrapper = open()
  try {
    await flushPromises()
    expect(wrapper.text()).toContain(i18n.global.t('nodeUI.errors.node_runtime_configuration_upgrade_required'))
    await vi.advanceTimersByTimeAsync(15000)
    await flushPromises()
    expect(vi.mocked(Http.get).mock.calls.filter(([url]) => url === 'api/node-configuration-live')).toHaveLength(1)
    vi.mocked(Http.get).mockImplementation(async url => ({ success: true, msg: '', obj: structuredClone(url === 'api/node-configuration-live' ? live : desired) }))
    await wrapper.findAll('button').find(button => button.text() === i18n.global.t('nodes.retry'))!.trigger('click')
    await flushPromises()
    expect(vi.mocked(Http.get).mock.calls.filter(([url]) => url === 'api/node-configuration-live')).toHaveLength(2)
    expect(wrapper.text()).not.toContain(i18n.global.t('nodeUI.errors.node_runtime_configuration_upgrade_required'))
  } finally { wrapper.unmount() }
})

it('does not show an applied state when the current desired configuration cannot be read', async () => {
  const wrapper = open()
  try {
    await flushPromises()
    expect(wrapper.get('[aria-live="polite"]').text()).toContain(i18n.global.t('nodes.state.applied'))
    vi.mocked(Http.get).mockImplementation(async url => url === 'api/node-configuration'
      ? { success: false, msg: 'node_configuration_unavailable', obj: null }
      : { success: true, msg: '', obj: structuredClone(live) })
    await vi.advanceTimersByTimeAsync(5000)
    await flushPromises()
    expect(wrapper.get('[aria-live="polite"]').text()).toContain(i18n.global.t('nodes.state.pending'))
  } finally { wrapper.unmount() }
})
