import { computed, ref, toRaw, watch } from 'vue'
import Data from '@/store/modules/data'
import { FindDiff } from '@/plugins/utils'
import { mergeEdits } from '@/plugins/mergeEdits'
import type { Config } from '@/types/config'

// Config is a JSON tree. Imported fragments may contain Vue proxies even
// below a plain object. Unwrap each branch and keep optional fields intact.
function clone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value
  const raw = toRaw(value)
  if (Array.isArray(raw)) return raw.map(clone) as T
  return Object.fromEntries(Object.entries(raw).map(([key, child]) => [key, clone(child)])) as T
}

// A whole-config form owns its original stamp until the operator explicitly
// reloads it. A nested dialog may be dirty even when the parent looks clean.
export function useConfigDraft(prepare?: (config: Config) => void) {
  const store = Data()
  const appConfig = ref<Config>({} as Config)
  const original = ref<Config>({} as Config)
  const stamp = ref('')
  const saving = ref(false)
  const ready = computed(() => !!stamp.value)
  const loading = computed(() => !ready.value || saving.value)
  const stale = computed(() => ready.value && !saving.value && stamp.value !== store.configStamp)
  const stateChange = computed(() => stale.value || FindDiff.deepCompare(appConfig.value, original.value))

  function reload() {
    if (!store.configStamp || store.refreshPending) return
    const copy = clone(store.config)
    prepare?.(copy)
    original.value = clone(copy)
    appConfig.value = copy
    stamp.value = store.configStamp
  }
  watch(() => [store.config, store.configStamp, store.refreshPending], () => {
    if (!ready.value && !saving.value) reload()
  }, { immediate: true })

  async function commit(value: Config) {
    if (loading.value || stale.value || store.refreshPending) return false
    saving.value = true
    try {
      const draft = clone(appConfig.value)
      const success = await store.save('config', 'set', clone(value), undefined, stamp.value)
      // A late modal event can still reach us from a teleported control.
      // Keep that edit attached to the original stamp for explicit review.
      if (success && FindDiff.deepCompare(draft, appConfig.value)) {
        // If a committed write could not be reloaded, wait for a full read
        // before enabling another write with the previous stamp.
        stamp.value = ''
        reload()
      }
      return success
    } finally {
      saving.value = false
    }
  }

  // Rule-set and route imports commit against the original snapshot, never
  // against unsaved form fields. Keep even edits made while the POST runs.
  async function commitPart(send: (stored: Config, base: string) => Promise<boolean>) {
    if (loading.value || stale.value || store.refreshPending) return false
    saving.value = true
    try {
      const epoch = store.loadEpoch
      const before = original.value
      const success = await send(clone(before), stamp.value)
      // Rebase only onto the one direct response to our own write. A
      // concurrent refresh leaves the existing draft for explicit review.
      if (success && !store.refreshPending && store.loadEpoch === epoch + 1) {
        const edited = appConfig.value
        reload()
        appConfig.value = mergeEdits(before, edited, appConfig.value) as Config
      }
      return success
    } finally {
      saving.value = false
    }
  }

  return { appConfig, stateChange, loading, ready, stale, reload, commit, commitPart, saveConfig: () => commit(appConfig.value) }
}
