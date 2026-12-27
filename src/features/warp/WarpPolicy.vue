<template>
  <v-btn
    v-tooltip:top="$t('warp.settings')"
    :aria-label="$t('warp.settings')"
    variant="text"
    :icon="showLabel ? undefined : 'mdi-cloud-lock-outline'"
    color="primary"
    :loading="loading"
    data-testid="warp-policy"
    @click="open"
  >
    <template
      v-if="showLabel"
      #default
    >
      <v-icon icon="mdi-cloud-lock-outline" /><span>WARP</span>
    </template>
  </v-btn>
  <v-dialog
    v-model="visible"
    :persistent="saving"
    max-width="480"
    transition="dialog-bottom-transition"
  >
    <v-card :title="$t('warp.settings')">
      <v-divider />
      <v-card-text>
        <v-radio-group
          v-model="byIP"
          data-testid="warp-mode"
          :disabled="saving"
          hide-details
        >
          <v-radio
            :label="$t(supportsCount ? 'warp.fixed' : 'warp.single')"
            :value="false"
          />
          <v-radio
            :label="$t('warp.byIP')"
            :value="true"
          />
        </v-radio-group>
        <v-text-field
          v-if="supportsCount && !byIP"
          v-model="fixedCount"
          data-testid="warp-fixed-count"
          class="mt-3"
          type="number"
          inputmode="numeric"
          min="1"
          :max="maxCount"
          step="1"
          :label="$t('warp.perProfile')"
          :error-messages="valid ? [] : [$t('warp.countRange', { max: maxCount })]"
          hide-details="auto"
          :disabled="saving"
        />
        <p
          v-if="supportsCount && !byIP"
          class="mt-3 text-body-2 text-medium-emphasis"
        >
          {{ $t('warp.fixedHint') }}
        </p>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          :disabled="saving"
          @click="visible = false"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          data-testid="warp-policy-save"
          :disabled="!canSave"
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
import { computed, ref } from 'vue'
import HttpUtils from '@/plugins/httputil'
import { post } from './api'

defineProps<{ showLabel: boolean }>()
const visible = ref(false)
const byIP = ref(false)
const maxCount = 100
type Settings = { by_ip: boolean; fixed_count?: number }
const original = ref<Settings>()
const fixedCount = ref<number | string>(1)
const supportsCount = computed(() => original.value?.fixed_count !== undefined)
const loading = ref(false)
const saving = ref(false)
const valid = computed(() => Number.isInteger(Number(fixedCount.value)) &&
  Number(fixedCount.value) >= 1 && Number(fixedCount.value) <= maxCount)
const canSave = computed(() => {
  const saved = original.value
  if (!saved || saving.value || (!byIP.value && !valid.value)) return false
  return byIP.value !== saved.by_ip || (!byIP.value && supportsCount.value && Number(fixedCount.value) !== saved.fixed_count)
})

async function open() {
  if (loading.value) return
  loading.value = true
  try {
    const msg = await HttpUtils.get<Settings>('api/warp/policy')
    if (msg.success && typeof msg.obj?.by_ip === 'boolean') {
      original.value = msg.obj
      byIP.value = msg.obj.by_ip
      fixedCount.value = msg.obj.fixed_count ?? 1
      visible.value = true
    }
  } finally {
    loading.value = false
  }
}

async function save() {
  if (!canSave.value) return
  const next: Settings = { by_ip: byIP.value }
  if (supportsCount.value && !byIP.value) next.fixed_count = Number(fixedCount.value)
  saving.value = true
  try {
    if ((await post('policy', next)).success) visible.value = false
  } finally {
    saving.value = false
  }
}
</script>
