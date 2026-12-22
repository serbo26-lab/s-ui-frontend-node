import { expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { useRuleRows } from './useRuleRows'
import { useSaving } from '@/plugins/saving'
import Data from '@/store/modules/data'

function open(resource: 'rules' | 'dnsrules') {
  setActivePinia(createPinia())
  const rows = ref([
    { id: 5, name: 'first', stamp: 'a', rule: { action: 'reject' } },
    { id: 9, name: 'second', stamp: 'b', rule: { action: 'reject' } },
  ])
  return { rows, ...useRuleRows(resource, rows, useSaving().once) }
}

it.each(['rules', 'dnsrules'] as const)('keeps the original %s id and stamp through a reorder', async resource => {
  const page = open(resource)
  const pending = Promise.withResolvers<boolean>()
  const save = vi.spyOn(Data(), 'save').mockReturnValueOnce(pending.promise)
  page.show(page.rows.value[0])
  page.rows.value.reverse()
  const rule = { action: 'reject' }
  const saving = page.save(rule, 'renamed')
  expect(save).toHaveBeenCalledWith(resource, 'edit', { id: 5, stamp: 'a', rule, name: 'renamed' })
  page.close()
  page.show(page.rows.value[0])
  pending.resolve(true)
  await saving
  expect(page.modal.value).toMatchObject({ visible: true, id: 9, name: 'second' })
})

it.each(['rules', 'dnsrules'] as const)('invalidates an obsolete %s deletion after reload', async resource => {
  const { rows, cards } = open(resource)
  const save = vi.spyOn(Data(), 'save')
  const original = rows.value[0]
  cards.requestRemoval(original)
  rows.value[0] = { ...original, stamp: 'changed' }
  expect(cards.confirming(rows.value[0])).toBe(false)
  await cards.remove(original)
  expect(save).not.toHaveBeenCalled()
})
