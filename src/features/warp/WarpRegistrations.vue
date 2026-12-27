<template>
  <div class="py-3">
    <v-row v-if="fixed">
      <v-col cols="6">
        {{ $t('warp.perProfile') }}
      </v-col>
      <v-col cols="6">
        {{ status?.limit }}
      </v-col>
    </v-row>
    <v-row v-else>
      <v-col cols="6">
        {{ $t('ipControl.limit') }}
      </v-col>
      <v-col cols="6">
        {{ limit === 0 ? $t('unlimited') : limit ?? '—' }} ({{ source }})
      </v-col>
    </v-row>
    <v-alert
      v-if="pending"
      class="mt-3"
      density="compact"
      variant="tonal"
      type="info"
    >
      {{ $t('warp.pending') }}
    </v-alert>
    <v-alert
      v-if="resumeTime"
      class="mt-3"
      density="compact"
      variant="tonal"
      type="warning"
    >
      {{ t('warp.resumeAfter', { time: resumeTime }) }}
    </v-alert>
    <v-alert
      v-if="failed || loadError"
      type="warning"
      class="mt-3"
      density="compact"
      variant="tonal"
    >
      {{ $t('warp.statusUnavailable') }}
    </v-alert>
    <v-btn
      v-if="failed || loadError"
      class="mt-2"
      :disabled="refreshing || requesting"
      @click="reload"
    >
      {{ $t('warp.refreshStatus') }}
    </v-btn>
    <template
      v-for="id in ids"
      :key="id"
    >
      <v-divider class="my-3" />
      <div class="d-flex align-center flex-wrap ga-2">
        <span>{{ title(id) }}</span>
        <v-spacer />
        <v-progress-circular
          v-if="status?.busy.includes(id)"
          indeterminate
          size="20"
        />
        <template v-if="status?.assigned.includes(id) && selected.includes(id)">
          <v-btn
            v-if="canRetry(id)"
            :disabled="busy(id)"
            @click="request(id, false)"
          >
            {{ $t('nodes.retry') }}
          </v-btn>
          <v-btn
            v-if="!fixed || (status.removed?.includes(id) && entries(id).length < status.limit)"
            :disabled="busy(id)"
            color="primary"
            @click="request(id, true)"
          >
            {{ $t('actions.add') }} WARP
          </v-btn>
        </template>
      </div>
      <v-row class="mt-1">
        <v-col cols="6">
          {{ $t('warp.count') }}
        </v-col>
        <v-col cols="6">
          {{ entries(id).filter(e => !e.error && !e.action).length }}
        </v-col>
      </v-row>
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
              v-if="!entry.error && !entry.action"
              v-tooltip:top="$t('warp.view')"
              icon="mdi-eye"
              :aria-label="$t('warp.view')"
              @click="reveal(entry)"
            />
            <template v-if="entry.revision && !entry.error && !entry.action">
              <v-btn
                v-if="status?.assigned.includes(id)"
                v-tooltip:top="$t('warp.replace')"
                :aria-label="$t('warp.replace')"
                icon="mdi-refresh"
                :disabled="busy(id) || !client.enable"
                @click="change = { entry, action: 'replace' }"
              />
              <v-btn
                v-tooltip:top="$t('warp.revoke')"
                :aria-label="$t('warp.revoke')"
                icon="mdi-delete"
                color="warning"
                :disabled="blocked(id)"
                @click="change = { entry, action: 'remove' }"
              />
            </template>
          </template>
        </v-list-item>
      </v-list>
    </template>
  </div>
  <v-dialog
    :model-value="!!change"
    max-width="460"
    scrollable
    @update:model-value="change = undefined"
  >
    <v-card
      v-if="change"
      rounded="lg"
    >
      <v-card-title>{{ $t(change.action === 'replace' ? 'warp.replace' : 'warp.revoke') }}</v-card-title>
      <v-divider />
      <v-card-text class="text-break">
        {{ title(change.entry.profile_id) }} #{{ change.entry.number }}
        <div class="mt-2">
          {{ $t(change.action === 'replace' ? 'warp.confirmReplace' : 'warp.confirmRemove') }}
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="change = undefined">
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="warning"
          :disabled="blocked(change.entry.profile_id)"
          @click="confirmChange"
        >
          {{ $t(change.action === 'replace' ? 'warp.replace' : 'warp.revoke') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    :model-value="!!detail"
    width="800"
    transition="dialog-bottom-transition"
    scrollable
    @update:model-value="hide"
  >
    <v-card rounded="lg">
      <v-card-title>{{ heading }}</v-card-title>
      <v-divider class="flex-0-0-auto" />
      <v-card-text class="pa-4">
        <v-text-field
          v-for="(value, key) in detail"
          :key="key"
          class="mb-2"
          :model-value="Array.isArray(value) ? value.join(', ') : String(value)"
          :label="fieldLabels[key] ?? key"
          dir="ltr"
          readonly
          hide-details
        />
      </v-card-text>
      <v-divider class="flex-0-0-auto" />
      <v-card-actions>
        <v-spacer />
        <v-btn @click="hide">
          {{ $t('actions.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    :model-value="!!confirmation"
    max-width="480"
    scrollable
    @update:model-value="confirmation = undefined"
  >
    <v-card
      v-if="confirmation"
      rounded="lg"
    >
      <v-card-title>{{ $t('nodes.retry') }} WARP</v-card-title>
      <v-card-text class="text-break">
        {{ t('warp.retrySummary', { profile: title(confirmation.id), total: confirmation.slots.length, unknown: confirmation.unknown }) }}
        <v-alert
          class="mt-3"
          type="warning"
          variant="tonal"
        >
          {{ $t('warp.errors.uncertain') }}
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="confirmation = undefined">
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="warning"
          :disabled="busy(confirmation.id)"
          @click="confirmRetry"
        >
          {{ $t('nodes.retry') }}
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
import { register, revoke, registrationPending, useProfiles } from './api'
import type { Entry, Status, RevokeAction } from './types'

const props = defineProps<{ client: Client }>()
const { t, locale } = useI18n()
const control = useIPControl()
const { profiles, failed, load } = useProfiles()
const status = ref<Status>()
const retryDeadline = ref<number>()
const loadError = ref(false)
const refreshing = ref(false)
const requesting = computed(() => !!props.client.id && registrationPending(props.client.id))
const confirmation = ref<ReturnType<typeof retryPlan>>()
const change = ref<{ entry: Entry; action: RevokeAction }>()
const detail = ref<Record<string, unknown>>()
const heading = ref('')
const fieldLabels = computed<Record<string, string>>(() => ({
  device_id: t('warp.device'), access_token: t('warp.token'), license_key: t('warp.license'),
  private_key: t('types.wg.privKey'), public_key: t('tls.pubKey'), peer_key: t('types.wg.pubKey'),
  ip: 'IPv4', ipv6: 'IPv6', reserved: t('warp.reserved'), host: t('out.addr'), port: t('out.port'),
}))
const selected = computed(() => props.client.warp_profiles ?? [])
const ids = computed(() => [...new Set([...selected.value, ...(status.value?.entries.map(e => e.profile_id) ?? [])])])
const fixed = computed(() => status.value?.source === 'single' || status.value?.source === 'fixed')
const limit = computed(() => control.config
  ? effectiveLimit(props.client.ip_control, props.client.group, control.config) : status.value?.limit)
const source = computed(() => {
  if (status.value?.source === 'single' || status.value?.source === 'fixed') return t('warp.fixed')
  if (!control.config) return status.value ? t({ client: 'objects.client', group: 'client.group', default: 'ipControl.defaultLimit' }[status.value.source]) : '—'
  if (props.client.ip_control?.limit != null) return t('objects.client')
  return control.config.groups.some(g => g.group === props.client.group) ? t('client.group') : t('ipControl.defaultLimit')
})
const pending = computed(() => {
  const saved = status.value
  return !props.client.id || (!!saved && ((!fixed.value && saved.limit !== limit.value) || saved.assigned.length !== selected.value.length ||
    selected.value.some(id => !saved.assigned.includes(id))))
})
const entries = (id: number) => status.value?.entries.filter(row => row.profile_id === id) ?? []
function canRetry(id: number) {
  const rows = entries(id)
  if (fixed.value && status.value) {
    const removed = status.value.removed?.filter(profile => profile === id).length ?? 0
    if (rows.filter(e => e.published).length + removed >= status.value.limit) return false
  }
  return rows.some(e => e.error && e.error !== 'replacement')
}
const title = (id: number) => profiles.value.find(p => p.id === id)?.tag ?? 'WARP #' + id
const blocked = (id: number) => requesting.value || refreshing.value || failed.value || loadError.value ||
  pending.value || !status.value || status.value.busy.includes(id)
const busy = (id: number) => blocked(id) || !status.value?.assigned.includes(id) || entries(id).some(e => e.action)

function confirmChange() {
  const target = change.value
  const client = props.client.id
  if (!target || !client || !target.entry.revision || blocked(target.entry.profile_id)) return
  const { entry, action } = target
  change.value = undefined
  void revoke(client, entry.profile_id, entry.number, target.entry.revision, action)
}
const resumeTime = computed(() => {
  const deadline = retryDeadline.value
  if (!deadline) return ''
  // Round up to seconds so the displayed time never precedes Retry-After.
  const resume = new Date(Math.ceil(deadline / 1000) * 1000)
  const tags: Record<string, string> = { zhHans: 'zh-Hans', zhHant: 'zh-Hant' }
  return resume.toLocaleString(tags[locale.value] ?? locale.value, { dateStyle: 'medium', timeStyle: 'long' })
})
function state(row: Entry) {
  if (row.revoke_after) return t('warp.revokeFailed')
  if (row.action) return t('warp.revoking')
  if (row.error === 'replacement') return t('warp.replacing')
  if (row.error === 'registration' && row.uncertain) return t('warp.errors.uncertain')
  if (row.error) return t(row.error === 'rate_limited' ? 'warp.errors.rate_limited' : 'warp.errors.registration')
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
  change.value = undefined
  confirmation.value = undefined
  loadError.value = false
  refreshing.value = false
  status.value = undefined
  retryDeadline.value = undefined
}
function waitForResume() {
  const remaining = (retryDeadline.value ?? 0) - Date.now()
  if (remaining > 0) {
    // Browser timers accept a signed 32-bit delay. Recheck the clock after a long wait.
    timer = setTimeout(waitForResume, Math.min(remaining, 2_147_483_647))
    return
  }
  retryDeadline.value = undefined
  void refresh()
}
function scheduleRefresh(result: Status) {
  const until = result.retry_after
  retryDeadline.value = until && Number.isSafeInteger(until) && until > Date.now() &&
    !Number.isNaN(new Date(until).getTime()) ? until : undefined
  if (result.busy.length || result.entries.some(e => e.action && !e.revoke_after)) timer = setTimeout(refresh, 1500)
  else if (result.entries.some(e => e.action)) timer = setTimeout(refresh, 10000)
  else if (retryDeadline.value) waitForResume()
}
async function refresh() {
  const client = props.client.id
  if (!client || requesting.value) return
  const current = ++generation
  clearTimeout(timer)
  refreshing.value = true
  const msg = await HttpUtils.get<Status>('api/warp/status', { client }).catch(() => undefined)
  if (current !== generation) return
  refreshing.value = false
  const result = msg?.success && msg.obj
  if (!result || !Array.isArray(result.entries) || !Array.isArray(result.assigned) || !Array.isArray(result.busy)) {
    loadError.value = true
    confirmation.value = undefined
    if (retryDeadline.value && retryDeadline.value > Date.now()) waitForResume()
    else retryDeadline.value = undefined
    return
  }
  loadError.value = false
  status.value = result
  const selectedChange = change.value?.entry
  if (selectedChange && !result.entries.some(e => e.profile_id === selectedChange.profile_id &&
    e.number === selectedChange.number && e.revision === selectedChange.revision && !e.action)) change.value = undefined
  scheduleRefresh(result)
  const target = confirmation.value
  if (target && (busy(target.id) || !samePlan(target))) confirmation.value = undefined
}
function reload() {
  if (refreshing.value || requesting.value) return
  if (failed.value) void load()
  void refresh()
}
function retryPlan(id: number) {
  const slots = entries(id).filter(e => e.error && e.error !== 'replacement').map(e => ({ number: e.number, uncertain: !!e.uncertain, revision: e.revision }))
  return { id, slots, unknown: slots.filter(e => e.uncertain).length }
}
function samePlan(target: ReturnType<typeof retryPlan>) {
  const { slots } = retryPlan(target.id)
  return slots.length === target.slots.length && slots.every((e, i) =>
    e.number === target.slots[i].number && e.uncertain === target.slots[i].uncertain && e.revision === target.slots[i].revision)
}
function request(profile: number, manual: boolean) {
  const client = props.client.id
  if (!client || confirmation.value || busy(profile)) return
  if (manual) return register(client, profile, { manual: true })
  const plan = retryPlan(profile)
  if (!plan.slots.length) return
  if (plan.unknown) confirmation.value = plan
  else void register(client, profile, { manual: false, retryPlan: plan.slots })
}
function confirmRetry() {
  const client = props.client.id
  const target = confirmation.value
  if (!client || !target || busy(target.id)) return
  confirmation.value = undefined
  void register(client, target.id, { manual: false, retryPlan: target.slots })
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
// Reconcile only the open client, including after a POST started by a previous card.
watch([() => props.client.id, requesting], ([client, posting], [previous]) => {
  if (client !== previous) reset()
  if (posting) clearTimeout(timer)
  else void refresh()
}, { immediate: true })
onUnmounted(reset)
</script>
