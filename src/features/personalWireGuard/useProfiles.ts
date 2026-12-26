import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import api from '@/plugins/api'
import type { Msg } from '@/plugins/httputil'
import messages from './messages.json'

interface Profile {
  id: number
  name: string
  revision: string
  endpoint: string
  addresses: string[]
  allowedIPs: string[]
  dns: string[]
  mtu?: number
  keepalive?: number
  hasPSK: boolean
  options: string[]
}

interface Saved {
  owner: string
  createdAt: number
  profiles: Profile[]
}

type Mode = 'add' | 'rename' | 'replace' | 'delete'
type Draft = { mode: Mode; profile?: Profile; name: string; file?: File }
const path = 'api/shadowrocket/wg'

// Do not copy a file to the client draft, editor, notifications or Pinia.
// Read it only on an explicit upload and release it after each attempt.
async function readFile(file: File) {
  if (!file.size || file.size > 65536) return
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
  } catch {
    return
  }
}

export function useProfiles(props: { clientId: number; createdAt?: number }, changed: () => void) {
  const saved = shallowRef<Saved>()
  const pending = ref(false)
  const problem = ref('')
  const draft = ref<Draft>()
  const needsFile = computed(() => draft.value?.mode === 'add' || draft.value?.mode === 'replace')
  const ready = computed(() => !!draft.value && !pending.value && (draft.value.mode === 'delete' ||
    (!!draft.value.name.trim() && (!needsFile.value || !!draft.value.file))))

  let generation = 0
  let refreshOnRead = false
  function reset() {
    generation++
    saved.value = undefined
    draft.value = undefined
    problem.value = ''
    pending.value = false
  }
  watch([() => props.clientId, () => props.createdAt], () => {
    refreshOnRead = false
    reset()
  })
  onScopeDispose(reset)

  function edit(mode?: Mode, profile?: Profile) {
    if (pending.value) return
    problem.value = ''
    draft.value = mode ? { mode, profile, name: profile?.name ?? '' } : undefined
  }

  function fail(code: unknown) {
    // Even an unexpected response containing a reflected value stays out of
    // both error toasts and the page. Uncertain saves require a fresh read.
    const message = typeof code === 'string' && code.startsWith('wg') && Object.hasOwn(messages.en, code)
      ? code : 'wgRequest'
    if (['wgRequest', 'wgConflict', 'wgStorage'].includes(message)) {
      // A write may have committed even if the response was lost. Keep the
      // refresh pending across failed reads for this client only.
      if (saved.value) refreshOnRead = true
      reset()
    }
    problem.value = message
  }

  function accept(result: Msg<Saved>, afterSave = false) {
    if (!result?.success) return fail(result?.msg)
    const data = result.obj
    if (!data?.owner || !Array.isArray(data.profiles)) return fail('wgRequest')
    if (data.createdAt !== props.createdAt || (saved.value && data.owner !== saved.value.owner)) return fail('wgConflict')
    saved.value = data
    draft.value = undefined
    if (afterSave || refreshOnRead) {
      refreshOnRead = false
      changed()
    }
  }

  async function load() {
    if (pending.value || !props.clientId) return
    reset()
    pending.value = true
    const ticket = generation
    try {
      const result = await api.get<Msg<Saved>>(path, { params: { id: props.clientId }, timeout: 30000 })
      if (ticket === generation) accept(result.data)
    } catch {
      if (ticket === generation) fail('wgRequest')
    } finally {
      if (ticket === generation) pending.value = false
    }
  }

  async function submit() {
    const current = draft.value
    if (!ready.value || !saved.value || !current) return
    pending.value = true
    problem.value = ''
    const ticket = generation
    const body = new URLSearchParams({
      id: String(props.clientId), owner: saved.value.owner,
      profileId: String(current.profile?.id ?? 0), revision: current.profile?.revision ?? '',
      action: current.mode === 'delete' ? 'delete' : 'save',
    })
    if (current.mode !== 'delete') body.set('name', current.name.trim())
    try {
      if (needsFile.value && current.file) {
        const config = await readFile(current.file)
        current.file = undefined
        if (ticket !== generation) return
        if (!config) return fail('wgFile')
        body.set('config', config)
      }
      const result = await api.post<Msg<Saved>>(path, body, {
        timeout: 30000, validateStatus: status => status >= 200 && status < 500,
      })
      if (ticket !== generation) return
      accept(result.data, true)
    } catch {
      if (ticket === generation) fail('wgRequest')
    } finally {
      body.delete('config')
      if (ticket === generation) pending.value = false
    }
  }
  return { saved, pending, problem, draft, needsFile, ready, edit, load, submit }
}
