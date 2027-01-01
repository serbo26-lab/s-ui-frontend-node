<template>
  <div class="check-controls d-flex align-center ga-3 me-auto">
    <v-switch
      :model-value="schedule.enabled"
      color="primary"
      :label="text('sharedChecks')"
      hide-details
      @update:model-value="toggle(!!$event)"
    />
    <v-btn
      data-testid="clash-check-settings"
      variant="outlined"
      :icon="$vuetify.display.xs"
      :aria-label="text('configureChecks')"
      :title="text('configureChecks')"
      :prepend-icon="$vuetify.display.xs ? undefined : 'mdi-cog-outline'"
      aria-haspopup="dialog"
      @click="open"
    >
      <v-icon
        v-if="$vuetify.display.xs"
        icon="mdi-cog-outline"
      />
      <template v-else>
        {{ text('configureChecks') }}
      </template>
    </v-btn>
  </div>
  <output
    v-if="schedule.enabled && !customGroups"
    class="check-notice d-flex align-center ga-2 text-body-2 text-medium-emphasis pb-2"
  >
    <v-icon
      icon="mdi-information-outline"
      size="small"
    />
    {{ text('defaultChecks') }}
  </output>
  <v-dialog
    v-model="visible"
    width="660"
    :aria-label="text('sharedChecks')"
    :persistent="changed"
    scrollable
  >
    <v-card
      v-if="visible"
      class="rounded-lg"
      data-testid="clash-check-dialog"
    >
      <v-card-title class="d-flex align-center">
        <span class="text-wrap">{{ text('sharedChecks') }}</span>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="text('close')"
          @click="close"
        />
      </v-card-title>
      <v-divider />
      <v-card-text>
        <p class="text-body-2 mt-0 mb-4">
          {{ text('checkHint') }}
        </p>
        <div class="check-fields">
          <v-text-field
            v-model.number="draft.interval"
            type="number"
            min="1"
            max="86400"
            :label="text('checkPeriod')"
            :error-messages="validInterval(draft.interval) ? [] : [text('badPeriod')]"
            hide-details="auto"
          />
          <v-text-field
            v-model.number="draft.timeout"
            type="number"
            min="1"
            :max="Number(draft.interval) * 1000 - 1"
            :label="text('checkTimeout')"
            :error-messages="!validInterval(draft.interval) || validTimeout(draft) ? [] : [text('badTimeout')]"
            hide-details="auto"
          />
        </div>

        <div class="py-3">
          <v-divider>{{ text('checksPreview') }}</v-divider>
        </div>
        <output
          v-if="hint"
          class="d-block text-body-2 text-medium-emphasis"
        >
          {{ text(hint) }}
        </output>
        <template v-else>
          <v-autocomplete
            v-model="client"
            :items="data.clients"
            item-title="name"
            item-value="id"
            :label="$t('objects.client')"
            :loading="pending"
            variant="solo-filled"
            prepend-inner-icon="mdi-magnify"
            clearable
            hide-details
          />
          <output class="d-block text-body-2">
            <span
              v-if="report?.status === 'shared'"
              class="check-result d-flex flex-wrap align-center ga-2 pt-4"
            >
              <span class="me-auto">{{ text('checksReduced') }}</span>
              <span class="check-numbers d-inline-flex align-center ga-2">
                <bdi dir="ltr">{{ report.before }} → {{ report.after }}</bdi>
                <v-chip
                  v-if="reduction"
                  size="small"
                  color="success"
                  variant="tonal"
                >
                  <bdi>{{ reduction }}</bdi>
                </v-chip>
              </span>
              <span
                v-if="report.recovery"
                class="w-100 text-medium-emphasis"
              >
                {{ text('sharedWithRecovery') }}
              </span>
            </span>
            <span
              v-else-if="report"
              class="d-block mt-3"
            >
              {{ text(labels[report.status] ?? 'checkUnavailable') }}
            </span>
          </output>
        </template>
      </v-card-text>
      <v-divider />
      <v-card-actions class="flex-wrap">
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="close"
        >
          {{ text(changed ? 'cancel' : 'close') }}
        </v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          :disabled="!canApply"
          @click="apply"
        >
          {{ text('apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import { useVisualText, type Term } from './text'
import { defaults, readSchedule, validInterval, validTimeout } from './sharedChecks'

const props = defineProps<{ unsaved?: boolean; customGroups: boolean }>()
const model = defineModel<string>({ required: true })
const schedule = computed(() => readSchedule(model.value) ?? defaults)
const text = useVisualText()
const { locale } = useI18n()
const data = Data()
const visible = ref(false)
const draft = ref({ ...defaults })
const changed = computed(() => draft.value.interval !== schedule.value.interval ||
  draft.value.timeout !== schedule.value.timeout)
const canApply = computed(() => changed.value && validInterval(draft.value.interval) && validTimeout(draft.value))

function toggle(enabled: boolean) {
  model.value = JSON.stringify({ ...schedule.value, enabled })
}

function open() {
  draft.value = { ...schedule.value }
  visible.value = true
}

function close() {
  visible.value = false
}

function apply() {
  if (!canApply.value) return
  model.value = JSON.stringify(draft.value)
  close()
}

const labels = {
  savings: 'noSavings',
  recovery: 'recoveryChecks',
  template: 'incompatibleChecks',
  external: 'externalChecks',
  unavailable: 'checkUnavailable',
  off: 'checkUnavailable',
} satisfies Record<string, Term>
type Report = { status: 'shared'; before: number; after: number; recovery?: boolean } | { status: keyof typeof labels }
const client = ref<number | null>(null)
const report = ref<Report>()
const pending = ref(false)
const hint = computed(() => {
  if (changed.value) return 'applyChecks'
  if (!schedule.value.enabled) return 'enableChecks'
  if (!props.customGroups) return 'defaultChecks'
  if (props.unsaved) return 'saveForChecks'
  return null
})
const reduction = computed(() => {
  const result = report.value
  if (result?.status !== 'shared' || result.before <= result.after) return ''
  const language = locale.value.startsWith('zh') ? 'zh' : locale.value
  return (result.after / result.before - 1).toLocaleString(language, {
    style: 'percent', maximumFractionDigits: 1,
  })
})

const previewId = computed(() => visible.value && !hint.value ? client.value : null)
watch(previewId, async (id, _, onCleanup) => {
  report.value = undefined
  pending.value = false
  if (!id) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  pending.value = true
  const res = await HttpUtils.get<Report>('api/clash/checks', { id }, { signal: controller.signal })
  if (controller.signal.aborted) return
  pending.value = false
  report.value = res.success && res.obj ? res.obj : { status: 'unavailable' }
})
</script>

<style scoped>
.check-controls { min-width: 0; }
.check-controls .v-switch { flex: 0 1 auto; min-width: 0; }
.check-notice { order: 1; flex-basis: 100%; }
.check-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr));
  gap: 12px;
}
.check-result { font-variant-numeric: tabular-nums; }
.check-numbers > bdi { font-size: 1.15em; font-weight: 600; }
@container (max-width: 640px) {
  .check-controls { width: 100%; justify-content: space-between; }
}
</style>
