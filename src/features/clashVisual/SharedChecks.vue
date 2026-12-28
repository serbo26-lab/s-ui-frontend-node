<template>
  <v-col
    cols="12"
    sm="6"
    md="3"
    lg="6"
  >
    <v-switch
      :model-value="schedule.enabled"
      color="primary"
      :label="text('sharedChecks')"
      hide-details
      @update:model-value="toggle(!!$event)"
    />
  </v-col>
  <template v-if="schedule.enabled">
    <v-col
      cols="12"
      sm="6"
      md="3"
    >
      <v-text-field
        :model-value="schedule.interval"
        type="number"
        min="1"
        max="86400"
        :label="text('checkPeriod')"
        :error-messages="validInterval(schedule.interval) ? [] : [text('badPeriod')]"
        hide-details="auto"
        @update:model-value="change('interval', $event)"
      />
    </v-col>
    <v-col
      cols="12"
      sm="6"
      md="3"
    >
      <v-text-field
        :model-value="schedule.timeout"
        type="number"
        min="1"
        :max="Number(schedule.interval) * 1000 - 1"
        :label="text('checkTimeout')"
        :error-messages="!validInterval(schedule.interval) || validTimeout(schedule) ? [] : [text('badTimeout')]"
        hide-details="auto"
        @update:model-value="change('timeout', $event)"
      />
    </v-col>
    <v-col
      cols="12"
      md="6"
      class="align-self-center text-body-2 text-medium-emphasis"
    >
      {{ text('checkHint') }}
      <div v-if="!customGroups">
        {{ text('defaultChecks') }}
      </div>
      <div v-else-if="unsaved">
        {{ text('saveForChecks') }}
      </div>
    </v-col>
    <template v-if="customGroups && !unsaved">
      <v-col
        cols="12"
        md="6"
      >
        <v-autocomplete
          v-model="client"
          :items="data.clients"
          item-title="name"
          item-value="id"
          :label="text('checkClient')"
          :loading="pending"
          clearable
          hide-details
        />
      </v-col>
      <v-col
        cols="12"
        md="6"
        class="align-self-center text-body-2"
        role="status"
      >
        <template v-if="report">
          {{ text(labels[report.status] ?? 'checkUnavailable') }}
          <bdi
            v-if="report.status === 'shared'"
            class="ms-2 font-weight-medium"
            dir="ltr"
          >{{ report.before }} → {{ report.after }}</bdi>
        </template>
      </v-col>
    </template>
  </template>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import HttpUtils from '@/plugins/httputil'
import Data from '@/store/modules/data'
import { useVisualText, type Term } from './text'
import { defaults, readSchedule, validInterval, validTimeout, validSharedChecks } from './sharedChecks'

const props = defineProps<{ unsaved?: boolean; customGroups: boolean }>()
const model = defineModel<string>({ required: true })
const schedule = computed(() => readSchedule(model.value) ?? defaults)
const text = useVisualText()
const data = Data()

function toggle(enabled: boolean) {
  const values = validSharedChecks(model.value) ? schedule.value : defaults
  model.value = JSON.stringify({ ...values, enabled })
}

function change(field: 'interval' | 'timeout', raw: string) {
  model.value = JSON.stringify({ ...schedule.value, [field]: raw === '' ? '' : Number(raw) })
}

const labels = {
  shared: 'checksReduced',
  savings: 'noSavings',
  template: 'incompatibleChecks',
  external: 'externalChecks',
  unavailable: 'checkUnavailable',
  off: 'checkUnavailable',
} satisfies Record<string, Term>
interface Report { status: keyof typeof labels; before?: number; after?: number }
const client = ref<number | null>(null)
const report = ref<Report>()
const pending = ref(false)

watch([client, () => props.unsaved, () => props.customGroups, model], async ([id, dirty, custom], _, onCleanup) => {
  report.value = undefined
  pending.value = false
  if (!id || dirty || !custom || !schedule.value.enabled) return
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  pending.value = true
  const res = await HttpUtils.get<Report>('api/clash/checks', { id }, { signal: controller.signal })
  if (controller.signal.aborted) return
  pending.value = false
  report.value = res.success && res.obj ? res.obj : { status: 'unavailable' }
})
</script>
