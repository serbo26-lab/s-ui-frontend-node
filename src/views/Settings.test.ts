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
  const nodeInterval = () => wrapper.findAllComponents({ name: 'VTextField' }).find(field => field.props('label') === i18n.global.t('trafficActions.nodeStatsBucketSeconds'))
  return { wrapper, listen, action, submit, age, nodeInterval }
}

it('does not add the node interval to settings from an older panel', async () => {
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(structuredClone(initial))
  const { wrapper, nodeInterval } = await form()
  expect(nodeInterval()).toBeUndefined()
  wrapper.unmount()
})

it('saves only a valid node interval and its own revision', async () => {
  const settings = { ...initial.obj, nodeStatsBucketSeconds: '600' }
  const settingsBase = Object.fromEntries(Object.keys(settings).map(key => [key, 'v1-' + key]))
  const response = { ...initial, obj: { settings, settingsBase } }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(structuredClone(response))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(response)
  const { wrapper, nodeInterval, action } = await form()
  expect(nodeInterval()?.props('modelValue')).toBe('600')
  for (const value of ['', null, '0', '-1', '1.5', '12x', '1e3', '86401']) {
    nodeInterval()!.vm.$emit('update:modelValue', value)
    await wrapper.vm.$nextTick()
    expect(action().props('disabled')).toBe(true)
  }
  nodeInterval()!.vm.$emit('update:modelValue', '300')
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/save', expect.objectContaining({
    data: JSON.stringify({ nodeStatsBucketSeconds: '300' }),
    settingsBase: JSON.stringify({ nodeStatsBucketSeconds: 'v1-nodeStatsBucketSeconds' }),
  }))
  wrapper.unmount()
})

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
  expect(confirm).toHaveBeenCalledWith(i18n.global.t('trafficActions.ageConfirm'))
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

const subscriptions = {
  ...initial.obj,
  subURI: 'https://list.invalid/client/',
  subKeyFile: '', subCertFile: '', subDomain: '', subPath: '/private/',
  subImportEnabled: 'true', subImportApps: '{}',
  subShadowrocket: 'true', subShadowrocketIP: '', subShadowrocketConf: '[Rule]\nFINAL,DIRECT\n',
}

it.each(['', subscriptions.subURI])('guards edited IPs even if the subscription URI is %s', async subURI => {
  const snapshot = { ...initial, obj: { ...subscriptions, subURI } }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor(snapshot, '-before'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'error', obj: null })
  const { wrapper, action } = await form()
  const field = wrapper.findAllComponents({ name: 'VTextField' }).find(input => input.props('label') === i18n.global.t('sr.ip'))!
  const preview = () => wrapper.getComponent({ name: 'ShadowrocketEditor' }).props('updateURL')
  field.vm.$emit('update:modelValue', '10.0.0.7')
  await wrapper.vm.$nextTick()
  expect(preview()).toBe((subURI || 'https://subscription.invalid/') + '{client-token}/shadowrocket.conf')
  expect(action().props('disabled')).toBe(true)
  expect(field.props('errorMessages')).toBe(i18n.global.t('sr.invalidIP'))
  await action().trigger('click')
  expect(post).not.toHaveBeenCalled()
  field.vm.$emit('update:modelValue', '\uFEFF192.0.2.1')
  await wrapper.vm.$nextTick()
  expect(preview()).toBe((subURI || 'https://subscription.invalid/') + '{client-token}/shadowrocket.conf')
  expect(action().props('disabled')).toBe(true)
  await action().trigger('click')
  expect(post).not.toHaveBeenCalled()
  const pasted = '\u0085192.0.2.1\u0085'
  field.vm.$emit('update:modelValue', pasted)
  await wrapper.vm.$nextTick()
  expect(preview()).toBe((subURI || 'http://192.0.2.1:2096/private/') + '{client-token}/shadowrocket.conf')
  expect(action().props('disabled')).toBe(false)
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/save', expect.objectContaining({
    data: JSON.stringify({ subShadowrocketIP: pasted }),
    settingsBase: JSON.stringify({ subShadowrocketIP: 'subShadowrocketIP-before' }),
  }))
  field.vm.$emit('update:modelValue', '192.0.2.1')
  await wrapper.vm.$nextTick()
  expect(preview()).toBe((subURI || 'http://192.0.2.1:2096/private/') + '{client-token}/shadowrocket.conf')
  expect(action().props('disabled')).toBe(false)
  await action().trigger('click')
  expect(post).toHaveBeenCalledWith('api/save', expect.objectContaining({ data: JSON.stringify({ subShadowrocketIP: '192.0.2.1' }) }))
  wrapper.unmount()
})

