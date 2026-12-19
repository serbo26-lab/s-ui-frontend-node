import { afterEach, expect, it, vi } from 'vitest'
import { shallowMount, flushPromises } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { ref } from 'vue'
import { createPinia } from 'pinia'
import { i18n } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import Settings from './Settings.vue'

vi.mock('notivue', () => ({ push: { success: vi.fn() } }))
afterEach(() => vi.restoreAllMocks())

const initial = {
  success: true, msg: '',
  obj: { webPath: '/app/', webListen: '', webPort: '2095', subPort: '2096', subUpdates: '12', trafficAge: '30', sessionMaxAge: '0', statsBucketSeconds: '60' },
}
const saved = { success: true, msg: 'saved_refresh_required', obj: { reloadRequired: true } }
const refreshed = { ...initial, obj: { ...initial.obj, webListen: '127.0.0.1', webPort: '2100' } }

async function form() {
  const wrapper = shallowMount(Settings, {
    global: { plugins: [createVuetify({ components }), createPinia(), i18n], provide: { loading: ref(false) }, renderStubDefaultSlot: true },
  })
  await flushPromises()
  const listen = () => wrapper.getComponent({ name: 'VTextField' })
  const action = () => wrapper.getComponent({ name: 'VBtn' })
  async function submit(value: string) {
    listen().vm.$emit('update:modelValue', value)
    await wrapper.vm.$nextTick()
    await action().trigger('click')
    await flushPromises()
  }
  return { wrapper, listen, action, submit }
}

it('reads committed settings immediately and uses the returned values as the next diff baseline', async () => {
  const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(structuredClone(initial)).mockResolvedValue(structuredClone(refreshed))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce(saved)
    .mockResolvedValueOnce({ success: true, msg: '', obj: { settings: initial.obj } })
  const { wrapper, submit, listen } = await form()
  Data().lastLoad = 55
  await submit('127.0.0.1')
  expect(Data().lastLoad).toBe(0)
  expect(get).toHaveBeenNthCalledWith(2, 'api/settings', { editor: 1 }, { headers: { 'Cache-Control': 'no-cache' } })
  expect(listen().props('modelValue')).toBe('127.0.0.1')
  expect(post).toHaveBeenCalledTimes(1)
  await submit('localhost')
  expect(post).toHaveBeenLastCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ webListen: 'localhost' }),
  })
  wrapper.unmount()
})

it.each(['offline', 'incomplete'])('offers only a GET retry after an %s settings read', async problem => {
  const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(structuredClone(initial))
  if (problem === 'offline') get.mockRejectedValueOnce(new Error('offline'))
  else get.mockResolvedValueOnce({ success: true, msg: '', obj: { webPath: '/app/' } })
  get.mockResolvedValueOnce(structuredClone(refreshed))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(saved)
  const { wrapper, action, submit, listen } = await form()
  await submit('127.0.0.1')
  expect(listen().props('modelValue')).toBe('127.0.0.1')
  expect(action().text()).toBe(i18n.global.t('savedRefresh.refresh'))
  await action().trigger('click')
  await flushPromises()
  expect(get).toHaveBeenCalledTimes(3)
  expect(post).toHaveBeenCalledTimes(1)
  expect(action().text()).toBe(i18n.global.t('actions.save'))
  expect(action().props('disabled')).toBe(true)
  wrapper.unmount()
})

function editor(snapshot: typeof initial, stamp: string) {
  const settingsBase = Object.fromEntries(Object.keys(snapshot.obj).map(key => [key, key + stamp]))
  return { ...snapshot, obj: { settings: { ...snapshot.obj }, settingsBase } }
}

it('keeps stale settings until explicit reload and submits only the original stamps of the changed fields', async () => {
  const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(editor(initial, '-first'))
    .mockResolvedValueOnce(editor(refreshed, '-second'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce({ success: false, msg: 'settings_conflict', obj: null })
    .mockResolvedValue(editor(initial, '-third'))
  const { wrapper, submit, listen, action } = await form()
  await submit('localhost')
  expect(post).toHaveBeenCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ webListen: 'localhost' }),
    settingsBase: JSON.stringify({ webListen: 'webListen-first' }),
  })
  expect(listen().props('modelValue')).toBe('localhost')
  expect(action().props('disabled')).toBe(true)
  await action().trigger('click')
  expect(post).toHaveBeenCalledTimes(1)
  expect(get).toHaveBeenCalledTimes(1)
  wrapper.getComponent({ name: 'ConfigConflict' }).vm.$emit('reload')
  await flushPromises()
  expect(listen().props('modelValue')).toBe('127.0.0.1')
  await submit('localhost')
  expect(post).toHaveBeenLastCalledWith('api/save', expect.objectContaining({ settingsBase: JSON.stringify({ webListen: 'webListen-second' }) }))
  await submit('localhost')
  expect(post).toHaveBeenLastCalledWith('api/save', expect.objectContaining({ settingsBase: JSON.stringify({ webListen: 'webListen-third' }) }))
  wrapper.unmount()
})
