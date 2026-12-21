import { flushPromises, shallowMount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { i18n } from '@/locales'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import WarpChains from './WarpChains.vue'

vi.mock('./api', async () => {
  const { ref } = await import('vue')
  return { useProfiles: () => ({ profiles: ref([{ id: 5, tag: 'Tunnel' }]) }) }
})
vi.mock('@/store/modules/data', () => ({
  default: () => ({ loadInbounds: async () => [{ id: 7, tag: 'Local', users: [] }] }),
}))
vi.mock('@/features/nodes/state/nodes', () => ({
  default: () => ({ nodes: [], loaded: true, load: vi.fn() }),
}))

async function open(modelValue: string) {
  const wrapper = shallowMount(WarpChains, {
    props: { modelValue },
    global: {
      plugins: [i18n],
      renderStubDefaultSlot: true,
      stubs: { VRow: true, VCol: true, VTable: true, VBtn: true },
    },
  })
  await flushPromises()
  return wrapper
}

it('assigns a local inbound with no nodes and shows it in the editor summary', async () => {
  const wrapper = await open('[]')
  const [local, remote] = wrapper.findAllComponents(AssignmentSelect)
  expect(local!.props('disabled')).toBe(false)
  expect(remote!.props('disabled')).toBe(true)
  local!.vm.$emit('update:modelValue', [7])
  const draft = JSON.stringify([{ profile_id: 5, inbound_id: 7 }])
  expect(wrapper.emitted('update:modelValue')).toEqual([[draft]])
  await wrapper.setProps({ modelValue: draft, summary: true })
  expect(wrapper.text()).toContain('Tunnel')
  expect(wrapper.text()).toContain('Local')
  expect(wrapper.findComponent(AssignmentSelect).exists()).toBe(false)
  wrapper.unmount()
})

it('keeps the local target when the last node with the same ID is removed', async () => {
  const local = { profile_id: 5, inbound_id: 7 }
  const wrapper = await open(JSON.stringify([local, { profile_id: 5, node_id: 7 }]))
  wrapper.findAllComponents(AssignmentSelect)[1]!.vm.$emit('update:modelValue', [])
  expect(wrapper.emitted('update:modelValue')).toEqual([[JSON.stringify([local])]])
  wrapper.unmount()
})
