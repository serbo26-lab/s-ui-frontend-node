import { enableAutoUnmount, mount, flushPromises } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n, languages } from '@/locales'
import PersonalWireGuard from './PersonalWireGuard.vue'
import messages from './messages.json'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/plugins/api', () => ({ default: { get, post } }))
enableAutoUnmount(afterEach)
afterEach(() => vi.resetAllMocks())

const profile = {
  id: 8, revision: 'r1', name: 'fixture', endpoint: '[2001:db8::1]:51820',
  addresses: ['192.0.2.1/32', '2001:db8::2/128'], allowedIPs: ['192.0.2.0/24'],
  dns: ['192.0.2.53'], mtu: 1280, keepalive: 0, hasPSK: true, options: ['udp=true', 'disable-cookies'],
}
const obj = { owner: 'stamp', createdAt: 123, profiles: [profile] }
const ok = { data: { success: true, msg: '', obj } }
const select = (name: string) => '[data-testid=wg-' + name + ']'
function screen() {
  const w = mount(PersonalWireGuard, {
    props: { clientId: 6, createdAt: 123 }, global: { plugins: [createVuetify({ components }), i18n] },
  })
  const click = async (id: string) => { await w.get(select(id)).trigger('click'); await flushPromises() }
  const file = async (value: File) => {
    w.getComponent(components.VFileInput).vm.$emit('update:modelValue', value)
    await flushPromises()
  }
  return { w, click, file }
}

it('opens on demand and shows only profile details, including keepalive zero', async () => {
  get.mockResolvedValueOnce(ok)
  const { w, click } = screen()
  expect(get).not.toHaveBeenCalled()
  await click('open')
  expect(get).toHaveBeenCalledWith('api/shadowrocket/wg', { params: { id: 6 }, timeout: 30000 })
  for (const text of ['fixture', profile.endpoint, ...profile.addresses, ...profile.allowedIPs, ...profile.dns,
    'PSK · yes', '1280', 'PersistentKeepalive · 0', ...profile.options]) expect(w.text()).toContain(text)
  expect(w.html()).not.toContain('stamp')
})

it('posts file contents only on explicit save, with no secrets in HTML, storage or events', async () => {
  get.mockResolvedValueOnce(ok)
  const posted: Record<string, string>[] = []
  post.mockImplementation(async (_, body) => { posted.push(Object.fromEntries(body)); return ok })
  const { w, click, file } = screen()
  const config = 'synthetic+/&=value'
  await click('open')
  await click('add')
  await w.get(select('name') + ' input').setValue(' new ')
  expect(w.get(select('submit')).attributes('disabled')).toBeDefined()
  await file(new File([config], 'fixture.conf'))
  expect(post).not.toHaveBeenCalled()
  expect(w.html()).not.toContain(config)
  await click('submit')
  expect(post).toHaveBeenCalledWith('api/shadowrocket/wg', expect.any(URLSearchParams), expect.anything())
  expect(posted[0]).toEqual({ id: '6', owner: 'stamp', action: 'save', name: 'new', profileId: '0', revision: '', config })
  expect(w.emitted('changed')).toEqual([[]])
  expect(JSON.stringify(localStorage)).not.toContain(config)
  expect(w.html()).not.toContain(config)
})

it('distinguishes rename, full replacement, and confirmed deletion', async () => {
  get.mockResolvedValueOnce(ok)
  const posted: Record<string, string>[] = []
  post.mockImplementation(async (_, body) => { posted.push(Object.fromEntries(body)); return ok })
  const { w, click, file } = screen()
  await click('open')
  await click('rename-8')
  expect(w.find(select('file')).exists()).toBe(false)
  await w.get(select('name') + ' input').setValue('renamed')
  await click('submit')
  await click('replace-8')
  await file(new File(['new file'], 'fixture.conf'))
  await click('submit')
  await click('delete-8')
  expect(w.text()).toContain(messages.en.confirm)
  await click('cancel')
  expect(posted).toHaveLength(2)
  await click('delete-8')
  await click('submit')
  const base = { id: '6', owner: 'stamp', profileId: '8', revision: 'r1' }
  expect(posted).toEqual([
    { ...base, action: 'save', name: 'renamed' },
    { ...base, action: 'save', name: 'fixture', config: 'new file' },
    { ...base, action: 'delete' },
  ])
})

