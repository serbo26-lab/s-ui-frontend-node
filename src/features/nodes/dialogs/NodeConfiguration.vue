<template>
  <v-dialog
    class="node-configuration-dialog"
    :model-value="visible"
    :persistent="saving"
    width="800"
    scrollable
    transition="dialog-bottom-transition"
    @update:model-value="!$event && !saving && emit('close')"
  >
    <v-card
      class="rounded-lg"
      :loading="saving || (!base && desiredLoading) || (tab === 'actual' && !live && liveLoading)"
    >
      <v-card-title class="text-wrap text-break">
        {{ $t('nodeUI.configuration.title') }} - {{ node.name }}
      </v-card-title>
      <v-divider />
      <v-tabs
        v-model="tab"
        class="flex-shrink-0"
        density="compact"
        fixed-tabs
        align-tabs="center"
      >
        <v-tab value="desired">
          {{ $t('nodeUI.configuration.title') }}
        </v-tab>
        <v-tab value="actual">
          {{ $t('nodeUI.configuration.actual') }}
        </v-tab>
      </v-tabs>
      <v-card-text
        class="pa-4"
        style="overflow-y: auto;"
      >
        <v-row
          v-if="latest"
          no-gutters
          class="py-2 text-body-2"
          aria-live="polite"
        >
          <v-col>
            {{ $t('nodeUI.configuration.saved') }}: {{ $t(applied ? 'nodes.state.applied' : 'nodes.state.pending') }}
          </v-col>
          <v-col class="text-end">
            {{ dirty ? $t('nodeUI.configuration.unsaved') : $t('nodeUI.version') + ' ' + latest.settings_version }}
          </v-col>
        </v-row>
        <v-alert
          v-if="conflict"
          type="warning"
          variant="tonal"
          density="compact"
          class="my-2"
        >
          {{ $t('nodeUI.configuration.conflict') }}
          <v-btn
            variant="text"
            :disabled="saving || desiredLoading"
            @click="loadDesired(true)"
          >
            {{ $t('nodeUI.configuration.discard') }}
          </v-btn>
        </v-alert>
        <v-alert
          v-if="saveError || desiredError"
          type="error"
          variant="tonal"
          density="compact"
          class="my-2"
        >
          {{ saveError || desiredError }}
        </v-alert>
        <v-alert
          v-if="liveError"
          type="error"
          variant="tonal"
          density="compact"
          class="my-2"
        >
          {{ liveError }}
        </v-alert>
        <v-alert
          v-if="latest?.unresolved_fields?.length"
          type="warning"
          variant="tonal"
          density="compact"
          class="my-2"
        >
          {{ $t('nodeUI.configuration.unresolved') }}: {{ latest.unresolved_fields.join(', ') }}
        </v-alert>
        <div
          v-if="tab === 'desired'"
          class="code-editor"
          @scroll.capture="syncScroll"
        >
          <div
            class="line-numbers"
            aria-hidden="true"
          >
            <span
              v-for="n in draft.split('\n').length"
              :key="n"
            >{{ n }}</span>
          </div>
          <v-textarea
            v-model="draft"
            :aria-label="$t('nodeUI.configuration.title')"
            :readonly="saving || !base"
            hide-details
            variant="outlined"
            bg-color="background"
            :style="{ 'font-family': 'monospace' }"
            no-resize
            auto-grow
            @update:model-value="saveError = ''"
          />
        </div>
        <div
          v-else
          class="code-editor"
          @scroll.capture="syncScroll"
        >
          <div
            class="line-numbers"
            aria-hidden="true"
          >
            <span
              v-for="n in actualJSON.split('\n').length"
              :key="n"
            >{{ n }}</span>
          </div>
          <v-textarea
            :model-value="actualJSON"
            :aria-label="$t('nodeUI.configuration.actual')"
            readonly
            hide-details
            variant="outlined"
            bg-color="background"
            :style="{ 'font-family': 'monospace' }"
            no-resize
            auto-grow
          />
        </div>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-btn
          v-if="desiredError || liveError"
          color="primary"
          variant="text"
          :disabled="saving || desiredLoading || liveLoading"
          @click="retry"
        >
          {{ $t('nodes.retry') }}
        </v-btn>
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
          v-if="tab === 'desired'"
          color="primary"
          variant="tonal"
          :disabled="saving || !base || !dirty || conflict"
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
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTheme } from 'vuetify'
import Http from '@/plugins/httputil'
import Nodes from '@/features/nodes/state/nodes'
import type { NodeRecord } from '@/features/nodes/types/nodes'
import type { NodeConfiguration, NodeConfigurationLive } from '@/features/nodes/types/nodeConfiguration'
import { configurationApplied, configurationVersion } from '@/features/nodes/types/nodeConfiguration'
import { nodeErrorCode } from '@/features/nodes/types/nodeErrors'

