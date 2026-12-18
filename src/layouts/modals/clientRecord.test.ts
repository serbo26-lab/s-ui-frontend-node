import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import { createClient } from '@/types/clients'
import ClientDialog from './Client.vue'
import QrCode from './QrCode.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))

const content = { template: '<div><slot /></div>' }
const global = {
  plugins: [createVuetify({ components, directives }), i18n],
  stubs: {
    VDialog: content, VCard: content, VCardText: content, VCardActions: content, VAlert: content,
    VBtn: { template: '<button><slot /></button>' },
  },
}
const props = { visible: true, id: 1 }
const edit = () => shallowMount(ClientDialog, { props: { ...props, inboundTags: [], groups: [] }, global })
const qr = () => shallowMount(QrCode, { props, global })
function reply(id: number, name: string) {
  return { success: true, msg: '', obj: { clients: [createClient({ id, name })] } }
}

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  Data().subURI = 'https://example.test/sub/'
})

for (const [label, mount] of [['editor', edit], ['QR', qr]] as const) {
  describe(label, () => {
    it.each([1, 2])('ignores a late response after reopening for id %i', async id => {
      const first = Promise.withResolvers<ReturnType<typeof reply>>()
      vi.mocked(HttpUtils.get).mockReturnValueOnce(first.promise).mockResolvedValueOnce(reply(id, 'current'))
      const wrapper = mount()
      await wrapper.setProps({ visible: false })
      await wrapper.setProps({ visible: true, id })
      await flushPromises()
      first.resolve(reply(1, 'previous'))
      await flushPromises()
      expect(wrapper.vm.record?.name).toBe('current')
      await wrapper.setProps({ visible: false })
      expect(wrapper.vm.record).toBeUndefined()
      wrapper.unmount()
    })

    it('does not present a missing or mismatched record and allows a retry', async () => {
      vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: true, msg: '', obj: { clients: null } })
        .mockResolvedValueOnce(reply(2, 'other')).mockResolvedValueOnce(reply(1, 'current'))
      const wrapper = mount()
      for (let attempt = 0; attempt < 2; attempt++) {
        await flushPromises()
        expect(wrapper.vm.record).toBeUndefined()
        expect(wrapper.text()).toContain(i18n.global.t('client.loadFailed'))
        await wrapper.get('button').trigger('click')
      }
      await flushPromises()
      expect(wrapper.vm.record?.name).toBe('current')
      wrapper.unmount()
    })
  })
}

it('blocks saving on a load error instead of writing new credentials', async () => {
  vi.mocked(HttpUtils.get).mockResolvedValueOnce({ success: false, msg: '', obj: null })
  const wrapper = edit()
  await flushPromises()
  await wrapper.vm.saveChanges()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('does not close a different client on completion of an earlier save', async () => {
  vi.mocked(HttpUtils.get).mockResolvedValueOnce(reply(1, 'first')).mockResolvedValueOnce(reply(2, 'second'))
  const save = Promise.withResolvers<boolean>()
  vi.spyOn(Data(), 'save').mockReturnValueOnce(save.promise)
  const wrapper = edit()
  await flushPromises()
  const pending = wrapper.vm.saveChanges()
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true, id: 2 })
  await flushPromises()
  save.resolve(true)
  await pending
  expect(wrapper.emitted('close')).toBeUndefined()
  expect(wrapper.vm.client.name).toBe('second')
  wrapper.unmount()
})
