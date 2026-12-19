import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { i18n } from '@/locales'
import Http from '@/plugins/httputil'
import NodeSpecEntry from '../dialogs/NodeSpecEntry.vue'
import NodeWorkspace from './NodeWorkspace.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn() } }))
vi.mock('@/composables/useThemeSwitcher', () => ({ useThemeSwitcher: () => ({ isNodes: false }) }))

const containers = [
  'VAlert', 'VCard', 'VCardActions', 'VCardSubtitle', 'VCardText', 'VCardTitle', 'VChip', 'VCol',
  'VContainer', 'VDialog', 'VDivider', 'VExpansionPanel', 'VExpansionPanelText', 'VExpansionPanelTitle',
  'VExpansionPanels', 'VIcon', 'VList', 'VProgressLinear', 'VRow', 'VSelect', 'VSkeletonLoader', 'VSpacer',
  'VSwitch', 'VTab', 'VTabs', 'VTextField', 'VTooltip', 'VWindow', 'VWindowItem',
]

it('checks a node domain against the installed IP when editing a REALITY override', async () => {
  const fixtures: Record<string, unknown> = {
    'api/nodes': {
      nodes: [{ id: 7, name: 'Test node', linkaddress: 'node.example', enable: true, tls_status: null,
        assignment_mode: 'node', agent_protocol: 2, template_target_version: 1 }],
      installations: [{ node_id: 7, ip: '192.0.2.20' }],
      nodetemplates: [], nodeinbounds: [],
    },
    'api/node-resources': { domains: [], certificates: [], dnsprofiles: [], dnsrecords: [] },
    'api/node-workspace': {
      connections: [], overrides: [], tasks: [],
      spec: { entries: [{ connection_key: 'primary', name: 'Primary', protocol: 'vless', enable: true, sources: {},
        options: { listen: '192.0.2.20', listen_port: 443, tls: { enabled: true, server_name: 'node.example',
          reality: { enabled: true, handshake: { server: 'node.example', server_port: 8443 } } } } }] },
    },
  }
  vi.mocked(Http.get).mockImplementation(async url => ({ success: true, msg: '', obj: structuredClone(fixtures[url]) }))
  const wrapper = shallowMount(NodeWorkspace, {
    global: {
      plugins: [createPinia(), i18n],
      renderStubDefaultSlot: true,
      stubs: {
        ...Object.fromEntries(containers.map(name => [name, true])),
        NodeCard: { template: '<div><slot name="actions"/></div>' },
        VListItem: { template: '<div><slot name="append"/></div>' },
        VBtn: { template: '<button><slot/></button>' },
        NodeSpecEntry: false,
      },
    },
  })
  try {
    await flushPromises()
    await wrapper.get(`[aria-label="${i18n.global.t('nodes.openNode')} Test node"]`).trigger('click')
    await flushPromises()
    await wrapper.get(`[aria-label="${i18n.global.t('nodeUI.override')} Primary"]`).trigger('click')
    const entry = wrapper.getComponent(NodeSpecEntry)
    await entry.findAll('button').find(button => button.text() === i18n.global.t('nodeUI.tlsSettings'))!.trigger('click')
    const validate = entry.getComponent({ name: 'TlsModal' }).props('validateRealityTarget')
    expect(validate('node.example', 443)).toBe(i18n.global.t('nodeUI.errors.node_reality_handshake_loop'))
    expect(validate('node.example', 8443)).toBe('')
    expect(validate('other.example', 443)).toBe('')
  } finally {
    wrapper.unmount()
  }
})
