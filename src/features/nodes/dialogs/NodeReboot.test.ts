import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Nodes from '@/features/nodes/state/nodes'
import NodeReboot from './NodeReboot.vue'

vi.mock('notivue', () => ({ push: { success: vi.fn() } }))
beforeEach(() => { setActivePinia(createPinia()); vi.clearAllMocks() })
afterEach(() => { vi.restoreAllMocks() })

const offer = { node_id: 7, expected_generation: 3, available: false, access_required: false }
function open() {
  return mount(NodeReboot, {
    props: { visible: true, name: 'Fixture', offer },
    global: {
      plugins: [i18n], renderStubDefaultSlot: true,
      stubs: { VDialog: true, VCard: true, VCardText: true, VCardActions: true,
        VSpacer: true, VDivider: true, VAlert: true,
        VBtn: { template: '<button><slot/></button>' } },
    },
  })
}

it('sends only an explicit confirmation for the displayed target', async () => {
  vi.spyOn(crypto, 'randomUUID').mockImplementation(() => { throw new Error('Unavailable outside a secure context') })
  const store = Nodes()
  const reboot = vi.spyOn(store, 'rebootNode').mockResolvedValue(true)
  const wrapper = open()
  expect(reboot).not.toHaveBeenCalled()
  await wrapper.setProps({ offer: { ...offer, expected_generation: 4 } })
  await wrapper.findAll('button')[1]!.trigger('click')
  await flushPromises()
  expect(reboot).toHaveBeenCalledWith(offer, expect.any(String))
  expect(wrapper.emitted('close')).toHaveLength(1)
  wrapper.unmount()
})

it('keeps one request key through a failed response and a background refresh', async () => {
  const store = Nodes()
  const reboot = vi.spyOn(store, 'rebootNode').mockResolvedValue(false)
  store.lastSaveError = 'node_reboot_failed'
  const wrapper = open()
  await wrapper.findAll('button')[1]!.trigger('click')
  await flushPromises()
  await wrapper.setProps({ name: 'Updated', offer: { ...offer } })
  await wrapper.findAll('button')[1]!.trigger('click')
  await flushPromises()
  expect(reboot.mock.calls[0]).toEqual(reboot.mock.calls[1])
  expect(wrapper.text()).toContain('Could not confirm')
  expect(wrapper.emitted('close')).toBeUndefined()
  wrapper.unmount()
})
