<template>
  <span>
    {{ $t('ipControl.active') }}: {{ count }}
    <v-icon
      v-if="partial"
      icon="mdi-information-outline"
      size="x-small"
      :aria-label="$t('ipControl.partial')"
    />
    <v-tooltip
      max-width="320"
      activator="parent"
      location="top"
    >
      <div>{{ $t('ipControl.states.' + state) }}</div>
      <div v-if="partial">{{ $t('ipControl.partial') }}</div>
      <div v-if="status?.updated_at">
        {{ new Date(status.updated_at * 1000).toLocaleString(locale) }}
      </div>
    </v-tooltip>
  </span>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { locale } from '@/locales'
import HttpUtils from '@/plugins/httputil'
import type { ClientIPStatus, ClientIPStatuses } from '../types'

const props = defineProps<{ clientId: number; visible: boolean }>()
const status = ref<ClientIPStatus | null>(null)
const enabled = ref<boolean | null>(null)
const received = ref(0)
const clock = ref(Date.now())
const count = computed(() => status.value?.available && clock.value - received.value < 15000
  ? status.value.active_count ?? '-' : '-')

const partial = computed(() => count.value !== '-' && status.value?.partial === true)
const state = computed(() => {
  if (enabled.value === false) return 'disabled'
  if (!status.value?.available || clock.value - received.value >= 15000) return 'unavailable'
  if (status.value.checking) return 'checking'
  return status.value.applied ? 'applied' : 'pending'
})

watch(() => [props.visible, props.clientId] as const, ([visible, id], _old, cleanup) => {
  status.value = null
  enabled.value = null
  if (!visible) return
  if (!id) return
  const abort = new AbortController()
  let busy = false
  async function refresh() {
    clock.value = Date.now()
    if (busy) return
    busy = true
    const requested = Date.now()
    try {
      const result = await HttpUtils.get<ClientIPStatuses>(
        'api/antiabuse/clients', { ids: id }, { signal: abort.signal })
      if (abort.signal.aborted) return
      enabled.value = result.success && result.obj.scope ? result.obj.enabled : null
      status.value = result.success && result.obj.scope && result.obj.enabled ? result.obj.clients[0] ?? null : null
      received.value = requested
      clock.value = Date.now()
    } finally { busy = false }
  }
  void refresh()
  const timer = window.setInterval(() => { void refresh() }, 5000)
  cleanup(() => { abort.abort(); window.clearInterval(timer) })
}, { immediate: true })
</script>
