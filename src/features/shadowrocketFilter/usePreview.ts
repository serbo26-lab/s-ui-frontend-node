import { onScopeDispose, ref, shallowRef, watch, type Ref } from 'vue'
import HttpUtils from '@/plugins/httputil'
import { readPreview, type Preview } from './policy'

type Reply = Partial<Preview> & { problem?: string }

function previewProblem(code: string) {
  if (code === 'access') return 'sr.access'
  if (code === 'filter') return 'srFilter.invalid'
  return 'sr.unavailable'
}

export type RouteDraft = { template: string; chains: string; warpOnly: string }

export function usePreview(client: Ref<number | null>, model: Ref<string>, active: Ref<boolean>, routes: Ref<RouteDraft | undefined>) {
  const preview = shallowRef<Preview>()
  const pending = ref(false)
  const problem = ref('')
  let request: AbortController | undefined
  function cancel() {
    request?.abort()
    request = undefined
    pending.value = false
    problem.value = ''
    preview.value = undefined
  }

  // Inspect is deliberately one-shot. Draft edits, saves and reopens must only
  // request a local preview, never replay a provider read.
  async function refresh(inspect?: string) {
    if (inspect && !preview.value?.sources.some(s => s.source === inspect)) return
    cancel()
    if (!active.value || !client.value) return
    const controller = new AbortController()
    request = controller
    pending.value = true
    try {
      const result = await HttpUtils.post<Reply>('api/shadowrocketPreview', {
        id: client.value, policy: model.value, ...routes.value, ...(inspect ? { inspect } : {}),
      }, { timeout: 30_000, signal: controller.signal })
      if (request !== controller || !result.success || !result.obj) return
      if (result.obj.problem) {
        problem.value = previewProblem(result.obj.problem)
      } else {
        preview.value = readPreview(result.obj)
      }
    } catch {
      // The response can arrive after a client switch. Only the active one
      // may set the status below.
    } finally {
      if (request === controller) {
        pending.value = false
        if (!preview.value && !problem.value) problem.value = 'sr.unavailable'
      }
    }
  }
  watch([client, model, active, routes], () => refresh())
  onScopeDispose(cancel)
  return { preview, pending, problem, refresh }
}
