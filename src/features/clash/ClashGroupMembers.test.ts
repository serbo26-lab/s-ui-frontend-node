import { expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { i18n } from '@/locales'
import ClashGroupMembers from './ClashGroupMembers.vue'
import HttpUtils, { type Msg } from '@/plugins/httputil'

vi.mock('@/store/modules/data', () => ({ default: () => ({ clients: [{ name: 'Example client', enable: true }] }) }))
vi.mock('@/plugins/httputil', () => ({ default: { post: vi.fn() } }))
const control = { props: ['modelValue', 'label', 'items', 'disabled'], emits: ['update:modelValue'], template: '<div />' }
const slot = { template: '<div><slot /><slot name="append" /></div>' }
const global = { plugins: [i18n], stubs: { VSelect: { ...control, name: 'VSelect' }, VAutocomplete: { ...control, name: 'VAutocomplete' }, VBtn: { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' }, VList: slot, VListItem: slot, VExpansionPanels: slot, VExpansionPanel: slot, VExpansionPanelText: slot, VAlert: slot } }
const props = () => ({ value: { name: 'Pool', type: 'select', proxies: ['DIRECT'] }, path: ['proxy-groups', 0], context: { 'proxy-groups': [{ name: 'Pool', type: 'select', proxies: ['DIRECT'] }] }, template: 'proxy-groups: [{name: Pool, type: select, proxies: [DIRECT]}]\n', noDefault: true, supportAll: false, defaultUdp: false })

it('loads real client names only on request and keeps actions outside the connection picker', async () => {
  vi.mocked(HttpUtils.post).mockClear()
  vi.mocked(HttpUtils.post).mockResolvedValueOnce({ success: true, msg: '', obj: { yaml: 'proxies: [{name: Example edge, type: vless, password: private-fixture}]\n', groups: [{ name: 'Pool', effective: ['Example edge'], incomplete: false }], inspectionAvailable: true } })
  const wrapper = mount(ClashGroupMembers, { props: props(), global })
  expect(HttpUtils.post).not.toHaveBeenCalled()
  const lists = wrapper.findAllComponents({ name: 'VAutocomplete' })
  expect(lists[1]!.props('items')).toEqual([])
  await lists[0]!.vm.$emit('update:modelValue', 'Example client')
  await wrapper.findAll('button')[0]!.trigger('click')
  await flushPromises()
  expect(lists[1]!.props('items')).toEqual([{ value: 'Example edge', title: 'Example edge (vless)' }])
  expect(wrapper.emitted('catalog')?.at(-1)).toEqual([[{ name: 'Example edge', type: 'vless' }]])
  expect(JSON.stringify(wrapper.emitted())).not.toContain('private-fixture')
  await wrapper.setProps({ context: { 'proxy-groups': [{ name: 'Pool', type: 'select', proxies: ['Example edge'] }] }, template: 'proxy-groups: [{name: Pool, type: select, proxies: [Example edge]}]\n' })
  expect(lists[1]!.props('items')).toEqual([{ value: 'Example edge', title: 'Example edge (vless)' }])
  await wrapper.findComponent({ name: 'VSelect' }).vm.$emit('update:modelValue', 'action')
  expect(lists[1]!.props('items').map((item: { value: string }) => item.value)).toContain('REJECT')
  expect(lists[1]!.props('items').map((item: { value: string }) => item.value)).not.toContain('Example edge')
  await wrapper.findComponent({ name: 'VSelect' }).vm.$emit('update:modelValue', 'group')
  expect(lists[1]!.props('items')).toEqual([])
  wrapper.unmount()
})

it('discards a late response when the edited draft changes', async () => {
  let resolve!: (value: Msg) => void
  vi.mocked(HttpUtils.post).mockImplementationOnce(() => new Promise(done => { resolve = done }) as ReturnType<typeof HttpUtils.post>)
  const wrapper = mount(ClashGroupMembers, { props: props(), global })
  await wrapper.findAllComponents({ name: 'VAutocomplete' })[0]!.vm.$emit('update:modelValue', 'Example client')
  await wrapper.findAll('button')[0]!.trigger('click')
  await wrapper.setProps({ template: 'proxy-groups: []\n' })
  resolve({ success: true, msg: '', obj: { yaml: 'proxies: [{name: Old edge, type: vless}]\n' } })
  await flushPromises()
  expect(wrapper.findAllComponents({ name: 'VAutocomplete' })[1]!.props('items')).toEqual([])
  expect(wrapper.emitted('catalog')?.some(event => JSON.stringify(event).includes('Old edge'))).toBe(false)
  wrapper.unmount()
})