const props = defineProps<{ visible: boolean; node: NodeRecord }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const { t, te } = useI18n()
const { current: theme } = useTheme()
const store = Nodes()
const tab = ref('desired')
const latest = ref<NodeConfiguration>()
const base = ref<NodeConfiguration>()
const live = ref<NodeConfigurationLive>()
const draft = ref('')
const baseline = ref('')
const saving = ref(false)
const desiredLoading = ref(false)
const liveLoading = ref(false)
const desiredError = ref('')
const liveError = ref('')
const saveError = ref('')
const rejectedConflict = ref(false)
const liveUpgradeRequired = ref(false)
const dirty = computed(() => !!base.value && draft.value !== baseline.value)
const conflict = computed(() => rejectedConflict.value || (!!base.value && !!latest.value &&
  configurationVersion(base.value) !== configurationVersion(latest.value)))
const applied = computed(() => !desiredError.value && !liveError.value && configurationApplied(latest.value, live.value))
const actualJSON = computed(() => live.value ? JSON.stringify(live.value.config, null, 2) : '')
let alive = true
let session = 0
let desiredTicket = 0
let liveTicket = 0
let timer: ReturnType<typeof setInterval> | undefined

function active(current: number, id: number | undefined) {
  return alive && props.visible && current === session && id === props.node.id
}
function reset(value: NodeConfiguration) {
  base.value = value
  draft.value = JSON.stringify(value.config, null, 2)
  baseline.value = draft.value
  rejectedConflict.value = false
  saveError.value = ''
}
function message(raw: string, fallback: string) {
  const code = /\b(node_configuration_[a-z_]+)\b/.exec(raw)?.[1] ?? nodeErrorCode(raw)
  const key = 'nodeUI.errors.' + code
  if (te(key)) {
    const path = code === 'node_configuration_managed_field' ? raw.split(':').at(-1)?.trim() : ''
    return t(key) + (path && path !== code ? ' (' + path + ')' : '')
  }
  return t(fallback) + (raw ? ' (' + raw + ')' : '')
}
function syncScroll(event: Event) {
  const textarea = event.target
  if (!(textarea instanceof HTMLTextAreaElement)) return
  const lineNumbers = textarea.closest('.code-editor')?.querySelector('.line-numbers')
  if (lineNumbers) lineNumbers.scrollTop = textarea.scrollTop
}
async function loadDesired(discard = false) {
  if (!props.visible || !alive || saving.value || desiredLoading.value) return
  const current = session, id = props.node.id, ticket = ++desiredTicket
  desiredLoading.value = true
  try {
    const result = await Http.get<NodeConfiguration>('api/node-configuration', { id })
    if (!active(current, id) || ticket !== desiredTicket) return
    if (!result.success) {
      desiredError.value = message(result.msg, 'nodeUI.configuration.loadFailed')
      return
    }
    const replace = discard || !dirty.value
    latest.value = result.obj
    if (replace) reset(result.obj)
    desiredError.value = ''
  } catch {
    if (active(current, id) && ticket === desiredTicket) desiredError.value = t('nodeUI.configuration.loadFailed')
  } finally {
    if (active(current, id) && ticket === desiredTicket) desiredLoading.value = false
  }
}
async function loadLive() {
  if (!props.visible || !alive || saving.value || liveLoading.value || liveUpgradeRequired.value) return
  const current = session, id = props.node.id, ticket = ++liveTicket
  liveLoading.value = true
  try {
    const result = await Http.get<NodeConfigurationLive>('api/node-configuration-live', { id })
    if (!active(current, id) || ticket !== liveTicket) return
    if (result.success) {
      live.value = result.obj
      liveError.value = ''
    } else {
      liveUpgradeRequired.value = nodeErrorCode(result.msg) === 'node_runtime_configuration_upgrade_required'
      liveError.value = message(result.msg, 'nodeUI.configuration.liveFailed')
    }
  } catch {
    if (active(current, id) && ticket === liveTicket) liveError.value = t('nodeUI.configuration.liveFailed')
  } finally {
    if (active(current, id) && ticket === liveTicket) liveLoading.value = false
  }
}
async function refresh() {
  await Promise.all([loadDesired(), loadLive()])
}
async function retry() {
  liveUpgradeRequired.value = false
  await refresh()
}
async function save() {
  if (saving.value || !base.value || !dirty.value || conflict.value) return
  let config: unknown
  try {
    config = JSON.parse(draft.value)
    if (!config || Array.isArray(config) || typeof config !== 'object') throw new Error('Node configuration must be a JSON object')
  } catch {
    saveError.value = t('nodeUI.configuration.invalidJSON')
    return
  }
  const current = session, id = props.node.id, target = base.value
  saving.value = true
  desiredTicket++
  liveTicket++
  desiredLoading.value = false
  liveLoading.value = false
  saveError.value = ''
  try {
    const saved = await store.saveConfiguration({
      node_id: target.node_id,
      expected_version: target.settings_version,
      expected_template_version: target.template_target_version,
      expected_generation: target.management_generation,
      expected_digest: target.authoring_digest,
      inbound_identities: target.inbound_identities,
      config: config as Record<string, unknown>,
    })
    if (!active(current, id)) return
    if (saved) {
      latest.value = saved
      reset(saved)
      emit('saved')
    } else {
      rejectedConflict.value = /node_configuration_(?:version|identity)_conflict/.test(store.lastSaveError)
      if (!rejectedConflict.value) saveError.value = message(store.lastSaveError, 'nodes.saveFailed')
    }
  } finally {
    if (active(current, id)) saving.value = false
  }
  if (active(current, id)) await refresh()
}
watch([() => props.visible, () => props.node.id], () => {
  session++
  if (timer) clearInterval(timer)
  desiredLoading.value = false
  liveLoading.value = false
  saving.value = false
  if (!props.visible) return
  tab.value = 'desired'
  latest.value = undefined
  base.value = undefined
  live.value = undefined
  draft.value = ''
  baseline.value = ''
  desiredError.value = ''
  liveError.value = ''
  saveError.value = ''
  rejectedConflict.value = false
  liveUpgradeRequired.value = false
  void refresh()
  timer = setInterval(() => { void refresh() }, 5000)
}, { immediate: true })
onUnmounted(() => {
  alive = false
  session++
  if (timer) clearInterval(timer)
})
</script>

<style scoped>
.code-editor {
  direction: ltr !important;
  display: flex;
  border: 1px solid v-bind('theme.colors["outline"]');
  border-radius: 4px;
  overflow: hidden;
  font-size: 14px;
}

.line-numbers {
  flex: 0 0 40px;
  background: v-bind('theme.colors["surface"]');
  text-align: right;
  padding: 12px 8px 12px 4px;
  line-height: 1.5;
  overflow-y: hidden;
  user-select: none;
  display: flex;
  flex-direction: column;
}

.line-numbers span {
  display: block;
  line-height: 1.5;
  height: 1.5em;
  font-family: monospace;
}

:deep(.v-textarea) {
  flex: 1;
  min-width: 0;
}

:deep(.v-textarea .v-field__input) {
  padding: 12px 8px !important;
  line-height: 1.5 !important;
  font-family: monospace !important;
  white-space: pre;
  mask-image: inherit;
  font-size: 14px !important;
}

:deep(.v-textarea textarea) {
  margin-top: 0 !important;
  padding-top: 0 !important;
}
</style>
