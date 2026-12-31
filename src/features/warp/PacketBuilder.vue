<template>
  <v-col
    cols="12"
    :sm="pending ? 12 : 8"
  >
    <v-select
      v-model="plan.mode"
      :label="$t('warp.builder.packets')"
      :items="modes"
      hide-details
    />
  </v-col>
  <v-col
    v-if="!pending"
    cols="12"
    sm="4"
    class="d-flex align-center justify-end ga-1"
  >
    <span class="text-caption text-medium-emphasis">I2–I5 · {{ packetTotal(current) }} B</span>
    <v-btn
      v-if="undo"
      type="button"
      size="small"
      variant="text"
      @click="restore"
    >
      {{ $t('warp.i1.undo') }}
    </v-btn>
  </v-col>
  <template v-if="generating">
    <v-col
      cols="12"
      sm="4"
    >
      <v-select
        v-model="plan.count"
        :items="[1, 2, 3, 4]"
        :label="$t('warp.builder.count')"
        hide-details
      />
    </v-col>
    <v-col
      v-if="plan.count > 1"
      cols="12"
      sm="8"
      class="d-flex flex-wrap ga-2"
    >
      <v-switch
        v-model="plan.sameSize"
        v-bind="switchAppearance"
        :label="$t('warp.builder.sameSize')"
        hide-details
      />
      <v-switch
        v-if="plan.mode === 'fixed' && plan.sameSize"
        v-model="plan.distinct"
        v-bind="switchAppearance"
        :label="$t('warp.builder.distinct')"
        hide-details
      />
    </v-col>
    <v-col
      v-for="i in (singleSize ? 1 : plan.count)"
      :key="i"
      :cols="singleSize ? 12 : 6"
      :sm="singleSize ? 4 : 3"
    >
      <v-text-field
        v-model.number="plan.sizes[i - 1]"
        :label="singleSize ? $t('warp.i1.size') : 'I' + (i + 1) + ' (B)'"
        type="number"
        min="1"
        :max="limit"
        hide-details="auto"
        :error-messages="numeric(plan.sizes[i - 1], 1, limit) ? '' : '1–' + limit"
      />
    </v-col>
    <v-col
      cols="12"
      :sm="buttonWidth"
      class="d-flex align-center"
    >
      <v-btn
        type="button"
        variant="tonal"
        :disabled="!valid"
        @click="generate"
      >
        {{ $t(preview && plan.mode === 'fixed' ? 'warp.i1.renew' : 'warp.builder.preview') }}
      </v-btn>
    </v-col>
    <v-col
      cols="12"
      class="text-caption text-medium-emphasis"
    >
      {{ $t('warp.builder.' + plan.mode + 'Hint') }}
    </v-col>
  </template>
  <v-col
    v-if="failed"
    cols="12"
    class="text-error text-caption"
  >
    {{ $t('warp.errors.generator_failed') }}
  </v-col>
  <v-col
    v-if="pending"
    cols="12"
  >
    <div
      v-if="preview"
      class="text-caption mb-3"
      aria-live="polite"
    >
      <div class="preview-row text-medium-emphasis">
        <span />
        <span>{{ $t('warp.builder.current') }} · {{ packetTotal(current) }} B</span>
        <span>{{ $t('warp.builder.preview') }} · {{ packetTotal(preview) }} B</span>
      </div>
      <div
        v-for="key in visiblePackets"
        :key="key"
        class="preview-row border-t"
      >
        <b>{{ key.toUpperCase() }}</b>
        <div
          v-for="(packet, index) in [current[key], preview[key]]"
          :key="index"
          class="text-break"
        >
          <span
            v-if="!packet"
            :class="{ 'text-warning': index }"
          >{{ index ? $t('warp.builder.remove') : '—' }}</span>
          <details
            v-else-if="packet.length > 32"
            dir="ltr"
          >
            <summary class="cursor-pointer">
              {{ packetSize(packet) }} B
            </summary>
            {{ packet }}
          </details>
          <bdi
            v-else
            dir="ltr"
          >{{ packet }}</bdi>
        </div>
      </div>
    </div>
    <div class="d-flex flex-wrap ga-2 align-center">
      <v-btn
        v-if="preview"
        type="button"
        color="primary"
        variant="tonal"
        @click="apply"
      >
        {{ $t(plan.mode === 'disabled' ? 'warp.builder.clear' : 'warp.builder.apply') }}
      </v-btn>
      <v-btn
        type="button"
        variant="text"
        @click="cancel"
      >
        {{ $t('warp.builder.cancel') }}
      </v-btn>
      <span class="text-caption text-medium-emphasis">{{ $t('warp.builder.draft') }}</span>
    </div>
  </v-col>
</template>
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { generatePackets, packetSize, packetTotal, packets, planValid, type PacketSet, type Plan } from './packetBuilder'
import { packetKeys, randomLimit } from './packets'
import { numeric, type Options } from './types'

const props = defineProps<{ options: Options }>()
const emit = defineEmits<{ apply: [values: PacketSet] }>()
const { t } = useI18n()
const switchAppearance = { color: 'primary', baseColor: 'rgb(var(--v-theme-on-surface))' }
const current = computed(() => packets(props.options))
const empty = computed(() => Object.values(current.value).every(s => !s))
const modes = computed(() => ['manual', 'fixed', 'random', 'disabled']
  .map(value => ({ value, title: t('warp.builder.' + value) })))
const plan = reactive<Plan>({ mode: empty.value ? 'disabled' : 'manual', count: 4, sizes: [8, 8, 8, 8], sameSize: true, distinct: true })
const undo = ref<PacketSet>()
const preview = ref<PacketSet>()
const failed = ref(false)
const generating = computed(() => plan.mode === 'fixed' || plan.mode === 'random')
const singleSize = computed(() => plan.count === 1 || plan.sameSize)
const buttonWidth = computed(() => {
  if (plan.count === 1) return 4
  return plan.sameSize ? 8 : 12
})
const visiblePackets = computed(() => packetKeys.filter(key => current.value[key] || preview.value?.[key]))
const pending = computed(() => generating.value || (plan.mode === 'disabled' && !empty.value))
const limit = computed(() => plan.mode === 'random' ? randomLimit(props.options) : 1350)
const valid = computed(() => planValid(plan, limit.value))
watch(empty, isEmpty => {
  if (!isEmpty && plan.mode === 'disabled' && !preview.value) plan.mode = 'manual'
})
watch([plan, limit], () => {
  failed.value = false
  preview.value = plan.mode === 'disabled' ? generatePackets(plan, limit.value) : undefined
}, { deep: true })
function generate() {
  failed.value = false
  try {
    preview.value = generatePackets(plan, limit.value)
  } catch {
    failed.value = true
    preview.value = undefined
  }
}
function cancel() {
  plan.mode = empty.value ? 'disabled' : 'manual'
  preview.value = undefined
}
function apply() {
  if (!preview.value || !valid.value) return
  undo.value = current.value
  emit('apply', preview.value)
  cancel()
}
function edited() {
  undo.value = undefined
}
function restore() {
  if (undo.value) emit('apply', undo.value)
  edited()
  cancel()
}
defineExpose({ pending, edited })
</script>

<style scoped>
.preview-row {
  display: grid;
  grid-template-columns: 2rem repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding-block: 6px;
}

.preview-row bdi {
  font-family: monospace;
  word-break: break-all;
}
</style>
