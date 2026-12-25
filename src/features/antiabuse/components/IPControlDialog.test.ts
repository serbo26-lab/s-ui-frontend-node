import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import type { Client } from '@/types/clients'
import { useIPControl } from '../state'
import type { IPConfiguration } from '../types'
import IPControlDialog from './IPControlDialog.vue'

vi.mock('@/plugins/httputil', () => ({ default: { get: vi.fn(), post: vi.fn() } }))
beforeEach(() => setActivePinia(createPinia()))
const configuration: IPConfiguration = { revision: 1, enabled: false, default_limit: 0,
  activity_seconds: 60, transition_seconds: 120, trusted_proxies: [], groups: [] }

function open() {
  const store = useIPControl()
  vi.spyOn(store, 'loadSettings').mockImplementation(async () => { store.config = structuredClone(configuration); return true })
  const wrapper = mount(IPControlDialog, { props: { visible: true }, global: {
    plugins: [i18n], directives: { tooltip: {} }, stubs: {
      VDialog: { template: '<div><slot /></div>' }, VCard: { template: '<div><slot /></div>' },
      VCardText: { template: '<div><slot /></div>' }, VCardTitle: true, VCardActions: true,
      VForm: { template: '<form><slot /></form>' }, VContainer: { template: '<div><slot /></div>' },
      VRow: { template: '<div><slot /></div>' }, VCol: { template: '<div><slot /></div>' },
      VTextField: { name: 'VTextField', props: ['modelValue', 'label'], template: '<input :value="modelValue" :aria-label="label">' },
      VSwitch: { name: 'VSwitch', props: ['modelValue', 'label'], template: '<div />' }, VDivider: true, VExpansionPanels: { name: 'VExpansionPanels', props: ['modelValue'], template: '<div><slot /></div>' },
      VExpansionPanel: { name: 'VExpansionPanel', props: ['title'], template: '<section :aria-label="title"><slot /></section>' },
      VExpansionPanelText: { template: '<div><slot /></div>' },
      VAutocomplete: { name: 'VAutocomplete', props: ['modelValue', 'items'], template: '<div />' },
      VCombobox: { name: 'VCombobox', props: ['modelValue', 'label'], template: '<div />' },
      VBtn: { template: '<button><slot /></button>' }, VDataTable: true,
    },
  } })
  return { wrapper, store }
}

it('puts default and group limits before advanced windows and allows a future group', async () => {
  const { wrapper } = open()
  await flushPromises()
  expect(wrapper.findAll('input')[0].attributes('aria-label')).toBe(i18n.global.t('ipControl.defaultLimit'))
  const add = wrapper.findAll('button').find(button => button.text() === i18n.global.t('actions.add'))!
  await add.trigger('click')
  const group = wrapper.findComponent({ name: 'VCombobox' })
  expect(group.props('modelValue')).toBe('')
  group.vm.$emit('update:modelValue', 'future-group')
  await flushPromises()
  expect(group.props('modelValue')).toBe('future-group')
  expect(wrapper.findAllComponents({ name: 'VExpansionPanel' })[0].props('title')).toBe(i18n.global.t('ipControl.advanced'))
  wrapper.unmount()
})

it('requests the full journal by exact client identity and confirmation filter', async () => {
  Data().clients = [{ id: 7, createdAt: 100, name: 'Synthetic', remark: 'Fixture' } as Client]
  const { wrapper, store } = open()
  const load = vi.spyOn(store, 'loadEvents').mockResolvedValue(true)
  await flushPromises()
  wrapper.findAllComponents({ name: 'VExpansionPanels' })[1].vm.$emit('update:modelValue', 0)
  await flushPromises()
  const picker = wrapper.findComponent({ name: 'VAutocomplete' })
  expect(picker.props('items')).toEqual([{ title: 'Synthetic · Fixture · #7', value: '7:100' }])
  picker.vm.$emit('update:modelValue', '7:100')
  await flushPromises()
  expect(load).toHaveBeenLastCalledWith({ confirmed_only: false, client_id: 7, client_created_at: 100 }, false)
  const confirmation = wrapper.findAllComponents({ name: 'VSwitch' }).find(field =>
    field.props('label') === i18n.global.t('ipControl.confirmedOnly'))!
  confirmation.vm.$emit('update:modelValue', true)
  await flushPromises()
  expect(load).toHaveBeenLastCalledWith({ confirmed_only: true, client_id: 7, client_created_at: 100 }, false)
  wrapper.unmount()
})
