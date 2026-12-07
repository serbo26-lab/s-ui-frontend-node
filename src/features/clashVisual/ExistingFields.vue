<template>
  <div class="visual-fields">
    <template
      v-for="entry in entries"
      :key="entry.key"
    >
      <v-switch
        v-if="typeof entry.value === 'boolean'"
        :model-value="entry.value"
        :label="String(entry.key)"
        color="primary"
        density="compact"
        hide-details
        @update:model-value="emit('change', [entry.key], Boolean($event))"
      />
      <v-text-field
        v-else-if="typeof entry.value === 'string'"
        :model-value="entry.value"
        :label="String(entry.key)"
        density="compact"
        hide-details
        @update:model-value="emit('change', [entry.key], String($event ?? ''))"
      />
      <v-text-field
        v-else-if="typeof entry.value === 'number'"
        :model-value="entry.value"
        :label="String(entry.key)"
        type="number"
        density="compact"
        hide-details
        @update:model-value="number(entry.key, $event)"
      />
      <div
        v-else-if="entry.value !== null && typeof entry.value === 'object'"
        class="visual-nested"
      >
        <div class="text-caption font-weight-medium mb-2">
          {{ entry.key }}
        </div>
        <ExistingFields
          :value="entry.value"
          @change="(p, v) => emit('change', [entry.key, ...p], v)"
          @invalid="emit('invalid', $event)"
        />
        <div
          v-if="!Object.keys(entry.value).length"
          class="text-caption"
        >
          []
        </div>
      </div>
      <div
        v-else
        class="text-caption"
      >
        {{ entry.key }}: null
      </div>
    </template>
  </div>
</template>
<script setup lang="ts">
import { scalarText, type Value, type Path, type Key } from './model'
import { computed } from 'vue'
import { useVisualText } from './text'
const props = defineProps<{ value: Value }>()
const emit = defineEmits<{ change: [path: Path, value: Value]; invalid: [message: string] }>()
const tr = useVisualText()
const entries = computed(() =>
  Array.isArray(props.value)
    ? props.value.map((value, key) => ({ key, value }))
    : Object.entries(props.value ?? {}).map(([key, value]) => ({ key, value: value as Value })),
)
function number(key: Key, value: unknown) {
  const s = scalarText(value)
  const n = Number(s)
  if (!s.trim() || !Number.isFinite(n) || (Number.isInteger(n) && !Number.isSafeInteger(n))) {
    emit('invalid', tr('invalidNumber'))
    return
  }
  emit('change', [key], n)
}
</script>
<style scoped>
.visual-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 10px;
  min-width: 0;
}
.visual-nested {
  grid-column: 1/-1;
  border-inline-start: 2px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-inline-start: 12px;
  min-width: 0;
}
.visual-fields > :deep(.v-input) {
  min-width: 0;
}
</style>
