import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Nodes from '../state/nodes'
import type { NodeRecord } from '../types/nodes'
import NodeClients from './NodeClients.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
beforeEach(() => setActivePinia(createPinia()))

const node = { id: 1, name: 'Fixture', groups: ['alpha'], group_revision: 1,
  usage: { clients: 2, groups: 1 } } as NodeRecord

function open(record = node) {
  const store = Nodes()
  store.nodes = [structuredClone(record)]
  const wrapper = mount(NodeClients, {
    props: { node: structuredClone(record), visible: true },
    global: { plugins: [i18n], directives: { tooltip: {} }, stubs: {
      VCombobox: { name: 'VCombobox', props: ['modelValue', 'items'], template: '<div><slot name="append" /></div>' },
      VAlert: { name: 'VAlert', props: ['text'], template: '<div>{{ text }}</div>' },
      VBtn: { template: '<button />' }, VTable: { template: '<table><slot /></table>' }, VDivider: true, VIcon: true,
    } },
  })
  return { wrapper, store, select: wrapper.findComponent({ name: 'VCombobox' }) }
}

it('preserves a group draft across parent polling and discards it only on reopen', async () => {
  const { wrapper, select } = open()
  select.vm.$emit('update:modelValue', ['alpha', 'beta'])
  await wrapper.setProps({ node: { ...structuredClone(node), group_revision: 2, groups: ['external'] } })
  expect(select.props('modelValue')).toEqual(['alpha', 'beta'])
  await wrapper.setProps({ visible: false })
  await wrapper.setProps({ visible: true })
  expect(select.props('modelValue')).toEqual(['external'])
  wrapper.unmount()
})

it('saves the opened revision and accepts confirmed counters without counting a client twice', async () => {
  const { wrapper, store, select } = open()
  const save = vi.spyOn(store, 'saveGroups').mockImplementation(async () => {
    store.nodes = [{ ...node, groups: ['alpha', 'beta'], group_revision: 2, usage: { clients: 2, groups: 2 } }]
    return true
  })
  select.vm.$emit('update:modelValue', ['beta', 'alpha'])
  await flushPromises()
  await wrapper.vm.save()
  expect(save).toHaveBeenCalledWith(1, 1, ['alpha', 'beta'], undefined)
  expect(wrapper.vm.changed).toBe(false)
  await wrapper.setProps({ node: store.nodes[0] })
  expect(wrapper.findAll('tr').map(row => row.findAll('td').at(-1)?.text())).toEqual(['2', '2'])
  wrapper.unmount()
})

it('keeps edits after a stale save and offers an explicit refresh', async () => {
  const { wrapper, store, select } = open()
  vi.spyOn(store, 'saveGroups').mockResolvedValue(false)
  store.lastSaveError = 'node_groups_conflict'
  select.vm.$emit('update:modelValue', ['beta'])
  await flushPromises()
  await wrapper.vm.save()
  expect(select.props('modelValue')).toEqual(['beta'])
  expect(wrapper.text()).toContain(i18n.global.t('nodes.groupConflict'))
  vi.spyOn(store, 'load').mockImplementation(async () => {
    store.nodes = [{ ...node, groups: ['external'], group_revision: 2 }]
  })
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(select.props('modelValue')).toEqual(['external'])
  expect(wrapper.vm.changed).toBe(false)
  wrapper.unmount()
})

it('moves a group between direct and WARP-only assignment without removing membership', async () => {
  const record = { ...node, groups: ['alpha', 'beta'], warp_only_groups: ['beta'] }
  const { wrapper, store } = open(record)
  const [direct, warp] = wrapper.findAllComponents({ name: 'VCombobox' })
  expect(direct.props('modelValue')).toEqual(['alpha'])
  expect(warp.props('modelValue')).toEqual(['beta'])
  const save = vi.spyOn(store, 'saveGroups').mockResolvedValue(false)
  direct.vm.$emit('update:modelValue', [])
  warp.vm.$emit('update:modelValue', ['alpha', 'beta'])
  await flushPromises()
  await wrapper.vm.save()
  expect(save).toHaveBeenCalledWith(1, 1, ['alpha', 'beta'], ['alpha', 'beta'])
  wrapper.unmount()
})

it('rejects conflicting group modes and leaves legacy panels unchanged', async () => {
  const legacy = open()
  expect(legacy.wrapper.findAllComponents({ name: 'VCombobox' })).toHaveLength(1)
  legacy.wrapper.unmount()
  const { wrapper, store } = open({ ...node, warp_only_groups: [] })
  const save = vi.spyOn(store, 'saveGroups')
  wrapper.findAllComponents({ name: 'VCombobox' })[1].vm.$emit('update:modelValue', ['alpha'])
  await flushPromises()
  expect(await wrapper.vm.save()).toBe(false)
  expect(save).not.toHaveBeenCalled()
  wrapper.unmount()
})
