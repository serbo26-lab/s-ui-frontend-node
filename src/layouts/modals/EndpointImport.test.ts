import { describe, it, expect, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import EndpointImport from './EndpointImport.vue'

vi.mock('@/plugins/httputil', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(async (path: string) => ({ success: true, msg: '', obj: path === 'api/keypairs' ? ['derived-public-key'] : {} })),
  },
}))
vi.mock('notivue', () => ({ push: { error: vi.fn(), success: vi.fn() } }))

type Vm = { rawText: string, items: { endpoint: Record<string, unknown> }[], parse: () => void, save: () => Promise<void> }

describe('EndpointImport', () => {
  it('saves a WireGuard import under a free tag with its public key filled in', async () => {
    setActivePinia(createPinia())
    Data().endpoints = [{ id: 1, type: 'wireguard', tag: 'wireguard' }] as never
    Data().outbounds = [{ id: 1, type: 'direct', tag: 'wireguard-2' }] as never
    const modal = mount(EndpointImport, {
      props: { visible: true },
      global: { plugins: [createVuetify({ components, directives }), i18n] },
    })
    const vm = modal.vm as unknown as Vm
    vm.rawText = '[Interface]\nPrivateKey = priv\nAddress = 10.0.0.2\n[Peer]\nPublicKey = pub\nEndpoint = h:51820\n'
    vm.parse()
    expect(vm.items).toHaveLength(1)
    expect(vm.items[0].endpoint.tag).toBe('wireguard-3')

    await vm.save()
    await flushPromises()

    expect(HttpUtils.get).not.toHaveBeenCalled()
    expect(HttpUtils.post).toHaveBeenCalledWith('api/keypairs', { k: 'wireguard', o: 'priv' })
    const save = vi.mocked(HttpUtils.post).mock.calls.find(([path]) => path == 'api/save')
    const form = save![1] as { object: string, action: string, data: string }
    expect(form).toMatchObject({ object: 'endpoints', action: 'new' })
    expect(JSON.parse(form.data)).toMatchObject({
      type: 'wireguard', tag: 'wireguard-3', address: ['10.0.0.2/32'],
      ext: { public_key: 'derived-public-key', keys: [] },
    })
    expect(vm.items).toHaveLength(0)
    expect(modal.emitted('close')).toBeTruthy()
  })
})

it('discards pending lookups on close without saving into a reopened dialog', async () => {
  setActivePinia(createPinia())
  const modal = mount(EndpointImport, {
    props: { visible: true },
    global: { plugins: [createVuetify({ components, directives }), i18n] },
  })
  const vm = modal.vm as unknown as Vm
  vm.rawText = '[Interface]\nPrivateKey = synthetic\nAddress = 192.0.2.2\n[Peer]\nPublicKey = pub\nEndpoint = h:51820\n'
  vm.parse()
  const pending = Promise.withResolvers<never>()
  vi.mocked(HttpUtils.post).mockClear().mockReturnValueOnce(pending.promise)
  const save = vm.save()
  await vm.save()
  expect(HttpUtils.post).toHaveBeenCalledTimes(1)
  await modal.setProps({ visible: false })
  expect(vm.rawText).toBe('')
  expect(vm.items).toHaveLength(0)
  await modal.setProps({ visible: true })
  pending.resolve({ success: true, obj: ['synthetic-public'] } as never)
  await save
  expect(HttpUtils.post).toHaveBeenCalledTimes(1)
  expect(modal.emitted('close')).toBeUndefined()
  modal.unmount()
})

it('checks server addresses before the first write in an imported batch', async () => {
  setActivePinia(createPinia())
  vi.mocked(HttpUtils.post).mockClear()
  const modal = mount(EndpointImport, {
    props: { visible: true },
    global: { plugins: [createVuetify({ components, directives }), i18n] },
  })
  const vm = modal.vm as unknown as Vm & { addressError: string }
  vm.rawText = JSON.stringify([{ type: 'openvpn-client' }, { type: 'openvpn-server', address: [] }])
  vm.parse()
  expect(vm.addressError).toBe(i18n.global.t('types.openvpn.poolInvalid'))
  await vm.save()
  expect(HttpUtils.post).not.toHaveBeenCalled()
  vm.items.splice(1, 1)
  expect(vm.addressError).toBe('')
  await vm.save()
  expect(HttpUtils.post).toHaveBeenCalledTimes(1)
  modal.unmount()
})
