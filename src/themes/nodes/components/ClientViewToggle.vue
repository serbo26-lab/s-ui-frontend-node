<template>
  <div
    class="nodes-client-view"
    role="group"
    :aria-label="$t('nodesTheme.clientView')"
  >
    <v-btn
      v-for="view in views"
      :key="view.value"
      v-tooltip="$t(view.label)"
      :icon="view.icon"
      :aria-label="$t(view.label)"
      :aria-pressed="modelValue === view.value"
      :color="modelValue === view.value ? 'primary' : undefined"
      :variant="modelValue === view.value ? 'flat' : 'text'"
      density="compact"
      @click="$emit('update:modelValue', view.value)"
    />
  </div>
</template>

<script setup lang="ts">
import type { ClientView } from '../clientView'

defineProps<{ modelValue: ClientView }>()
defineEmits<{ 'update:modelValue': [view: ClientView] }>()

const views = [
  { value: 'tiles', icon: 'mdi-view-grid-outline', label: 'nodesTheme.clientTiles' },
  { value: 'rows', icon: 'mdi-format-list-bulleted', label: 'nodesTheme.clientRows' },
] as const
</script>
