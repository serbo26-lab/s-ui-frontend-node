import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n } from '@/locales'
import HttpUtils, { type Msg } from '@/plugins/httputil'
import Endpoint from './Endpoint.vue'
import Logs from './Logs.vue'
import Outbound from './Outbound.vue'
import Sessions from './Sessions.vue'
import Tls from './Tls.vue'

const global = { plugins: [createVuetify({ components }), i18n] }
const ok = { success: true, msg: '', obj: null }
const props = { visible: true, id: 0 }
afterEach(() => { vi.restoreAllMocks() })

it('keeps sessions closed when a refresh returns after disconnection', async () => {
  const snapshot = { ...ok, obj: [{ id: 'one' }] }
  const pending = Promise.withResolvers<Msg<unknown>>()
  vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(snapshot).mockReturnValueOnce(pending.promise)
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(ok)
  const view = shallowMount(Sessions, {
    global: { ...global, renderStubDefaultSlot: true },
    props: { visible: false, resource: 'user', tag: 'current' },
  })
  await view.setProps({ visible: true })
  await flushPromises()
  expect(view.getComponent(components.VDataTable).props('items')).toEqual(snapshot.obj)
  const refresh = view.findAllComponents(components.VIcon).find(icon => icon.props('icon') === 'mdi-refresh')
  expect(refresh).toBeDefined()
  refresh!.vm.$emit('click')
  view.getComponent(components.VBtn).vm.$emit('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/closeSessions', { u: 'current' })
  pending.resolve(snapshot)
  await flushPromises()
  expect(view.findComponent(components.VDataTable).exists()).toBe(false)
  expect(view.findComponent(components.VAlert).exists()).toBe(true)
  view.unmount()
})

it('allows a retry after log loading failed', async () => {
  const read = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce({ ...ok, success: false })
    .mockResolvedValue({ ...ok, obj: ['line'] })
  const view = shallowMount(Logs, {
    global: { ...global, renderStubDefaultSlot: true },
    props: { visible: false, control: { visible: false } },
  })
  await view.setProps({ visible: true })
  await flushPromises()
  const refresh = view.getComponent(components.VBtn)
  expect(refresh.props('loading')).toBe(false)
  refresh.vm.$emit('click')
  await flushPromises()
  expect(read).toHaveBeenCalledTimes(2)
  expect(view.text()).toContain('line')
  view.unmount()
})

it('discards an old certificate response when a new TLS draft opens', async () => {
  const pending = Promise.withResolvers<Msg<unknown>>()
  vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(pending.promise)
  const view = shallowMount(Tls, { global, props: { ...props, data: '', providers: [] } })
  const earlier = view.vm.genSelfSigned()
  await view.setProps({ visible: false })
  await view.setProps({ visible: true })
  view.vm.inTls.certificate_path = '/new/certificate'
  pending.resolve({ ...ok, obj: ['synthetic'] })
  await earlier
  expect(view.vm.inTls.certificate_path).toBe('/new/certificate')
  expect(view.vm.usePath).toBe(0)
  view.unmount()
})

it('ignores a converted link when the original draft has been closed', async () => {
  const pending = Promise.withResolvers<Msg<unknown>>()
  vi.spyOn(HttpUtils, 'post').mockReturnValueOnce(pending.promise)
  const view = shallowMount(Outbound, { global, props })
  view.vm.link = 'fixture'
  const earlier = view.vm.linkConvert()
  await view.setProps({ visible: false })
  await view.setProps({ visible: true })
  view.vm.outbound.tag = 'current'
  pending.resolve({ ...ok, obj: { tag: 'old' } })
  await earlier
  expect(view.vm.outbound.tag).toBe('current')
  expect(view.vm.link).toBe('')
  view.unmount()
})

it('preserves a reopened WireGuard endpoint when a pending key request completes', async () => {
  const pending = Promise.withResolvers<Msg<unknown>>()
  vi.spyOn(HttpUtils, 'get').mockReturnValueOnce(pending.promise)
  const view = shallowMount(Endpoint, { global, props })
  const earlier = view.vm.changeType()
  expect(view.vm.loading).toBe(true)
  await view.setProps({ visible: false })
  const data = JSON.stringify({ id: 7, type: 'wireguard', tag: 'current' })
  await view.setProps({ visible: true, id: 7, data })
  pending.resolve({ ...ok, obj: [] })
  await earlier
  expect(view.vm.loading).toBe(false)
  expect(view.vm.endpoint.tag).toBe('current')
  view.unmount()
})