it('does not repair a saved empty port or block unrelated changes', async () => {
  const snapshot = { ...initial, obj: { ...subscriptions, subURI: 'https://proxy.invalid:/' } }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor(snapshot, '-before'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'error', obj: null })
  const { wrapper, submit } = await form()
  expect(wrapper.getComponent({ name: 'ShadowrocketEditor' }).props('updateURL'))
    .toBe('https://subscription.invalid/{client-token}/shadowrocket.conf')
  await submit('localhost')
  expect(post).toHaveBeenCalledWith('api/save', expect.objectContaining({
    data: JSON.stringify({ webListen: 'localhost' }),
    settingsBase: JSON.stringify({ webListen: 'webListen-before' }),
  }))
  wrapper.unmount()
})

it('allows clearing a legacy IP and saving unrelated settings without resending it', async () => {
  const snapshot = { ...initial, obj: { ...subscriptions, subShadowrocketIP: 'host.invalid' } }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor(snapshot, '-before'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'error', obj: null })
  const { wrapper, submit, action } = await form()
  await submit('localhost')
  expect(post).toHaveBeenCalledWith('api/save', expect.objectContaining({ data: JSON.stringify({ webListen: 'localhost' }) }))
  const field = wrapper.findAllComponents({ name: 'VTextField' }).find(input => input.props('label') === i18n.global.t('sr.ip'))!
  field.vm.$emit('update:modelValue', '')
  await wrapper.vm.$nextTick()
  expect(action().props('disabled')).toBe(false)
  await action().trigger('click')
  expect(post).toHaveBeenLastCalledWith('api/save', expect.objectContaining({ data: JSON.stringify({ webListen: 'localhost', subShadowrocketIP: '' }) }))
  wrapper.unmount()
})

it('saves only Shadowrocket assignments and their stamp, independently of Clash and rules', async () => {
  const clash = '[{"profile_id":4,"node_id":1}]'
  const changed = '[{"profile_id":2,"node_id":1}]'
  const obj = { ...subscriptions, warpChains: clash, subShadowrocketChains: '[]' }
  const next = { ...obj, subShadowrocketChains: changed }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj }, '-before'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(editor({ ...initial, obj: next }, '-after'))
  const { wrapper, action } = await form()
  const chains = () => wrapper.getComponent({ name: 'ShadowrocketEditor' })
  expect(chains().props('chains')).toBe('[]')
  expect(chains().props('warpOnly')).toBeUndefined()
  chains().vm.$emit('update:chains', changed)
  await wrapper.vm.$nextTick()
  expect(wrapper.getComponent({ name: 'ClashVisualDialog' }).props('chains')).toBe(clash)
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ subShadowrocketChains: changed }),
    settingsBase: JSON.stringify({ subShadowrocketChains: 'subShadowrocketChains-before' }),
  })
  expect(chains().props('chains')).toBe(changed)
  expect(action().props('disabled')).toBe(true)
  wrapper.unmount()
})

