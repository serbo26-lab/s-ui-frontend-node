import { computed, ref, shallowRef, watch } from 'vue'
import Data from '@/store/modules/data'
import { createClient, type Client } from '@/types/clients'

// Both dialogs outlive individual clients. A new opening (even for the same
// id) owns its response and invalidates every earlier load.
export function useClientRecord(props: { id: number; visible: boolean }) {
  const record = shallowRef<Client>()
  const loadingRecord = ref(false)
  const loadFailed = ref(false)
  const attempt = ref(0)

  watch([() => props.visible, () => props.id, attempt], async ([visible, id], _, onCleanup) => {
    record.value = undefined
    loadFailed.value = false
    loadingRecord.value = false
    if (!visible) return
    if (id === 0) {
      record.value = createClient()
      return
    }

    let current = true
    onCleanup(() => { current = false })
    loadingRecord.value = true
    const client = await Data().loadClients(id).catch(() => undefined)
    if (!current) return
    loadingRecord.value = false
    if (client?.id === id) record.value = client
    else loadFailed.value = true
  }, { immediate: true })

  // Match the subscription's local link order and hide disabled inbounds
  // without deleting their links from the stored client.
  const clientLinks = computed(() => {
    const disabled = new Set(Data().inbounds.filter(item => item.enable === false).map(item => item.tag))
    return (record.value?.links ?? []).filter(link =>
      link.type !== 'local' || !link.remark || !disabled.has(link.remark))
  })

  return { record, clientLinks, loadingRecord, loadFailed, reload: () => { attempt.value++ } }
}
