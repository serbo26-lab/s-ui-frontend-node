import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/locales'
import ClashGroupForm from './ClashGroupForm.vue'

const control = { props: ['modelValue', 'label', 'items', 'disabled'], emits: ['update:modelValue'], template: '<div />' }
const controls = Object.fromEntries(['VTextField', 'VSelect', 'VCombobox', 'VAutocomplete', 'VSwitch'].map(name => [name, { ...control, name }]))
const slot = { template: '<div><slot /><slot name="append" /></div>' }
const global = { plugins: [i18n], stubs: { ...controls, ClashTree: true, ClashGroupMembers: true, ClashGroupControls: true, ClashNameFilter: true, VIcon: true, VDivider: true, VExpansionPanels: slot, VExpansionPanel: slot, VExpansionPanelText: slot, VList: slot, VListItem: slot, VBtn: true } }
const path = ['proxy-groups', 0]
const flags = { template: '', noDefault: true, supportAll: false, defaultUdp: false }
const seed = () => ({ name: 'A', type: 'select', proxies: ['DIRECT'], 'include-all': true, future: { keep: false } })

it('opens an existing group without normalizing or emitting changes', () => {
  const value = seed()
  const wrapper = mount(ClashGroupForm, { props: { ...flags, value, path, context: {}, targets: ['A', 'DIRECT'] }, global })
  expect(wrapper.emitted('set')).toBeUndefined()
  expect(wrapper.emitted('remove')).toBeUndefined()
  expect(value).toEqual(seed())
  const generic = wrapper.findComponent({ name: 'ClashTree' })
  expect(generic.props('value')).toEqual({ future: { keep: false } })
  wrapper.unmount()
})

it('offers group methods and provider names in separate controls, with loop-safe member suggestions', async () => {
  const value = { name: 'A', type: 'select', proxies: ['DIRECT'] }
  const context = { 'proxy-groups': [value, { name: 'B', proxies: ['A'] }], 'proxy-providers': { Source: {} } }
  const wrapper = mount(ClashGroupForm, { props: { ...flags, value, path, context, targets: ['A', 'B', 'DIRECT'] }, global })
  const select = wrapper.findComponent({ name: 'VSelect' })
  expect(select.props('items').map((item: { value: string }) => item.value)).toEqual(['select', 'url-test', 'fallback', 'load-balance'])
  const sources = wrapper.findComponent({ name: 'VAutocomplete' })
  expect(sources.props('items')).toEqual(['Source'])
  const composer = wrapper.findComponent({ name: 'ClashGroupMembers' })
  expect(composer.props('context')).toEqual(context)
  expect(wrapper.findComponent({ name: 'VCombobox' }).exists()).toBe(false)
  await select.vm.$emit('update:modelValue', 'url-test')
  expect(wrapper.emitted('set')).toEqual([
    [[...path, 'type'], 'url-test'], [[...path, 'url'], 'https://www.gstatic.com/generate_204'], [[...path, 'interval'], 300],
  ])
  expect(value).toEqual({ name: 'A', type: 'select', proxies: ['DIRECT'] })
  wrapper.unmount()
})
