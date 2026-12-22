import { shallowRef, type Ref } from 'vue'

interface PolicyActions<T> {
  remove: (row: T) => Promise<unknown>
  sort?: (rows: T[], from: number, to: number) => Promise<unknown>
  identity?: (row: T) => string
}

// A stored row is identified by its id and stamp. Reordering it may replace
// the object, but a change to its contents must invalidate a pending delete.
// Unsaved rule sets only have object identity, even when tags are reused.
export function usePolicyCards<T extends object>(items: Readonly<Ref<T[]>>, actions: PolicyActions<T>) {
  const keys = new WeakMap<T, symbol>()
  const pending = shallowRef<T>()
  let dragged: T | undefined

  function key(item: T) {
    if (actions.identity) return actions.identity(item)
    const id = keys.get(item) ?? Symbol()
    keys.set(item, id)
    return id
  }

  function indexOf(item: T) {
    return items.value.findIndex(row => key(row) === key(item))
  }

  function confirming(item: T) {
    return !!pending.value && key(pending.value) === key(item)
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
    if (indexOf(item) >= 0) return actions.remove(item)
  }

  function reposition(item: T, target: number) {
    const rows = items.value
    const from = indexOf(item)
    if (from < 0 || from === target || target < 0 || target >= rows.length) return
    return actions.sort?.(rows, from, target)
  }

  // Touch devices can always use the up and down buttons.
  function move(item: T, delta: -1 | 1) {
    return reposition(item, indexOf(item) + delta)
  }

  function startDrag(item: T) {
    dragged = item
  }

  function endDrag() {
    dragged = undefined
  }

  function drop(target: T) {
    const source = dragged
    endDrag()
    if (source) return reposition(source, indexOf(target))
  }

  return { key, confirming, requestRemoval, cancelRemoval, remove, move, startDrag, endDrag, drop }
}
