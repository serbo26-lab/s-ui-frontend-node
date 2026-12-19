import { ref, onMounted, shallowReactive } from 'vue'
import HttpUtils from '@/plugins/httputil'
import type { Options, Profile } from './types'

export const post = (action: string, value: object) =>
  HttpUtils.post('api/warp/' + action, value, { headers: { 'Content-Type': 'application/json' } })

// Changing tabs destroys the card, but it does not cancel a registration.
const submitting = shallowReactive(new Set<number>())
export const registrationPending = (client: number) => submitting.has(client)

type Registration = { manual: true } | { manual: false; retryPlan: { number: number; uncertain: boolean; revision?: string }[] }

export async function register(client: number, profile: number, command: Registration) {
  if (submitting.has(client)) return
  submitting.add(client)
  try {
    await post('register', { client, profile, ...command })
  } finally {
    submitting.delete(client)
  }
}

export function useProfiles() {
  const profiles = ref<Profile[]>([])
  const servers = ref<string[]>([])
  const defaults = ref<Options>()
  const loading = ref(false)
  const failed = ref(false)
  let pending: Promise<void> | undefined
  function load() {
    pending ??= fetchProfiles().finally(() => { pending = undefined })
    return pending
  }
  async function fetchProfiles() {
    loading.value = true
    try {
      const msg = await HttpUtils.get<{ profiles: Profile[]; defaults: Options; servers: string[] }>('api/warp/profiles')
      failed.value = !msg.success || !msg.obj
      if (!failed.value) {
        profiles.value = msg.obj.profiles
        defaults.value = msg.obj.defaults
        servers.value = msg.obj.servers
      }
    } finally {
      loading.value = false
    }
  }
  onMounted(load)
  return { profiles, defaults, servers, loading, failed, load }
}
