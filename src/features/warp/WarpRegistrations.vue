<template>
  <div class="py-3">
    <div>{{ $t('ipControl.limit') }} · {{ limit === 0 ? $t('unlimited') : limit ?? '—' }} ({{ source }})</div>
    <v-alert
      v-if="pending"
      class="mt-3"
      density="compact"
      variant="tonal"
      type="info"
    >
      {{ $t('warp.pending') }}
    </v-alert>
    <v-btn
      v-if="failed || loadError"
      @click="reload"
    >
      {{ $t('nodes.retry') }}
    </v-btn>
    <template
      v-for="id in ids"
      :key="id"
    >
      <v-divider class="my-3" />
      <div class="d-flex align-center flex-wrap ga-2">
        <span>{{ title(id) }} · {{ $t('warp.count') }} {{ entries(id).filter(e => !e.error).length }}</span>
        <v-spacer />
        <v-progress-circular
          v-if="status?.busy.includes(id)"
          indeterminate
          size="20"
        />
        <template v-if="status?.assigned.includes(id) && selected.includes(id)">
          <v-btn
            v-if="entries(id).some(e => e.error)"
            :disabled="busy(id)"
            @click="request(id, false)"
          >
            {{ $t('nodes.retry') }}
          </v-btn>
          <v-btn
            :disabled="busy(id)"
            color="primary"
            @click="request(id, true)"
          >
            {{ $t('actions.add') }} WARP
          </v-btn>
        </template>
      </div>
      <v-list>
        <v-list-item
          v-for="entry in entries(id)"
          :key="entry.number"
          :title="'#' + entry.number"
        >
          <template #subtitle>
            <span :class="entry.error ? 'text-error' : ''">{{ state(entry) }}</span>
          </template>
          <template #append>
            <v-btn
              v-if="!entry.error"
              icon="mdi-eye"
              :aria-label="$t('warp.view')"
              @click="reveal(entry)"
            />
          </template>
        </v-list-item>
      </v-list>
    </template>
  </div>
  <v-dialog
    :model-value="!!detail"
    max-width="640"
    scrollable
    @update:model-value="hide"
  >
    <v-card :title="heading">
      <v-card-text>
        <v-text-field
          v-for="(value, key) in detail"
          :key="key"
          class="mb-2"
          :model-value="String(value)"
          :label="String(key)"
          dir="ltr"
          readonly
          hide-details
        />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="hide">
          {{ $t('actions.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HttpUtils from '@/plugins/httputil'
import { useIPControl } from '@/features/antiabuse/state'
import { effectiveLimit } from '@/features/antiabuse/types'
import type { Client } from '@/types/clients'
import { post, useProfiles } from './api'
import type { Entry, Status } from './types'

const props = defineProps<{ client: Client }>()
const { t } = useI18n()
const control = useIPControl()
const { profiles, failed, load } = useProfiles()
const status = ref<Status>()
const loadError = ref(false)
const requesting = ref(false)
const detail = ref<Record<string, unknown>>()
const heading = ref('')
const selected = computed(() => props.client.warp_profiles ?? [])
const ids = computed(() => [...new Set([...selected.value, ...(status.value?.entries.map(e => e.profile_id) ?? [])])])
const limit = computed(() => control.config
  ? effectiveLimit(props.client.ip_control, props.client.group, control.config) : status.value?.limit)
const source = computed(() => {
  if (!control.config) return status.value ? t({ client: 'objects.client', group: 'client.group', default: 'ipControl.defaultLimit' }[status.value.source]) : '—'
  if (props.client.ip_control?.limit != null) return t('objects.client')
  return control.config.groups.some(g => g.group === props.client.group) ? t('client.group') : t('ipControl.defaultLimit')
})
const pending = computed(() => {
  const saved = status.value
  return !props.client.id || (!!saved && (saved.limit !== limit.value || saved.assigned.length !== selected.value.length ||
    selected.value.some(id => !saved.assigned.includes(id))))
})
const entries = (id: number) => status.value?.entries.filter(row => row.profile_id === id) ?? []
const title = (id: number) => profiles.value.find(p => p.id === id)?.tag ?? 'WARP #' + id
const busy = (id: number) => requesting.value || pending.value || status.value?.busy.includes(id)
function state(row: Entry) {
  if (row.error) return t('warp.errors.registration')
  return t(row.published ? 'warp.published' : 'warp.kept')
}

let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0
let revealId = 0
function hide() {
  revealId++
  detail.value = undefined
}
function reset() {
  generation++
  clearTimeout(timer)
  hide()
  status.value = undefined
}
async function refresh() {
  const client = props.client.id
  if (!client) return
  const current = ++generation
  clearTimeout(timer)
  const msg = await HttpUtils.get<Status>('api/warp/status', { client })
  if (current !== generation) return
  loadError.value = !msg.success
  if (!msg.success) return
  status.value = msg.obj
  if (msg.obj.busy.length) timer = setTimeout(refresh, 1500)
}
function reload() {
  void load()
  void refresh()
}
async function request(profile: number, manual: boolean) {
  if (busy(profile)) return
  requesting.value = true
  const client = props.client.id
  try {
    await post('register', { client, profile, manual })
    if (client === props.client.id && status.value) await refresh()
  } finally {
    requesting.value = false
  }
}
async function reveal(row: Entry) {
  const current = ++revealId
  const msg = await HttpUtils.get<Record<string, unknown>>('api/warp/detail', {
    client: props.client.id, profile: row.profile_id, number: row.number,
  })
  if (current !== revealId || !msg.success) return
  heading.value = title(row.profile_id) + ' #' + row.number
  detail.value = msg.obj
}
watch(() => props.client.id, () => { reset(); void refresh() }, { immediate: true })
onUnmounted(reset)
</script>
