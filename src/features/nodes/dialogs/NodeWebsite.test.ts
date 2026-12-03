import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Nodes from '@/features/nodes/state/nodes'
import NodeWebsite from './NodeWebsite.vue'
import type { NodeRecord } from '@/features/nodes/types/nodes'

beforeEach(() => { setActivePinia(createPinia()); vi.restoreAllMocks() })

const node: NodeRecord = { id: 7, name: 'Fixture', enable: true, website: false,
  address: '', linkaddress: 'node.example.com', template_id: 1,
  desired_revision: 1, applied_revision: 1, last_seen: 0,
  settings_version: 3, management_generation: 2, agent_website_version: 1 }

function open() {
  return mount(NodeWebsite, {
    props: { visible: true, node, domain: 'node.example.com' },
    global: { plugins: [i18n], renderStubDefaultSlot: true,
      stubs: { VDialog: true, VCard: true, VCardTitle: true, VCardText: true,
        VCardActions: true, VContainer: true, VRow: true, VCol: true,
        VDivider: true, VSpacer: true, VAlert: true,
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