it('saves the WARP-only field separately and moves a node between scopes in a single guarded update', async () => {
  const selected = '[{"profile_id":2,"node_id":1}]'
  const key = 'subShadowrocketWarpOnlyChains'
  const obj = { ...subscriptions, subShadowrocketChains: '[]', [key]: '[]' }
  const next = { ...obj, [key]: selected }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj }, '-before'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValueOnce(editor({ ...initial, obj: next }, '-after'))
    .mockResolvedValue({ success: false, msg: 'settings_conflict', obj: null })
  const { wrapper, action } = await form()
  const chains = () => wrapper.getComponent({ name: 'ShadowrocketEditor' })
  expect(chains().props('warpOnly')).toBe('[]')
  chains().vm.$emit('update:warpOnly', selected)
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenLastCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ [key]: selected }),
    settingsBase: JSON.stringify({ [key]: key + '-before' }),
  })
  expect(chains().props('warpOnly')).toBe(selected)
  expect(action().props('disabled')).toBe(true)
  chains().vm.$emit('update:warpOnly', '[]')
  chains().vm.$emit('update:chains', selected)
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  const submitted = post.mock.calls[1][1] as { data: string; settingsBase: string }
  expect(JSON.parse(submitted.data)).toEqual({ subShadowrocketChains: selected, [key]: '[]' })
  expect(JSON.parse(submitted.settingsBase)).toEqual({ subShadowrocketChains: 'subShadowrocketChains-after', [key]: key + '-after' })
  expect(chains().props('disabled')).toBe(true)
  expect(chains().props('chains')).toBe(selected)
  expect(chains().props('warpOnly')).toBe('[]')
  wrapper.unmount()
})

it('saves an empty allowlist with its own stamp, preserving the disabled publication and chain settings', async () => {
  const key = 'subShadowrocketFilter'
  const initialFilter = '{"version":1,"enabled":false,"allow":[]}'
  const restricted = '{"version":1,"enabled":true,"allow":[]}'
  const obj = { ...subscriptions, subShadowrocket: 'false', subShadowrocketChains: '[]',
    subShadowrocketWarpOnlyChains: '[]', [key]: initialFilter }
  const updated = { ...obj, [key]: restricted }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj }, '-before'))
  const post = vi.spyOn(HttpUtils, 'post')
    .mockResolvedValueOnce({ success: true, msg: '', obj: { line: 0 } })
    .mockResolvedValueOnce(editor({ ...initial, obj: updated }, '-after'))
    .mockResolvedValue({ success: false, msg: 'settings_conflict', obj: null })
  const { wrapper, action } = await form()
  const filter = () => wrapper.getComponent({ name: 'ShadowrocketFilter' })
  expect(filter().props('modelValue')).toBe(initialFilter)
  filter().vm.$emit('update:modelValue', restricted)
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/shadowrocketPreview', { checkTemplate: obj.subShadowrocketConf }, expect.anything())
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenLastCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ [key]: restricted }),
    settingsBase: JSON.stringify({ [key]: key + '-before' }),
  })
  expect(action().props('disabled')).toBe(true)
  filter().vm.$emit('update:modelValue', initialFilter)
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenLastCalledWith('api/save', expect.objectContaining({ settingsBase: JSON.stringify({ [key]: key + '-after' }) }))
  expect(filter().props('disabled')).toBe(true)
  expect(filter().props('modelValue')).toBe(initialFilter)
  wrapper.unmount()
})

it('blocks a filtered template before saving and releases it after correction', async () => {
  const obj = { ...subscriptions, subShadowrocketFilter: '{"version":1,"enabled":true,"allow":[]}' }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj }, '-before'))
  const post = vi.spyOn(HttpUtils, 'post')
    .mockResolvedValueOnce({ success: true, msg: '', obj: { line: 2 } })
    .mockResolvedValueOnce({ success: true, msg: '', obj: { line: 0 } })
  const { wrapper, action } = await form()
  const conf = wrapper.getComponent({ name: 'ShadowrocketEditor' })
  const text = '[Proxy Group]\nDemo = fallback,DIRECT,PROXY\n[Rule]\nFINAL,Demo'
  conf.vm.$emit('update:modelValue', text)
  await flushPromises()
  expect(wrapper.get('[data-testid="sr-template-warning"]').text()).toContain('Demo')
  expect(action().props('disabled')).toBe(true)
  await action().trigger('click')
  expect(post).toHaveBeenCalledTimes(1)
  conf.vm.$emit('update:modelValue', text.replace('fallback', 'select'))
  await flushPromises()
  expect(wrapper.find('[data-testid="sr-template-warning"]').exists()).toBe(false)
  expect(action().props('disabled')).toBe(false)
  wrapper.unmount()
})

