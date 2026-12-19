import { onBeforeUnmount, ref, watch } from 'vue'

// Requests with different filters can finish out of order. An earlier result
// also becomes obsolete when the dialog closes or a write clears its list.
export function useDialogRead(dialog: { visible: boolean }) {
  const loading = ref(false)
  let generation = 0

  function invalidateReads() {
    generation++
    loading.value = false
  }
  watch(() => dialog.visible, invalidateReads, { flush: 'sync' })
  onBeforeUnmount(invalidateReads)

  async function readDialog<T>(read: () => Promise<T>): Promise<T | undefined> {
    if (!dialog.visible) return
    const current = ++generation
    loading.value = true
    try {
      const result = await read()
      if (current === generation && dialog.visible) return result
    } finally {
      if (current === generation) loading.value = false
    }
  }

  return { loading, readDialog, invalidateReads }
}
