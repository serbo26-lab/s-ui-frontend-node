<template>
  <v-dialog
    v-model="visible"
    max-width="560"
    scrollable
  >
    <template #activator="{ props }">
      <v-btn
        v-tooltip="$t('nodesTheme.palette')"
        v-bind="props"
        icon="mdi-palette-outline"
        variant="text"
        :aria-label="$t('nodesTheme.palette')"
      />
    </template>
    <v-card :title="$t('nodesTheme.palette')">
      <v-divider />
      <v-card-text class="nodes-palette-editor">
        <div
          v-for="key in paletteKeys"
          :key="key"
          class="nodes-palette-field"
        >
          <label :for="'nodes-palette-' + key">{{ $t('nodesTheme.colors.' + key) }}</label>
          <div class="nodes-palette-controls">
            <input
              :id="'nodes-palette-' + key"
              type="color"
              :value="draft[key]"
              @input="change(key, ($event.target as HTMLInputElement).value)"
            >
            <v-text-field
              :model-value="draft[key]"
              density="compact"
              hide-details
              :aria-label="$t('nodesTheme.colors.' + key) + ' HEX'"
              maxlength="7"
              @change="change(key, ($event.target as HTMLInputElement).value)"
            />
          </div>
        </div>
        <v-alert
          v-if="lowContrast"
          type="warning"
          variant="tonal"
          density="compact"
        >
          {{ $t('nodesTheme.lowContrast') }}
        </v-alert>
        <v-alert
          v-if="storageError"
          type="error"
          variant="tonal"
          density="compact"
        >
          {{ $t('nodesTheme.paletteStorageError') }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-btn
          variant="text"
          @click="reset"
        >
          {{ $t('nodesTheme.resetPalette') }}
        </v-btn>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="visible = false"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="flat"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTheme } from 'vuetify'
import { defaultPalette, loadPalette, paletteColors, paletteHasLowContrast, paletteKeys, persistPalette } from '../palette'
import type { NodesPalette, PaletteKey } from '../palette'

const theme = useTheme()
const visible = ref(false)
const stored = ref(loadPalette())
const draft = ref<NodesPalette>({ ...stored.value })
const storageError = ref(false)
const lowContrast = computed(() => paletteHasLowContrast(draft.value))
function preview(value: NodesPalette) {
  const current = theme.themes.value.nodes
  if (current) theme.themes.value.nodes = { ...current, colors: { ...current.colors, ...paletteColors(value) } }
}
function change(key: PaletteKey, value: string) {
  if (!/^#[0-9a-f]{6}$/i.test(value)) return
  draft.value = { ...draft.value, [key]: value.toLowerCase() }
  preview(draft.value)
}
function reset() {
  draft.value = { ...defaultPalette }
  preview(draft.value)
}
function save() {
  if (!persistPalette(draft.value)) { storageError.value = true; return }
  stored.value = { ...draft.value }
  visible.value = false
}
watch(visible, open => {
  if (open) {
    stored.value = loadPalette()
    draft.value = { ...stored.value }
    storageError.value = false
  } else preview(stored.value)
})
onBeforeUnmount(() => preview(stored.value))
</script>
