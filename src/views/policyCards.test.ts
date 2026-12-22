import { expect, it, vi } from 'vitest'
import { flushPromises, shallowMount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import * as components from 'vuetify/components'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import Rules from './Rules.vue'
import Dns from './Dns.vue'

it.each(['Rules', 'DNS'])('%s keeps the confirmation on the chosen card across neighbour moves', async page => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const names = ['alpha', 'beta', 'gamma']
  const resource = page === 'Rules' ? 'rules' : 'dnsrules'
  const rows = names.map((name, index) => ({
    id: index + 1, name, stamp: 'rev-' + name, rule: { [page === 'Rules' ? 'outbound' : 'server']: name },
  }))
  Data().setNewData({
    config: {
      log: {}, dns: {}, route: { rule_set: [] }, experimental: {},
      inbounds: [], outbounds: [],
    },
    [resource]: rows, configStamp: 'initial',
  })
  // Sorts and deletes now commit immediately. Mimic a fresh server snapshot,
  // so confirmation must survive reordering but cannot transfer across edits.
  const save = vi.spyOn(Data(), 'save').mockImplementation(async (object, action, data) => {
    expect(object).toBe(resource)
    const list = page === 'Rules' ? Data().rules : Data().dnsRules
    const { ids, from, id } = data as { ids: number[], from: number[], id: number }
    if (action === 'sort') expect(from).toEqual(list.map(r => r.id))
    const result = action === 'sort'
      ? ids.map(i => list.find(r => r.id === i))
      : list.filter(r => r.id !== id)
    Data().setNewData({ [resource]: JSON.parse(JSON.stringify(result)) })
    return true
  })
  const wrapper = shallowMount(page === 'Rules' ? Rules : Dns, {
    global: {
      plugins: [createVuetify({ components }), pinia, i18n],
      renderStubDefaultSlot: true,
      stubs: {
        PolicyWorkspace: false,
        ConfirmDelete: false,
        VSelect: { template: '<div />' },
        VTextField: { template: '<div />' },
      },
    },
  })
  const cards = () => wrapper.findAll('[draggable="true"]')
  const [first, chosen, last] = cards()
  await chosen.get('[icon="mdi-file-remove"]').trigger('click')
  await last.get('[icon="mdi-arrow-up"]').trigger('click')
  await flushPromises()
  expect(cards()[2].element).toBe(chosen.element)
  expect(cards().map(card => card.getComponent({ name: 'VOverlay' }).props('modelValue'))).toEqual([false, false, true])
  await chosen.trigger('dragstart')
  await first.trigger('drop')
  await flushPromises()
  expect(cards()[0].element).toBe(chosen.element)
  await chosen.get('[color="error"]').trigger('click')
  await flushPromises()
  expect(cards()).toHaveLength(2)
  expect(cards()[0].element).toBe(first.element)
  expect(cards()[1].element).toBe(last.element)
  expect(save).toHaveBeenNthCalledWith(1, resource, 'sort', { from: [1, 2, 3], ids: [1, 3, 2] })
  expect(save).toHaveBeenNthCalledWith(2, resource, 'sort', { from: [1, 3, 2], ids: [2, 1, 3] })
  expect(save).toHaveBeenNthCalledWith(3, resource, 'del', { id: 2, stamp: 'rev-beta' })
  expect(Data().config.route).not.toHaveProperty('rules')
  expect(Data().config.dns).not.toHaveProperty('rules')
  expect(rows).toHaveLength(3)
  wrapper.unmount()
})
