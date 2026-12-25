<template>
  <v-dialog
    :model-value="visible"
    width="800"
    scrollable
    transition="dialog-bottom-transition"
    :persistent="saving"
    @update:model-value="!$event && emit('close')"
  >
    <v-card
      class="rounded-lg"
      :loading="loading || saving"
    >
      <v-card-title>{{ $t('ipControl.title') }}</v-card-title>
      <v-divider />
      <v-skeleton-loader
        v-if="loading && !form"
        class="mx-auto border"
        width="95%"
        type="card, text, divider, list-item-two-line"
      />
      <v-card-text class="pa-4">
        <v-alert
          v-if="failed"
          type="error"
          variant="tonal"
          class="my-4"
          :text="$t('ipControl.errors.unavailable')"
        />
        <v-form
          v-if="form"
          ref="editor"
          v-model="valid"
          :disabled="loading || saving"
        >
          <v-container class="pa-0">
            <v-card
              elevation="0"
              class="border mb-4"
            >
              <v-card-text>
                <v-row>
                  <v-col cols="12">
                    <v-switch
                      v-model="form.enabled"
                      color="primary"
                      :label="$t('enable')"
                      hide-details
                    />
                  </v-col>
                </v-row>
                <v-row>
                  <v-col
                    cols="12"
                    sm="6"
                  >
                    <v-text-field
                      v-model.number="form.default_limit"
                      type="number"
                      min="0"
                      max="4294967295"
                      step="1"
                      :label="$t('ipControl.defaultLimit')"
                      :suffix="form.default_limit === 0 ? $t('unlimited') : undefined"
                      :rules="[limitRule]"
                      hide-details="auto"
                    />
                  </v-col>
                </v-row>
              </v-card-text>
            </v-card>
            <v-card
              :subtitle="$t('ipControl.groups')"
              elevation="0"
              class="border mb-4"
            >
              <v-card-text>
                <v-row
                  v-for="(rule, index) in form.groups"
                  :key="index"
                  align="center"
                >
                  <v-col
                    cols="12"
                    sm="6"
                  >
                    <v-combobox
                      v-model="rule.group"
                      :items="groupOptions(index)"
                      :list-props="{ class: 'client-name-list' }"
                      :label="$t('client.group')"
                      :rules="[requiredGroup]"
                      hide-details="auto"
                    >
                      <template #item="{ props: option, item }">
                        <v-list-item
                          v-bind="option"
                          role="option"
                          :aria-selected="item === rule.group"
                          :title="groupLabel(item)"
                        />
                      </template>
                    </v-combobox>
                  </v-col>
                  <v-col
                    cols="9"
                    sm="5"
                  >
                    <v-text-field
                      v-model.number="rule.limit"
                      type="number"
                      min="0"
                      max="4294967295"
                      step="1"
                      :label="$t('ipControl.limit')"
                      :suffix="rule.limit === 0 ? $t('unlimited') : undefined"
                      :rules="[limitRule]"
                      hide-details="auto"
                    />
                  </v-col>
                  <v-col
                    cols="3"
                    sm="1"
                  >
                    <v-btn
                      v-tooltip:top="$t('actions.del')"
                      variant="text"
                      icon="mdi-delete"
                      size="small"
                      :aria-label="$t('actions.del')"
                      @click="form.groups.splice(index, 1)"
                    />
                  </v-col>
                </v-row>
                <v-btn
                  class="my-4"
                  variant="tonal"
                  @click="addGroup"
                >
                  {{ $t('actions.add') }}
                </v-btn>
              </v-card-text>
            </v-card>
            <v-expansion-panels class="mb-4">
              <v-expansion-panel
                class="border rounded-lg"
                elevation="0"
                :title="$t('ipControl.advanced')"
              >
                <v-expansion-panel-text class="pt-3">
                  <v-divider class="mb-3" />
                  <v-row>
                    <v-col
                      cols="12"
                      sm="6"
                    >
                      <v-text-field
                        v-model.number="form.activity_seconds"
                        type="number"
                        min="16"
                        step="1"
                        :label="$t('ipControl.activityWindow')"
                        :rules="[activityRule]"
                        hide-details="auto"
                      />
                    </v-col>
                    <v-col
                      cols="12"
                      sm="6"
                    >
                      <v-text-field
                        v-model.number="form.transition_seconds"
                        type="number"
                        :min="Math.max(30, form.activity_seconds)"
                        step="1"
                        :label="$t('ipControl.transitionWindow')"
                        :rules="[transitionRule]"
                        hide-details="auto"
                      />
                    </v-col>
                  </v-row>
                  <v-row>
                    <v-col cols="12">
                      <v-combobox
                        v-model="form.trusted_proxies"
                        multiple
                        chips
                        closable-chips
                        :label="$t('ipControl.trustedProxies')"
                        :rules="[proxiesRule]"
                        hide-details="auto"
                      >
                        <template #append-inner>
                          <v-icon
                            v-tooltip:top="$t('ipControl.trustedProxiesHelp')"
                            icon="mdi-information-outline"
                            :aria-label="$t('ipControl.trustedProxiesHelp')"
                          />
                        </template>
                      </v-combobox>
                    </v-col>
                  </v-row>
                  <v-btn
                    variant="tonal"
                    @click="resetWindows"
                  >
                    {{ $t('ipControl.defaultWindows') }}
                  </v-btn>
                </v-expansion-panel-text>
              </v-expansion-panel>
            </v-expansion-panels>
            <v-expansion-panels v-model="journal">
              <v-expansion-panel
                class="border rounded-lg"
                elevation="0"
                :title="$t('ipControl.journal')"
              >
                <v-expansion-panel-text class="pt-3">
                  <v-divider class="mb-3" />
                  <v-row align="center">
                    <v-col
                      cols="12"
                      sm="7"
                    >
                      <v-autocomplete
                        v-model="eventClientKey"
                        :items="eventClients"
                        :label="$t('ipControl.searchClient')"
                        clearable
                        density="compact"
                        hide-details
                      />
                    </v-col>
                    <v-col
                      cols="12"
                      sm="5"
                    >
                      <v-switch
                        v-model="confirmedOnly"
                        :label="$t('ipControl.confirmedOnly')"
                        density="compact"
                        hide-details
                        color="primary"
                      />
                    </v-col>
                  </v-row>
                  <v-alert
                    v-if="eventsFailed"
                    type="error"
                    variant="tonal"
                    class="my-2"
                    :text="$t('ipControl.errors.unavailable')"
                  />
                  <v-data-table
                    :headers="eventHeaders"
                    :items="store.events"
                    :loading="eventsLoading"
                    :items-per-page="10"
                  >
                    <template #item.at="{ item }">
                      {{ new Date(item.at * 1000).toLocaleString(locale) }}
                    </template>
                    <template #item.client_id="{ item }">
                      {{ eventClient(item) }}
                    </template>
                    <template #item.code="{ item }">
                      {{ $t('ipControl.events.' + item.code) }}
                      <span
                        v-if="item.checking"
                        class="text-caption"
                      >({{ $t('ipControl.states.checking') }})</span>
                    </template>
                    <template #item.active_limit="{ item }">
                      {{ eventUsage(item) }}
                    </template>
                    <template #item.denied="{ item }">
                      {{ ['admission_changed', 'limit_exceeded'].includes(item.code) ? item.denied : '-' }}
                    </template>
                  </v-data-table>
                  <v-btn
                    v-if="store.eventsHasMore"
                    :loading="eventsLoading"
                    :disabled="eventsLoading"
                    variant="text"
                    @click="loadEvents(true)"
                  >
                    {{ $t('ipControl.older') }}
                  </v-btn>
                  <v-btn
                    v-if="eventsFailed"
                    variant="text"
                    :disabled="eventsLoading"
                    @click="loadEvents(false)"
                  >
                    {{ $t('actions.update') }}
                  </v-btn>
                </v-expansion-panel-text>
              </v-expansion-panel>
            </v-expansion-panels>
          </v-container>
        </v-form>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-btn
          v-tooltip:top="$t('actions.update')"
          variant="text"
          icon="mdi-refresh"
          :aria-label="$t('actions.update')"
          :disabled="loading || saving"
          @click="load"
        />
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          :disabled="saving"
          @click="emit('close')"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="loading || !form || !valid"
          :loading="saving"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { groupLabel } from '@/composables/clientGroups'
