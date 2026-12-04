<template>
  <v-dialog
    :model-value="true"
    width="800"
    scrollable
    @update:model-value="!$event && emit('cancel')"
  >
    <v-card
      class="rounded-lg"
      :loading="loading"
    >
      <v-card-title>{{ $t('nodeOnboarding.confirmHostKey') }}</v-card-title>
      <v-divider />
      <v-card-text>
        <v-text-field
          :model-value="`${target.ip}:${target.ssh_port}`"
          :label="$t('nodeOnboarding.ip')"
          readonly
        />
        <v-text-field
          :model-value="observed?.fingerprint ?? ''"
          :label="$t('nodeOnboarding.hostFingerprint')"
          readonly
        />
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
        >
          {{ error }}
        </v-alert>
        <v-alert
          v-else
          type="warning"
          variant="tonal"
        >
          {{ $t('nodeOnboarding.verifyFingerprint') }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          @click="emit('cancel')"
        >
          {{ $t('no') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="loading || !observed || !!error"
          @click="confirm"
        >
          {{ $t('yes') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Http from '@/plugins/httputil'

const props = defineProps<{ target: { ip: string; ssh_port: number } }>()
const emit = defineEmits<{ cancel: []; confirm: [string] }>()
const { t, te } = useI18n()
const observed = ref<{ key: string; fingerprint: string }>()
const loading = ref(false), error = ref('')
let generation = 0
onUnmounted(() => generation++)
watch(() => [props.target.ip, props.target.ssh_port], async () => {
  const current = ++generation
  observed.value = undefined
  error.value = ''
  loading.value = true
  try {
    const result = await Http.post<{ key: string; fingerprint: string }>('api/node-ssh-host-key', {
      data: JSON.stringify({ ip: props.target.ip, ssh_port: props.target.ssh_port }),
    })
    if (current !== generation) return
    if (result.success && result.obj?.key && result.obj.fingerprint) observed.value = result.obj
    else {
      const key = `nodeUI.errors.${result.msg}`
      error.value = te(key) ? t(key) : t('nodes.loadFailed')
    }
  } catch {
    if (current === generation) error.value = t('nodes.loadFailed')
  } finally {
    if (current === generation) loading.value = false
  }
}, { immediate: true })
function confirm() {
  if (!loading.value && observed.value && !error.value) emit('confirm', observed.value.key)
}
</script>