it('does not send an empty, oversized or non-UTF8 file, or reflect an unexpected message', async () => {
  get.mockResolvedValueOnce(ok)
  post.mockResolvedValueOnce({ data: { success: false, msg: 'wgUnsupportedAWG' } })
    .mockResolvedValueOnce({ data: { success: false, msg: 'private value' } })
  const { w, click, file } = screen()
  await click('open')
  await click('replace-8')
  for (const content of ['', 'a'.repeat(65537), new Uint8Array([0xff])]) {
    await file(new File([content], 'fixture.conf'))
    await click('submit')
    expect(w.text()).toContain(messages.en.wgFile)
  }
  expect(post).not.toHaveBeenCalled()
  await file(new File(['fixture'], 'fixture.conf'))
  await click('submit')
  expect(w.text()).toContain(messages.en.wgUnsupportedAWG)
  expect(w.get(select('submit')).attributes('disabled')).toBeDefined()
  await file(new File(['fixture'], 'fixture.conf'))
  await click('submit')
  expect(w.text()).toContain(messages.en.wgRequest)
  expect(w.html()).not.toContain('private value')
  expect(w.find(select('submit')).exists()).toBe(false)
  expect(w.emitted('changed')).toBeUndefined()
})

it('requires a new read on a stale generation or revision', async () => {
  get.mockResolvedValueOnce({ data: { ...ok.data, obj: { ...obj, createdAt: 500 } } }).mockResolvedValueOnce(ok)
  post.mockResolvedValueOnce({ data: { success: false, msg: 'wgConflict' } })
  const { w, click } = screen()
  await click('open')
  expect(w.text()).toContain(messages.en.wgConflict)
  expect(w.text()).not.toContain(profile.name)
  await click('open')
  await click('delete-8')
  await click('submit')
  expect(w.text()).toContain(messages.en.wgConflict)
  expect(w.find(select('submit')).exists()).toBe(false)
})

it('drops stale client reads and cancels an upload if the client changes during file decoding', async () => {
  const old = Promise.withResolvers<typeof ok>()
  get.mockReturnValueOnce(old.promise).mockResolvedValueOnce(ok)
  const { w, click, file } = screen()
  await click('open')
  await w.setProps({ clientId: 10 })
  old.resolve(ok)
  await flushPromises()
  expect(w.text()).not.toContain(profile.name)
  await click('open')
  await click('replace-8')
  const bytes = Promise.withResolvers<ArrayBuffer>()
  const local = new File(['fixture'], 'fixture.conf')
  vi.spyOn(local, 'arrayBuffer').mockReturnValue(bytes.promise)
  await file(local)
  await click('submit')
  await w.setProps({ clientId: 11 })
  bytes.resolve(new Uint8Array([65]).buffer)
  await flushPromises()
  expect(post).not.toHaveBeenCalled()
  expect(w.find(select('file')).exists()).toBe(false)
})

it('provides every label and error in all six languages', () => {
  for (const { value } of languages) {
    for (const key of Object.keys(messages.en)) expect(i18n.global.te('personalWG.' + key, value)).toBe(true)
  }
})

it.each(['timeout', 'wgConflict'])('refreshes links after recovering a %s with a new profile list', async (failure) => {
  get.mockResolvedValueOnce(ok)
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ data: { ...ok.data, obj: { ...obj, profiles: [] } } })
  if (failure === 'timeout') post.mockRejectedValueOnce(new Error('lost response'))
  else post.mockResolvedValueOnce({ data: { success: false, msg: failure } })
  const { w, click } = screen()
  await click('open')
  await click('delete-8')
  await click('submit')
  expect(w.emitted('changed')).toBeUndefined()
  await click('open')
  expect(w.emitted('changed')).toBeUndefined()
  await click('open')
  expect(w.text()).not.toContain(profile.name)
  expect(w.emitted('changed')).toEqual([[]])
  expect(post).toHaveBeenCalledTimes(1)
})

it('does not refresh another client after an uncertain save', async () => {
  get.mockResolvedValue(ok)
  post.mockRejectedValueOnce(new Error('lost response'))
  const { w, click } = screen()
  await click('open')
  await click('delete-8')
  await click('submit')
  await w.setProps({ clientId: 7 })
  await click('open')
  expect(w.text()).toContain(profile.name)
  expect(w.emitted('changed')).toBeUndefined()
})
