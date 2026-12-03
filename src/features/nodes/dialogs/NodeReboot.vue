<template>
  <v-dialog
    :model-value="visible"
    :persistent="busy"
    max-width="450"
    scrollable
    @update:model-value="!$event && emit('close')"
  >
    <v-card :title="$t('nodeUI.reboot')">
      <v-divider />
      <v-card-text>
        {{ $t('nodeUI.rebootConfirm', { name: targetName }) }}
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mt-3"
        >
          {{ error }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          :disabled="busy"
          @click="emit('close')"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="busy || !target"
          :loading="busy"
          @click="reboot"
        >
          {{ $t('nodeUI.reboot') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { push } from 'notivue'
import RandomUtil from '@/plugins/randomUtil'
import Nodes from '@/features/nodes/state/nodes'
import type { NodeAgentUpdate } from '@/features/nodes/types/nodes'
import { nodeErrorCode } from '@/features/nodes/types/nodeErrors'

const props = defineProps<{ visible: boolean; name: string; offer?: NodeAgentUpdate }>()
const emit = defineEmits<{ close: [] }>()
const { t, te } = useI18n()
const store = Nodes()
const busy = ref(false)
const error = ref('')
const target = ref<NodeAgentUpdate>()
const targetName = ref('')
let requestKey = ''
watch(() => props.visible, visible => {
  if (visible) {
    requestKey = RandomUtil.randomUUID()
    error.value = ''
    target.value = props.offer ? { ...props.offer } : undefined
    targetName.value = props.name
  }
}, { immediate: true })
async function reboot() {
  if (busy.value || !target.value) return
  busy.value = true
  error.value = ''
  try {
    if (await store.rebootNode(target.value, requestKey)) {
      push.success({ message: t('nodeUI.rebootRequested') })
      emit('close')
    } else {
      const key = 'nodeUI.errors.' + nodeErrorCode(store.lastSaveError)
      error.value = te(key) ? t(key) : t('nodeUI.rebootFailed')
    }
  } finally {
    busy.value = false
  }
}
</script>
