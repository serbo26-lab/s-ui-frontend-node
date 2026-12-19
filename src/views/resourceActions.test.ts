import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { push } from 'notivue'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import { createInbound } from '@/types/inbounds'
import Inbound from '@/layouts/modals/Inbound.vue'
import Inbounds from './Inbounds.vue'
import Clients from './Clients.vue'
import { createClient } from '@/types/clients'
import Outbounds from './Outbounds.vue'
import Endpoints from './Endpoints.vue'
import Services from './Services.vue'
import Tls from './Tls.vue'

vi.mock('notivue', () => ({ push: { error: vi.fn() } }))

const global = {
  plugins: [createVuetify({ components, directives }), i18n],
  renderStubDefaultSlot: true,
  stubs: {
    VCard: { template: '<div><slot name="append" /><slot /></div>' },
    VContainer: { template: '<div />' },
    VMenu: { template: '<div />' },
    VDataTable: { props: ['items'], template: '<div><slot name="item.enable" :item="items[0]" /></div>' },
  },
}
const ok = { success: true, msg: '' }
const row = () => createInbound('direct', { id: 1, tag: 'entry', listen_port: 12345 })
const current = () => ({ ...ok, obj: { inbounds: [row()] } })
const missing = { ...ok, obj: { inbounds: null } }
const props = { visible: true, id: 1 }
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  Data().inbounds = [row()]
})
afterEach(() => { vi.restoreAllMocks() })

it.each([null, {}, { inbounds: null }, { inbounds: [] }, { inbounds: [{ id: 2 }] }])(
  'prevents saving after an incomplete read (%j) and retries the requested ID', async obj => {
    const read = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce({ ...ok, obj }).mockResolvedValueOnce(current())
    const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
    const form = shallowMount(Inbound, { global, props })
    await form.vm.loadData(1)
    expect(read).toHaveBeenCalledWith('api/inbounds', { id: '1' }, { timeout: 30_000 })
    expect(form.vm.loading).toBe(false)
    expect(form.vm.loadFailed).toBe(true)
    expect(form.text()).toContain(i18n.global.t('error.resourceUnavailable'))
    await form.vm.saveChanges()
    expect(write).not.toHaveBeenCalled()
    await form.getComponent(components.VAlert).getComponent(components.VBtn).trigger('click')
    await flushPromises()
    expect(form.vm.inbound).toMatchObject({ id: 1, tag: 'entry' })
    await form.vm.saveChanges()
    expect(write).toHaveBeenCalledWith('inbounds', 'edit', expect.objectContaining({ id: 1 }), [])
    form.unmount()
  },
)

it('releases the load after a rejected request and allows closing the editor', async () => {
  vi.spyOn(HttpUtils, 'get').mockRejectedValueOnce(new Error('offline'))
  const form = shallowMount(Inbound, { global, props })
  await form.vm.loadData(1)
  expect(form.vm.loading).toBe(false)
  expect(form.vm.loadFailed).toBe(true)
  form.vm.closeModal()
  expect(form.emitted('close')).toHaveLength(1)
  form.unmount()
})

it('does not edit a new draft using the previous target after switching IDs mid-read', async () => {
  const request = Promise.withResolvers<ReturnType<typeof current>>()
  vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(request.promise).mockResolvedValueOnce(missing)
  const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const form = shallowMount(Inbound, { global, props })
  const pending = form.vm.loadData(1)
  await form.setProps({ id: 2 })
  request.resolve(current())
  await pending
  await flushPromises()
  expect(form.vm.loading).toBe(false)
  expect(form.vm.loadFailed).toBe(true)
  await form.vm.saveChanges()
  expect(write).not.toHaveBeenCalled()
  form.unmount()
})

it.each(['clone', 'toggle'])('releases %s and refuses a missing or different inbound', async action => {
  const read = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(missing)
    .mockResolvedValueOnce({ ...ok, obj: { inbounds: [{ ...row(), id: 2 }] } })
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValue(current())
  const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const page = shallowMount(Inbounds, { global })
  const button = () => page.findAllComponents(components.VBtn).find(b => b.props('icon') === 'mdi-content-duplicate')!
  const toggle = () => page.getComponent(components.VSwitch)
  function run() {
    if (action === 'toggle') toggle().vm.$emit('update:modelValue', false)
    else button().vm.$emit('click')
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    run()
    await flushPromises()
    expect(read).toHaveBeenCalledTimes(attempt)
    expect(write).not.toHaveBeenCalled()
    expect(push.error).toHaveBeenCalledTimes(attempt)
    expect(action === 'toggle' ? toggle().props('loading') : button().props('loading')).toBe(false)
  }
  run()
  run()
  await flushPromises()
  expect(read).toHaveBeenCalledTimes(4)
  expect(write).toHaveBeenCalledTimes(1)
  if (action === 'toggle') expect(write).toHaveBeenCalledWith('inbounds', 'edit', expect.objectContaining({ id: 1, enable: false }))
  else expect(write).toHaveBeenCalledWith('inbounds', 'new', expect.objectContaining({ id: 0 }))
  page.unmount()
})

