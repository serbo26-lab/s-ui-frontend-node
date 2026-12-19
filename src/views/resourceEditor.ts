import { shallowRef, watch, type ComputedRef } from 'vue'
import { push } from 'notivue'
import { i18n } from '@/locales'
import { deleteIfCurrent } from '@/plugins/saveResponse'
import Data from '@/store/modules/data'

export function resourceUnavailable() {
  push.error({ message: i18n.global.t('error.resourceUnavailable') })
}

// A poll can remove a row before Vue replaces the button for the old list.
// Only an explicit Add request can open the editor without a snapshot.
export function openResourceEditor(
  modal: { id: number; data: string; visible: boolean },
  rows: readonly object[],
  id: number,
  empty = '',
) {
  const row = rows.findLast(row => 'id' in row && row.id === id)
  if (id !== 0 && !row) return resourceUnavailable()
  Object.assign(modal, { id, data: id === 0 ? empty : JSON.stringify(row), visible: true })
}

// Bind confirmation to the selected snapshot. An updated list can place a
// different card at the same index or reuse the same tag for a new ID.
export function useResourceDelete<T extends object>(
  rows: ComputedRef<T[]>,
  kind: 'inbounds' | 'outbounds' | 'services' | 'endpoints' | 'tls',
) {
  const pendingDelete = shallowRef<T>()
  watch(rows, () => { pendingDelete.value = undefined }, { flush: 'sync' })

  async function confirmDelete(row: T) {
    if (pendingDelete.value !== row || !rows.value.includes(row)) return
    pendingDelete.value = undefined
    const id = 'id' in row ? row.id : undefined
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) return resourceUnavailable()
    if (kind === 'tls') return Data().save(kind, 'del', id)
    if (!('tag' in row) || typeof row.tag !== 'string') return resourceUnavailable()
    // Never retry with an unguarded tag, even on an older panel.
    return Data().save(kind, deleteIfCurrent, { id, tag: row.tag })
  }

  return { pendingDelete, confirmDelete }
}
