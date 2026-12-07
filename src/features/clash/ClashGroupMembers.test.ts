import { expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { i18n } from '@/locales'
import ClashGroupMembers from './ClashGroupMembers.vue'
import type { Mapping, Path } from './model'

const control = { name: 'VAutocomplete', props: ['modelValue', 'label', 'items'], emits: ['update:modelValue'], template: '<div />' }
const slot = { template: '<div><slot /><slot name="append" /></div>' }
const global = { plugins: [i18n], stubs: { VAutocomplete: control, VBtn: { template: '<button><slot /></button>' }, VList: slot, VListItem: slot, VExpansionPanels: slot, VExpansionPanel: slot, VExpansionPanelText: slot } }
const props = (): { value: Mapping; path: Path; context: Mapping; noDefault: boolean } => ({
  value: { name: 'Pool', type: 'select', proxies: ['Child', 'Unknown edge', 'DIRECT'] },
  path: ['proxy-groups', 0], noDefault: true,
  context: {
    proxies: [{ name: 'Stored edge', type: 'vless' }, { name: 'Local reject', type: 'reject' }],
    'proxy-groups': [{ name: 'Pool', type: 'select', proxies: ['Child'] }, { name: 'Child', type: 'url-test' }, { name: 'Parent', type: 'select', proxies: ['Pool'] }],
  },
})

it('offers template groups, named proxies and actions directly without a client lookup', () => {
  const wrapper = mount(ClashGroupMembers, { props: props(), global })
  const lists = wrapper.findAllComponents({ name: 'VAutocomplete' })
  expect(lists).toHaveLength(3)
  expect(lists[0]!.props('items')).toEqual([{ value: 'Child', title: 'Child' }])
  expect(lists[1]!.props('items')).toEqual([{ value: 'Stored edge', title: 'Stored edge' }])
  const actions = lists[2]!.props('items').map((item: { value: string }) => item.value)
  expect(actions).toContain('REJECT')
  expect(actions).toContain('Local reject')
  expect(actions).not.toContain('Stored edge')
  expect(lists[1]!.props('modelValue')).toEqual(['Unknown edge'])
  expect(wrapper.emitted('set')).toBeUndefined()
  wrapper.unmount()
})

it('changes one picker while keeping unrelated ordered and unknown references', async () => {
  const wrapper = mount(ClashGroupMembers, { props: props(), global })
  const lists = wrapper.findAllComponents({ name: 'VAutocomplete' })
  await lists[2]!.vm.$emit('update:modelValue', ['REJECT'])
  expect(wrapper.emitted('set')?.at(-1)).toEqual([['proxy-groups', 0, 'proxies'], ['Child', 'Unknown edge', 'REJECT']])
  await lists[0]!.vm.$emit('update:modelValue', [])
  expect(wrapper.emitted('set')?.at(-1)).toEqual([['proxy-groups', 0, 'proxies'], ['Unknown edge', 'DIRECT']])
  wrapper.unmount()
})
