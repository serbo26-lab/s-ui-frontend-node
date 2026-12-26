import { computed, ref, watch, type Ref } from 'vue'
import HttpUtils from '@/plugins/httputil'

// Validate only the applied .conf draft. No client selection or provider reads.
// An older response must never clear a newer conflict.
export function useTemplateCheck(template: Ref<string>) {
  const pending = ref(false)
  const failed = ref(false)
  const line = ref(0)
  const group = computed(() => {
    if (!line.value) return ''
    const row = template.value.split('\n')[line.value - 1] ?? ''
    const eq = row.indexOf('=')
    return eq > 0 ? row.slice(0, eq).trim().slice(0, 80) : ''
  })
  const invalid = computed(() => pending.value || failed.value || line.value > 0)
  async function check(text: string, signal: AbortSignal) {
    try {
      const result = await HttpUtils.post<{ line: number }>('api/shadowrocketPreview',
        { checkTemplate: text }, { signal, timeout: 15_000 })
      if (signal.aborted) return
      const n = result.obj?.line
      if (result.success && typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) line.value = n
      else failed.value = true
    } catch {
      if (!signal.aborted) failed.value = true
    } finally {
      if (!signal.aborted) pending.value = false
    }
  }
  const attempt = ref(0)
  watch([template, attempt], ([text], _, cleanup) => {
    line.value = 0
    failed.value = false
    pending.value = !!text
    if (!text) return
    const controller = new AbortController()
    cleanup(() => controller.abort())
    void check(text, controller.signal)
  }, { immediate: true })
  return { line, group, pending, failed, invalid, retry: () => attempt.value++ }
}
