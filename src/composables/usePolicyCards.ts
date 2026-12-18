import { shallowRef, type Ref } from 'vue'

// Policy entries have no persistent ID. Keep UI identity outside the config
// and resolve positions again when the operator confirms or finishes a drag.
export function usePolicyCards<T extends object>(items: Readonly<Ref<T[]>>) {
  const keys = new WeakMap<T, symbol>()
  const pending = shallowRef<T>()
  let dragged: T | undefined

  function key(item: T) {
    const id = keys.get(item) ?? Symbol()
    keys.set(item, id)
    return id
  }

  function confirming(item: T) {
    return pending.value === item
  }

  function requestRemoval(item: T) {
    pending.value = item
  }

  function cancelRemoval(item: T) {
    if (confirming(item)) pending.value = undefined
  }

  function remove(item: T) {
    if (!confirming(item)) return
    pending.value = undefined
    const index = items.value.indexOf(item)
    if (index >= 0) items.value.splice(index, 1)
  }

  function reposition(item: T, target: number) {
    const rows = items.value
    const from = rows.indexOf(item)
    if (from < 0 || from === target || target < 0 || target >= rows.length) return
    rows.splice(from, 1)
    rows.splice(target, 0, item)
  }

  // Touch devices can always use the up and down buttons.
  function move(item: T, delta: -1 | 1) {
    reposition(item, items.value.indexOf(item) + delta)
  }

  function startDrag(item: T) {
    dragged = item
  }

  function endDrag() {
    dragged = undefined
  }

  function drop(target: T) {
    if (dragged) reposition(dragged, items.value.indexOf(target))
    endDrag()
  }

  return { key, confirming, requestRemoval, cancelRemoval, remove, move, startDrag, endDrag, drop }
}
