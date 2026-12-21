<template>
  <v-btn
    v-tooltip:top="$t('warp.settings')"
    :aria-label="$t('warp.settings')"
    variant="text"
    :icon="showLabel ? undefined : 'mdi-cloud-lock-outline'"
    color="primary"
    :loading="loading"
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
          :disabled="saving"
          hide-details
        >
          <v-radio
            :label="$t('warp.single')"
            :value="false"
          />
          <v-radio
            :label="$t('warp.byIP')"
            :value="true"
          />
        </v-radio-group>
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
          :disabled="byIP === original"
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
import { ref } from 'vue'
import HttpUtils from '@/plugins/httputil'
import { post } from './api'

defineProps<{ showLabel: boolean }>()
const visible = ref(false)
const byIP = ref(false)
const original = ref(false)
const loading = ref(false)
const saving = ref(false)

async function open() {
  loading.value = true
  try {
    const msg = await HttpUtils.get<{ by_ip: boolean }>('api/warp/policy')
    if (msg.success && typeof msg.obj?.by_ip === 'boolean') {
      original.value = msg.obj.by_ip
      byIP.value = original.value
      visible.value = true
    }
  } finally {
    loading.value = false
  }
}

async function save() {
  saving.value = true
  try {
    if ((await post('policy', { by_ip: byIP.value })).success) visible.value = false
  } finally {
    saving.value = false
  }
}
</script>
