import { ref, watch } from 'vue'

// Closing the dialog does not cancel a write that may already have committed.
// Its reply belongs to that opening only, even when the next draft has the same ID.
export function useDialogSave(dialog: { visible: boolean }) {
  const saving = ref(false)
  let generation = 0

  watch(() => dialog.visible, () => {
    generation++
    saving.value = false
  }, { flush: 'sync' })

  async function saveDialog(write: () => Promise<boolean>, close: () => void) {
    if (!dialog.visible || saving.value) return
    const current = generation
    saving.value = true
    try {
      if (await write() && generation === current && dialog.visible) close()
    } finally {
      if (generation === current) saving.value = false
    }
  }

  return { saving, saveDialog }
}
