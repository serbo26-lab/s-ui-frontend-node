import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/locales'
import ClashGroupControls from './ClashGroupControls.vue'
import { groupControls } from './groupControls'

const control = { props: ['modelValue', 'label', 'items'], emits: ['update:modelValue'], template: '<div />' }
const stubs = Object.fromEntries(['VTextField', 'VCombobox', 'VAutocomplete', 'VSwitch'].map(name => [name, { ...control, name }]))
const global = { plugins: [i18n], stubs }
it('does not insert defaults or coerce false, zero or numeric status on opening', () => {
  const value = { type: 'select', hidden: true, lazy: false, interval: 0, 'expected-status': 204, 'default-selected': 'Pool', future: { keep: false } }
  const before = JSON.stringify(value)
  const wrapper = mount(ClashGroupControls, { props: { value, path: ['proxy-groups', 0], fields: groupControls }, global })
  expect(wrapper.emitted('set')).toBeUndefined()
  expect(wrapper.emitted('remove')).toBeUndefined()
  expect(JSON.stringify(value)).toBe(before)
  wrapper.unmount()
})

it('maps positive switches to the documented inverse flags and writes protocol strings', async () => {
  const wrapper = mount(ClashGroupControls, { props: { value: { type: 'select', hidden: true, lazy: false, 'exclude-type': 'Http' }, path: ['proxy-groups', 0], fields: groupControls }, global })
  const switches = wrapper.findAllComponents({ name: 'VSwitch' })
  expect(switches[0]!.props('modelValue')).toBe(false)
  expect(switches.at(-1)!.props('modelValue')).toBe(true)
  await switches[0]!.vm.$emit('update:modelValue', true)
  await switches.at(-1)!.vm.$emit('update:modelValue', false)
  await wrapper.findComponent({ name: 'VAutocomplete' }).vm.$emit('update:modelValue', ['Http', 'Trojan'])
  expect(wrapper.emitted('set')).toContainEqual([['proxy-groups', 0, 'hidden'], false])
  expect(wrapper.emitted('set')).toContainEqual([['proxy-groups', 0, 'lazy'], true])
  expect(wrapper.emitted('set')).toContainEqual([['proxy-groups', 0, 'exclude-type'], 'Http|Trojan'])
  wrapper.unmount()
})