it.each([
  ['services', Services], ['endpoints', Endpoints], ['outbounds', Outbounds], ['tls', Tls],
] as const)('does not open a stale %s editor for a row removed before the click', async (key, component) => {
  Data().setNewData({ [key]: [{ id: 1, name: 'one', tag: 'one', type: 'direct' }] })
  const page = shallowMount(component, { global })
  const button = page.findAllComponents(components.VBtn).find(b => b.props('icon') === 'mdi-file-edit')!
  Data().setNewData({ [key]: null })
  button.vm.$emit('click')
  await flushPromises()
  expect(push.error).toHaveBeenCalledWith({ message: i18n.global.t('error.resourceUnavailable') })
  page.unmount()
})

it('does not clone an already removed inbound from a delayed successful response', async () => {
  const request = Promise.withResolvers<ReturnType<typeof current>>()
  vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(request.promise)
  const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const page = shallowMount(Inbounds, { global })
  const button = page.findAllComponents(components.VBtn).find(b => b.props('icon') === 'mdi-content-duplicate')!
  button.vm.$emit('click')
  Data().inbounds = []
  request.resolve(current())
  await flushPromises()
  expect(write).not.toHaveBeenCalled()
  page.unmount()
})

it('reports a missing client before toggling and keeps the original edit revision on retry', async () => {
  const client = createClient({ id: 1, name: 'one', enable: true, editRevision: 'initial' })
  Data().clients = [client]
  vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce({ ...ok, obj: { clients: null } })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ ...ok, obj: { clients: [{ ...client, editRevision: 'latest' }] } })
  const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const page = shallowMount(Clients, { global })
  const toggle = page.getComponent(components.VSwitch)
  for (let attempt = 1; attempt <= 2; attempt++) {
    toggle.vm.$emit('update:modelValue', false)
    await flushPromises()
    expect(toggle.props('loading')).toBe(false)
    expect(write).not.toHaveBeenCalled()
    expect(push.error).toHaveBeenCalledTimes(attempt)
  }
  toggle.vm.$emit('update:modelValue', false)
  await flushPromises()
  expect(write).toHaveBeenCalledWith('clients', 'edit', expect.objectContaining({ enable: false, editRevision: 'initial' }))
  page.unmount()
})

it.each([
  ['inbounds', Inbounds], ['services', Services], ['endpoints', Endpoints], ['outbounds', Outbounds], ['tls', Tls],
] as const)('does not move the %s delete confirmation onto a neighbour after removal', async (key, component) => {
  const write = vi.spyOn(Data(), 'save').mockResolvedValue(true)
  const [first, second] = [1, 2].map(id => ({ id, name: 'row-' + id, tag: 'row-' + id, type: 'direct' }))
  Data().setNewData({ [key]: [first, second] })
  const page = shallowMount(component, { global })
  const remove = () => page.findAllComponents(components.VBtn).find(b => b.props('icon') === 'mdi-file-remove')!
  const overlay = () => page.findAllComponents(components.VOverlay)[0]
  await remove().trigger('click')
  expect(overlay().props('modelValue')).toBe(true)
  const staleConfirm = overlay().get('[color="error"]')
  Data().setNewData({ [key]: [second] })
  await staleConfirm.trigger('click')
  expect(write).not.toHaveBeenCalled()
  expect(overlay().props('modelValue')).toBe(false)
  await remove().trigger('click')
  await overlay().get('[color="error"]').trigger('click')
  expect(write).toHaveBeenCalledTimes(1)
  if (key === 'tls') expect(write).toHaveBeenCalledWith(key, 'del', 2)
  else expect(write).toHaveBeenCalledWith(key, 'deleteIfCurrent', { id: 2, tag: 'row-2' })
  page.unmount()
})
