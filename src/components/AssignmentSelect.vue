<template>
  <v-select
    :model-value="modelValue ?? []"
    :items="items"
    :label="label"
    multiple
    chips
    :clearable="clearable ?? !!modelValue?.length"
    :loading="loading"
    :disabled="disabled"
    hide-details
    @update:model-value="emit('update:modelValue', $event ?? [])"
  >
    <template #append>
      <v-icon
        v-tooltip:top="$t('all')"
        icon="mdi-set-all"
        role="button"
        :aria-label="$t('all')"
        :aria-disabled="!canSelectAll"
        :tabindex="canSelectAll ? 0 : -1"
        :class="{ 'opacity-50': !canSelectAll }"
        @click.stop="selectAll"
        @keydown.enter.stop.prevent="selectAll"
        @keydown.space.stop.prevent="selectAll"
      />
    </template>
  </v-select>
</template>

<script setup lang="ts">
import { computed } from 'vue'

interface Choice {
  title: string
  value: number
}

const props = withDefaults(defineProps<{
  modelValue?: number[]
  label: string
  items: Choice[]
  selectable?: Choice[]
  loading?: boolean
  disabled?: boolean
  clearable?: boolean
}>(), { modelValue: () => [], selectable: undefined, clearable: undefined })
const emit = defineEmits<{ 'update:modelValue': [number[]] }>()
const choices = computed(() => props.selectable ?? props.items)
const canSelectAll = computed(() => !props.disabled && !props.loading && choices.value.length > 0)

function selectAll() {
  if (canSelectAll.value) emit('update:modelValue', choices.value.map(item => item.value))
}
</script>
