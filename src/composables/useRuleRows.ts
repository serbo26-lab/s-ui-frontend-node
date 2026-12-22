import { ref, type Ref } from 'vue'
import { usePolicyCards } from './usePolicyCards'
import Data from '@/store/modules/data'
import type { RuleRow } from '@/types/rules'

type Once = (send: () => Promise<boolean>) => Promise<boolean>

export function rowIdentity(row: { id: number, stamp: string }) {
  return row.id + ':' + row.stamp
}

// Route and DNS rules use the same row contract. A modal keeps the id and
// stamp it opened with. Never substitute a row at its old position on save.
export function useRuleRows<T extends RuleRow<object>>(
  resource: 'rules' | 'dnsrules', rows: Readonly<Ref<T[]>>, once: Once,
) {
  const modal = ref({ visible: false, index: -1, id: 0, stamp: '', data: '', name: '' })

  function show(row?: T) {
    const index = row ? rows.value.indexOf(row) : -1
    if (row && index < 0) return
    modal.value = {
      visible: true, index, id: row?.id ?? 0, stamp: row?.stamp ?? '',
      data: row ? JSON.stringify(row.rule) : '', name: row?.name ?? '',
    }
  }

  function close() {
    modal.value.visible = false
  }

  async function save(rule: object, name: string) {
    const current = modal.value
    if (!current.visible) return
    const { id, stamp } = current
    const success = await once(() => id === 0
      ? Data().save(resource, 'new', { name, rule })
      : Data().save(resource, 'edit', { id, stamp, name, rule }))
    if (success) current.visible = false
  }

  const cards = usePolicyCards<T>(rows, {
    identity: rowIdentity,
    remove: ({ id, stamp }) => once(() => Data().save(resource, 'del', { id, stamp })),
    sort: (list, source, target) => {
      const from = list.map(row => row.id)
      const ids = [...from]
      ids.splice(target, 0, ...ids.splice(source, 1))
      return once(() => Data().save(resource, 'sort', { ids, from }))
    },
  })

  return { modal, show, close, save, cards }
}