import { computed, ref, watch } from 'vue'
import { i18n, locale } from '@/locales'
import Data from '@/store/modules/data'
import { useIPControl } from '../state'
import { validLimit } from '../types'
import type { IPConfiguration, IPEvent, IPEventFilter } from '../types'

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{ close: [] }>()
const store = useIPControl()
const form = ref<(IPConfiguration & { default_limit: number }) | null>(null)
const editor = ref<{ validate: () => Promise<{ valid: boolean }> }>()
const loading = ref(false)
const saving = ref(false)
const failed = ref(false)
const valid = ref(false)
const journal = ref<number>()
const eventsLoading = ref(false)
const eventsFailed = ref(false)
const eventClientKey = ref<string | null>(null)
const confirmedOnly = ref(false)
let generation = 0
let eventGeneration = 0

const unusedGroups = computed(() => store.groups.filter(group => !form.value?.groups.some(rule => rule.group === group)))
function addGroup() {
  form.value?.groups.push({ group: unusedGroups.value[0] ?? '', limit: form.value.default_limit })
}
function resetWindows() {
  if (form.value) { form.value.activity_seconds = 60; form.value.transition_seconds = 120 }
}
function groupOptions(index: number) {
  return store.groups.filter(group => !form.value?.groups.some((rule, position) => position !== index && rule.group === group))
}
const invalid = () => i18n.global.t('error.invalidData')
const activityRule = (value: unknown) => validLimit(value) && Number(value) > 15 || invalid()
const transitionRule = (value: unknown) => validLimit(value) && Number(value) >= Math.max(30, form.value?.activity_seconds ?? 60) || invalid()
const limitRule = (value: unknown) => validLimit(value) || invalid()
const requiredGroup = (value: unknown) => typeof value === 'string' && value.trim().length > 0 && form.value?.groups.filter(rule => rule.group === value).length === 1 || invalid()
const proxiesRule = (value: unknown) => Array.isArray(value) && value.length <= 128 &&
  value.every(item => typeof item === 'string' && /^[0-9a-fA-F.:]+\/\d{1,3}$/.test(item)) || invalid()
