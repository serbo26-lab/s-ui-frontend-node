<template>
  <v-dialog
    v-model="visible"
    width="1200"
    scrollable
    transition="dialog-bottom-transition"
  >
    <v-card class="rounded-lg">
      <v-card-title>{{ tr('constructor') }} - {{ $t('setting.clashSub') }}</v-card-title>
      <v-divider />
      <v-card-text>
        <ClashConstructor
          v-if="visible"
          v-model:settings="draft"
        />
        <v-alert
          v-if="stale"
          type="error"
          variant="tonal"
          density="compact"
          class="mt-3"
        >
          {{ tr('settingsChanged') }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="visible = false"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          v-tooltip="tr('applySettingsHint')"
          variant="tonal"
          color="primary"
          :disabled="stale"
          @click="apply"
        >
          {{ tr('applySettings') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ClashConstructor from './ClashConstructor.vue'
import { useClashText } from './messages'
import { copySettings, settingsStamp, type ClashSettings } from './settings'

const visible = defineModel<boolean>({ required: true })
const settings = defineModel<ClashSettings>('settings', { required: true })
const tr = useClashText()
const draft = ref(copySettings(settings.value))
const baseline = ref('')
const stale = computed(() => settingsStamp(settings.value) !== baseline.value)

watch(visible, open => {
  if (!open) return
  baseline.value = settingsStamp(settings.value)
  draft.value = copySettings(settings.value)
}, { immediate: true, flush: 'sync' })

function apply() {
  if (stale.value) return
  Object.assign(settings.value, copySettings(draft.value))
  visible.value = false
}
</script>

<style scoped>
:deep(.v-card-actions) { flex-wrap:wrap; }
:deep(.v-card-actions .v-btn) { max-width:100%; height:auto; min-height:36px; }
:deep(.v-card-actions .v-btn__content) { white-space:normal; }
</style>
