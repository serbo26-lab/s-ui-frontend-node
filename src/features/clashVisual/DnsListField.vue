<template>
  <v-textarea
    :label="label"
    :model-value="text"
    rows="2"
    auto-grow
    density="compact"
    hide-details
    @update:model-value="update"
    @blur="text = display(value)"
  />
</template>
<script setup lang="ts">
import { ref, watch } from 'vue'
import { strings, type Value } from './model'
const props = defineProps<{ value: Value; label: string; scalar?: boolean }>()
const emit = defineEmits<{ update: [value: Value] }>()
function display(v: Value) {
  return typeof v === 'string' ? v : strings(v).join('\n')
}
function parse(v: string): Value {
  const list = v
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
  return props.scalar && typeof props.value === 'string' && list.length === 1 ? list[0]! : list
}
const text = ref(display(props.value))
watch(
  () => props.value,
  (v) => {
    if (JSON.stringify(parse(text.value)) !== JSON.stringify(v)) text.value = display(v)
  },
  { deep: true },
)
function update(value: unknown) {
  text.value = String(value ?? '')
  emit('update', parse(text.value))
}
</script>