const eventHeaders = computed(() => [
  { title: i18n.global.t('ipControl.time'), key: 'at' },
  { title: i18n.global.t('objects.client'), key: 'client_id' },
  { title: i18n.global.t('ipControl.event'), key: 'code' },
  { title: i18n.global.t('ipControl.activeLimit'), key: 'active_limit', sortable: false },
  { title: i18n.global.t('ipControl.denied'), key: 'denied' },
])
function eventClient(event: IPEvent) {
  if (!event.client_id) return '-'
  return Data().clients?.find(client => client.id === event.client_id && client.createdAt === event.client_created_at)?.name ?? `#${event.client_id}`
}
const eventClients = computed(() => Data().clients.flatMap(client =>
  client.id == null || client.createdAt == null ? [] : [{
    title: [client.name, client.remark, '#' + client.id].filter(Boolean).join(' · '),
    value: client.id + ':' + client.createdAt,
  }]))
function eventUsage(item: IPEvent) {
  if (item.active_count == null || item.limit == null) return '—'
  return item.active_count + ' / ' + (item.limit || i18n.global.t('unlimited'))
}
function eventFilter(): IPEventFilter {
  const filter: IPEventFilter = { confirmed_only: confirmedOnly.value }
  if (eventClientKey.value) {
    const [id, created] = eventClientKey.value.split(':').map(Number)
    filter.client_id = id
    filter.client_created_at = created
  }
  return filter
}
async function loadEvents(older = false) {
  const current = ++eventGeneration
  eventsLoading.value = true
  eventsFailed.value = false
  let success = false
  try {
    success = await store.loadEvents(eventFilter(), older)
  } finally {
    if (current === eventGeneration) {
      eventsFailed.value = !success
      eventsLoading.value = false
    }
  }
}
async function load() {
  const current = ++generation
  loading.value = true
  failed.value = false
  const success = await store.loadSettings()
  if (current !== generation) return
  const config = store.config
  form.value = success && config ? { ...config, groups: config.groups.map(rule => ({ ...rule })),
    trusted_proxies: [...config.trusted_proxies], default_limit: config.default_limit ?? 0 } : null
  failed.value = !success
  loading.value = false
  if (journal.value != null) void loadEvents(false)
}
async function save() {
  if (!form.value || !(await editor.value?.validate())?.valid) return
  saving.value = true
  try {
    if (await store.save(form.value)) emit('close')
  } finally { saving.value = false }
}
watch(() => props.visible, visible => {
  if (visible) {
    journal.value = undefined
    eventClientKey.value = null
    confirmedOnly.value = false
    void load()
  } else {
    generation++
    eventGeneration++
    store.resetEvents()
    form.value = null
    loading.value = false
    eventsLoading.value = false
    eventsFailed.value = false
  }
}, { immediate: true })
watch([journal, eventClientKey, confirmedOnly], () => {
  if (props.visible && journal.value != null) void loadEvents(false)
})
</script>
