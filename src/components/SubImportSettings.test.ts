import { afterEach, expect, it } from 'vitest'
import { enableAutoUnmount, shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { i18n, languages } from '@/locales'
import { readImports, shadowrocketLaunch } from './subImport'
import SubImportSettings from './SubImportSettings.vue'

enableAutoUnmount(afterEach)

const old = {
  clash: { launch: 'clashmi://install-config?url={encoded}' },
  happ: { launch: 'happ://add/{url}' },
}
const sr = { launch: shadowrocketLaunch.direct, ios: 'https://store.invalid/ios' }
const defaults = JSON.stringify({ ...old, shadowrocket: sr })
const original = JSON.stringify(old)

function form() {
  i18n.global.locale.value = 'en'
  return shallowMount(SubImportSettings, {
    props: { modelValue: original, defaults, enabled: 'true', disabled: false, invalid: [] },
    global: { plugins: [createVuetify({ components }), i18n], renderStubDefaultSlot: true },
  })
}

it('uses a fixed method selector only for Shadowrocket and preserves both older editors', async () => {
  const wrapper = form()
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
  expect(wrapper.findAllComponents({ name: 'VSwitch' }).map(sw => sw.props('label'))).toEqual([
    i18n.global.t('setting.appImport'), 'Clash Mi', 'Happ', 'Shadowrocket',
  ])
  const select = wrapper.getComponent({ name: 'VSelect' })
  expect(select.props('modelValue')).toBe(shadowrocketLaunch.direct)
  expect(select.props('items').map((item: { value: string }) => item.value)).toEqual(Object.values(shadowrocketLaunch))
  const fields = wrapper.findAllComponents({ name: 'VTextField' })
  expect(fields.filter(field => field.props('label') === i18n.global.t('setting.appLaunch'))).toHaveLength(2)
  expect(fields.filter(field => field.props('label') === 'App Store (KZ)')).toHaveLength(2)
  select.vm.$emit('update:modelValue', shadowrocketLaunch.june)
  const value = wrapper.emitted<[string]>('update:modelValue')![0][0]
  expect(readImports(value)).toEqual({ ...old, shadowrocket: { ...sr, launch: shadowrocketLaunch.june } })
  await wrapper.setProps({ modelValue: value })
  const switches = wrapper.findAllComponents({ name: 'VSwitch' })
  switches[3].vm.$emit('update:modelValue', false)
  const disabled = wrapper.emitted<[string]>('update:modelValue')![1][0]
  expect(readImports(disabled)?.shadowrocket).toEqual({ ...sr, disabled: true, launch: shadowrocketLaunch.june })
  await wrapper.setProps({ modelValue: disabled })
  await wrapper.findAllComponents({ name: 'VBtn' })[2].trigger('click')
  expect(readImports(wrapper.emitted<[string]>('update:modelValue')![2][0])).toEqual({
    ...old, shadowrocket: { ...sr, disabled: true },
  })
})

it('preserves the original value across global toggles and old servers without defaults', async () => {
  const wrapper = form()
  await wrapper.setProps({ enabled: 'false' })
  expect(wrapper.findAllComponents({ name: 'VSwitch' })).toHaveLength(1)
  await wrapper.setProps({ enabled: 'true', defaults: original })
  expect(wrapper.findAllComponents({ name: 'VSwitch' })).toHaveLength(3)
  expect(wrapper.findComponent({ name: 'VSelect' }).exists()).toBe(false)
  await wrapper.setProps({ defaults: '' })
  expect(wrapper.findAllComponents({ name: 'VSwitch' })).toHaveLength(3)
  expect(wrapper.emitted('update:modelValue')).toBeUndefined()
})

it.each(languages)('localizes quick import and manual fallback in $value', ({ value }) => {
  for (const key of ['setting.srImportHint', 'setting.srLaunch', 'setting.srDirect', 'setting.srJune',
    'setting.srLaunchHint', 'sr.noInstall']) {
    expect(i18n.global.te(key, value), key).toBe(true)
  }
})