it('ignores obsolete template checks and can retry a failed check', async () => {
  const obj = { ...subscriptions, subShadowrocketFilter: '{"version":1,"enabled":true,"allow":[]}' }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj }, '-before'))
  let finish!: () => void
  vi.spyOn(HttpUtils, 'post')
    .mockImplementationOnce(() => new Promise(resolve => {
      finish = () => resolve({ success: true, msg: '', obj: { line: 0 } })
    }))
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ success: true, msg: '', obj: { line: 0 } })
  const { wrapper, action } = await form()
  const conf = wrapper.getComponent({ name: 'ShadowrocketEditor' })
  conf.vm.$emit('update:modelValue', '[Rule]\nFINAL,REJECT')
  await flushPromises()
  expect(action().props('disabled')).toBe(true)
  conf.vm.$emit('update:modelValue', '[Rule]\nFINAL,PROXY')
  await flushPromises()
  finish()
  await flushPromises()
  expect(action().props('disabled')).toBe(true)
  await wrapper.get('[data-testid="sr-template-warning"]').get('v-btn-stub').trigger('click')
  await flushPromises()
  expect(action().props('disabled')).toBe(false)
  wrapper.unmount()
})

it('guards only the edited Shadowrocket template and keeps it until an explicit conflict reload', async () => {
  const snapshot = { ...initial, obj: subscriptions }
  const changed = '\uFEFF[Rule]\r\n# тест + &\r\nFINAL,PROXY\r\n'
  const other = { ...subscriptions, subShadowrocketConf: '[Rule]\nFINAL,REJECT\n' }
  const get = vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(editor(snapshot, '-before'))
    .mockResolvedValueOnce(editor({ ...initial, obj: other }, '-after'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'settings_conflict', obj: null })
  const { wrapper, action } = await form()
  const conf = () => wrapper.getComponent({ name: 'ShadowrocketEditor' })
  expect(conf().props('chains')).toBeUndefined()
  expect(wrapper.findComponent({ name: 'ShadowrocketFilter' }).exists()).toBe(false)
  expect(conf().props('updateURL')).toBe('https://list.invalid/client/{client-token}/shadowrocket.conf')
  conf().vm.$emit('update:modelValue', changed)
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ subShadowrocketConf: changed }),
    settingsBase: JSON.stringify({ subShadowrocketConf: 'subShadowrocketConf-before' }),
  })
  expect(conf().props('modelValue')).toBe(changed)
  expect(action().props('disabled')).toBe(true)
  await action().trigger('click')
  expect(post).toHaveBeenCalledTimes(1)
  expect(get).toHaveBeenCalledTimes(1)
  wrapper.getComponent({ name: 'ConfigConflict' }).vm.$emit('reload')
  await flushPromises()
  expect(conf().props('modelValue')).toBe(other.subShadowrocketConf)
  expect(action().props('disabled')).toBe(true)
  wrapper.unmount()
})

it('preserves both Shadowrocket and application catalog validation in the same Settings form', async () => {
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj: subscriptions }, '-read'))
  const post = vi.spyOn(HttpUtils, 'post')
  const { wrapper, action } = await form()
  const conf = wrapper.getComponent({ name: 'ShadowrocketEditor' })
  const catalog = wrapper.getComponent({ name: 'SubImportSettings' })
  conf.vm.$emit('update:modelValue', '[Rule]\nFINAL,PROXY\n')
  conf.vm.$emit('validity', false)
  await wrapper.vm.$nextTick()
  expect(action().props('disabled')).toBe(true)
  await action().trigger('click')
  conf.vm.$emit('validity', true)
  catalog.vm.$emit('update:modelValue', 'malformed')
  await wrapper.vm.$nextTick()
  expect(action().props('disabled')).toBe(true)
  await action().trigger('click')
  expect(post).not.toHaveBeenCalled()
  catalog.vm.$emit('update:modelValue', subscriptions.subImportApps)
  await wrapper.vm.$nextTick()
  expect(action().props('disabled')).toBe(false)
  wrapper.unmount()
})

