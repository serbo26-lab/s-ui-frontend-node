import { expect, it } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import * as directives from 'vuetify/directives'
import { i18n } from '@/locales'
import SubJsonExt from './SubJsonExt.vue'

const global = { plugins: [createVuetify({ components, directives }), i18n] }

it('keeps the original subscription JSON untouched until the administrator edits it', async () => {
  const rule = { outbound: 'proxy', rule_set: ['geoip-cn', 'geosite-cn'] }
  const fallback = { outbound: 'direct' }
  const raw = JSON.stringify({ rules: [rule, fallback], custom: { keep: true } })
  const settings = { subJsonExt: raw }
  const wrapper = shallowMount(SubJsonExt, { props: { settings }, global })
  await wrapper.vm.$nextTick()
  expect(settings.subJsonExt).toBe(raw)
  wrapper.vm.routeFinal = 'proxy'
  await wrapper.vm.$nextTick()
  expect(JSON.parse(settings.subJsonExt)).toEqual({
    final: 'proxy', custom: { keep: true },
    rules: [
      { outbound: 'proxy', rule_set: ['geosite-cn'] },
      { outbound: 'proxy', rule_set: ['geoip-cn'] },
      fallback,
    ],
  })
  wrapper.vm.routeFinal = ''
  await wrapper.vm.$nextTick()
  expect(settings.subJsonExt).toBe(raw)
  wrapper.unmount()
})

it('reloads a replacement settings object without retaining the old draft', async () => {
  const wrapper = shallowMount(SubJsonExt, { props: { settings: { subJsonExt: '' } }, global })
  const settings = { subJsonExt: '{"final":"direct"}' }
  await wrapper.setProps({ settings })
  expect(wrapper.vm.routeFinal).toBe('direct')
  expect(settings.subJsonExt).toBe('{"final":"direct"}')
  wrapper.unmount()
})

it('keeps damaged input until the JSON editor supplies a replacement object', async () => {
  const settings = { subJsonExt: '[invalid' }
  const wrapper = shallowMount(SubJsonExt, { props: { settings }, global })
  await wrapper.vm.$nextTick()
  expect(wrapper.vm.invalidJson).toBe(true)
  expect(settings.subJsonExt).toBe('[invalid')
  wrapper.vm.saveEditor('{}')
  await wrapper.vm.$nextTick()
  expect(wrapper.vm.invalidJson).toBe(false)
  expect(settings.subJsonExt).toBe('{}')
  wrapper.unmount()
})
