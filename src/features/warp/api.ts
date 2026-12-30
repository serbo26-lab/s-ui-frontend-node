import { ref, onMounted, shallowReactive } from 'vue'
import HttpUtils from '@/plugins/httputil'
import type { Options, Profile, RevokeAction } from './types'

export const post = (action: string, value: object) =>
  HttpUtils.post('api/warp/' + action, value, { headers: { 'Content-Type': 'application/json' } })

// Changing tabs destroys the card, but it does not cancel a registration.
const submitting = shallowReactive(new Set<number>())
export const registrationPending = (client: number) => submitting.has(client)

type Registration = { manual: true } | { manual: false; retryPlan: { number: number; uncertain: boolean; revision?: string }[] }

export function register(client: number, profile: number, command: Registration) {
  return submit(client, 'register', { profile, ...command })
}

export function revoke(client: number, profile: number, slot: number, revision: string, action: RevokeAction) {
  return submit(client, 'revoke', { profile, number: slot, revision, action })
}

async function submit(client: number, route: string, command: object) {
  if (submitting.has(client)) return
  submitting.add(client)
  try {
    await post(route, { client, ...command })
  } finally {
    submitting.delete(client)
  }
}

export function useProfiles() {
  const profiles = ref<Profile[]>([])
  const servers = ref<string[]>([])
  const defaults = ref<Options>()
  const supportsInitialPackets = ref(false)
  const supportsI1Modes = ref(false)
  const generators = ref<string[]>([])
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
      const msg = await HttpUtils.get<{ profiles: Profile[]; defaults: Options; servers: string[]; supports_initial_packets?: boolean; supports_i1_modes?: boolean; i1_generators?: string[] }>('api/warp/profiles')
      failed.value = !msg.success || !msg.obj
      if (!failed.value) {
        profiles.value = msg.obj.profiles
        defaults.value = msg.obj.defaults
        supportsInitialPackets.value = msg.obj.supports_initial_packets === true
        supportsI1Modes.value = msg.obj.supports_i1_modes === true
        generators.value = supportsI1Modes.value ? msg.obj.i1_generators ?? [] : []
        servers.value = msg.obj.servers
      }
    } finally {
      loading.value = false
    }
  }
  onMounted(load)
  return { profiles, defaults, servers, supportsInitialPackets, supportsI1Modes, generators, loading, failed, load }
}
