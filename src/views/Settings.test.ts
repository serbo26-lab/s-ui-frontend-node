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
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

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
  const age = () => wrapper.findAllComponents({ name: 'VTextField' }).find(field => field.props('label') === i18n.global.t('setting.trafficAge'))!
  return { wrapper, listen, action, submit, age }
}

it.each(['', null, '-1', '0.5', '12x', '1e3', '00', '2147483648'])('blocks invalid history age %s without clearing the draft', async value => {
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(structuredClone(initial))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'error', obj: null })
  const { wrapper, age, action, submit } = await form()
  age().vm.$emit('update:modelValue', value)
  await submit('localhost')
  expect(action().props('disabled')).toBe(true)
  expect(post).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('requires explicit consent on each retry and preserves other fields on cancel and failure', async () => {
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(structuredClone(initial))
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
  vi.stubGlobal('confirm', confirm)
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce({ success: false, msg: 'error', obj: null })
    .mockResolvedValue({ ...initial, obj: { ...initial.obj, webListen: 'localhost', trafficAge: '0' } })
  const { wrapper, age, action, submit, listen } = await form()
  age().vm.$emit('update:modelValue', '0')
  await submit('localhost')
  expect(confirm).toHaveBeenCalledWith(i18n.global.t('setting.trafficAgeConfirm'))
  expect(post).not.toHaveBeenCalled()
  for (let i = 1; i <= 2; i++) {
    expect(listen().props('modelValue')).toBe('localhost')
    expect(age().props('modelValue')).toBe('0')
    await action().trigger('click')
    await flushPromises()
    expect(post).toHaveBeenCalledTimes(i)
    expect(JSON.parse((post.mock.calls[i-1][1] as { data: string }).data)).toEqual({ webListen: 'localhost', trafficAge: '0' })
  }
  await submit('new')
  expect(confirm).toHaveBeenCalledTimes(3)
  expect(JSON.parse((post.mock.calls[2][1] as { data: string }).data)).toEqual({ webListen: 'new' })
  wrapper.unmount()
})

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