it('protects catalog changes with the original field stamp independently from rule publication', async () => {
  const old = { clash: { launch: 'clashmi://install-config?url={encoded}' }, happ: { launch: 'happ://add/{url}' } }
  const snapshot = { ...initial, obj: { ...subscriptions, subImportApps: JSON.stringify(old) } }
  const before = editor(snapshot, '-initial')
  const defaults = JSON.stringify({ ...old, shadowrocket: { launch: 'shadowrocket://add/{url}' } })
  vi.spyOn(HttpUtils, 'get').mockResolvedValue({ ...before, obj: { ...before.obj, subImportDefaults: defaults } })
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'settings_conflict', obj: null })
  const { wrapper, action } = await form()
  const catalog = wrapper.getComponent({ name: 'SubImportSettings' })
  expect(catalog.props('defaults')).toBe(defaults)
  expect(action().props('disabled')).toBe(true)
  catalog.vm.$emit('update:modelValue', defaults)
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ subImportApps: defaults }),
    settingsBase: JSON.stringify({ subImportApps: 'subImportApps-initial' }),
  })
  expect(catalog.props('modelValue')).toBe(defaults)
  expect(action().props('disabled')).toBe(true)
  expect(wrapper.getComponent({ name: 'ShadowrocketEditor' }).props('modelValue')).toBe(subscriptions.subShadowrocketConf)
  wrapper.unmount()
})

it('leaves a malformed Shadowrocket binding untouched when saving Clash settings', async () => {
  const damaged = '[{"profile_id":1,"node_id":1,"node_id":2}]'
  const clash = '[{"profile_id":1,"node_id":1}]'
  const obj = { ...subscriptions, warpChains: '[]', subShadowrocketChains: damaged }
  vi.spyOn(HttpUtils, 'get').mockResolvedValue(editor({ ...initial, obj }, '-before'))
  const next = { ...obj, warpChains: clash }
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue(editor({ ...initial, obj: next }, '-after'))
  const { wrapper, action } = await form()
  wrapper.getComponent({ name: 'ClashVisualDialog' }).vm.$emit('update:chains', clash)
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(post).toHaveBeenCalledWith('api/save', {
    object: 'settings', action: 'set', data: JSON.stringify({ warpChains: clash }),
    settingsBase: JSON.stringify({ warpChains: 'warpChains-before' }),
  })
  expect(wrapper.getComponent({ name: 'ShadowrocketEditor' }).props('chains')).toBe(damaged)
  wrapper.unmount()
})

it('preserves a conflicted chain draft until explicit reload and never retries with a stale stamp', async () => {
  const initialRow = '[{"profile_id":1,"node_id":1}]'
  const replacement = '[{"profile_id":2,"node_id":1}]'
  const snapshot = { ...subscriptions, subShadowrocketChains: initialRow }
  const changed = { ...snapshot, subShadowrocketChains: replacement }
  vi.spyOn(HttpUtils, 'get').mockResolvedValueOnce(editor({ ...initial, obj: snapshot }, '-before'))
    .mockResolvedValueOnce(editor({ ...initial, obj: changed }, '-changed'))
  const post = vi.spyOn(HttpUtils, 'post').mockResolvedValue({ success: false, msg: 'settings_conflict', obj: null })
  const { wrapper, action } = await form()
  const chains = () => wrapper.getComponent({ name: 'ShadowrocketEditor' })
  chains().vm.$emit('update:chains', '[]')
  await wrapper.vm.$nextTick()
  await action().trigger('click')
  await flushPromises()
  expect(chains().props('chains')).toBe('[]')
  expect(chains().props('disabled')).toBe(true)
  await action().trigger('click')
  expect(post).toHaveBeenCalledTimes(1)
  wrapper.getComponent({ name: 'ConfigConflict' }).vm.$emit('reload')
  await flushPromises()
  expect(chains().props('chains')).toBe(replacement)
  expect(chains().props('disabled')).toBe(false)
  expect(action().props('disabled')).toBe(true)
  wrapper.unmount()
})
