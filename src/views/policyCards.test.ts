import { expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import Sortable from 'sortablejs'
import * as directives from 'vuetify/directives'
import * as components from 'vuetify/components'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/locales'
import Data from '@/store/modules/data'
import Rules from './Rules.vue'
import Dns from './Dns.vue'

it.each(['Rules', 'DNS'])('%s keeps the confirmation on the chosen rule across neighbour moves', async page => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const names = ['alpha', 'beta', 'gamma']
  const resource = page === 'Rules' ? 'rules' : 'dnsrules'
  const rows = names.map((name, index) => ({
    id: index + 1, enable: true, name, stamp: 'rev-' + name, rule: { [page === 'Rules' ? 'outbound' : 'server']: name },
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
  const wrapper = mount(page === 'Rules' ? Rules : Dns, {
    global: { plugins: [createVuetify({ components, directives }), pinia, i18n] },
    attachTo: document.body,
  })
  const body = wrapper.get('.rule-table tbody').element as HTMLElement
  const rowsInTable = () => wrapper.findAll('.rule-table tbody tr')
  const [first, chosen, last] = rowsInTable()
  await chosen.get(`button[aria-label="${i18n.global.t('actions.del')}"]`).trigger('click')
  await flushPromises()
  await last.get(`button[aria-label="${i18n.global.t('actions.moveUp')}"]`).trigger('click')
  await flushPromises()
  expect(rowsInTable()[2].element).toBe(chosen.element)
  expect(rowsInTable().map(row => row.getComponent({ name: 'VMenu' }).props('modelValue'))).toEqual([false, false, true])
  const options = (Sortable.get(body) as Sortable).options as unknown as Record<string, (event: unknown) => void>
  const item = chosen.element
  options.onChoose({ item })
  options.onStart({ item })
  body.insertBefore(item, first.element)
  options.onEnd({ item, from: body, oldDraggableIndex: 2, newDraggableIndex: 0 })
  await flushPromises()
  expect(rowsInTable()[0].element).toBe(chosen.element)
  const yes = [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === i18n.global.t('yes'))
  yes?.click()
  await flushPromises()
  expect(rowsInTable()).toHaveLength(2)
  expect(rowsInTable()[0].element).toBe(first.element)
  expect(rowsInTable()[1].element).toBe(last.element)
  expect(save).toHaveBeenNthCalledWith(1, resource, 'sort', { from: [1, 2, 3], ids: [1, 3, 2] })
  expect(save).toHaveBeenNthCalledWith(2, resource, 'sort', { from: [1, 3, 2], ids: [2, 1, 3] })
  expect(save).toHaveBeenNthCalledWith(3, resource, 'del', { id: 2, stamp: 'rev-beta' })
  expect(Data().config.route).not.toHaveProperty('rules')
  expect(Data().config.dns).not.toHaveProperty('rules')
  expect(rows).toHaveLength(3)
  wrapper.unmount()
})
