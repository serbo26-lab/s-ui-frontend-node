<template>
  <div class="clash-name-filter">
    <v-select
      :model-value="mode"
      :items="modes"
      :label="label"
      hide-details
      @update:model-value="changeMode"
    />
    <v-text-field
      :model-value="current.text"
      :label="tr(mode === 'contains' ? 'nameContains' : 'regularExpression')"
      :placeholder="tr('leaveBlank')"
      hide-details
      @update:model-value="update({ text: String($event ?? '') })"
    />
    <v-switch
      v-if="mode === 'contains'"
      :model-value="current.insensitive"
      :label="tr('ignoreNameCase')"
      color="primary"
      hide-details
      @update:model-value="update({ insensitive: Boolean($event) })"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { readNameFilter, writeNameFilter, type NameFilter } from './nameFilter'
import { useClashText } from './messages'
const props = defineProps<{ modelValue: string; label: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const tr = useClashText()
const mode = ref<NameFilter['mode']>(readNameFilter(props.modelValue).mode)
const insensitive = ref(readNameFilter(props.modelValue).insensitive)
let lastEmitted: string | undefined
watch(() => props.modelValue, value => {
  if (value !== lastEmitted) {
    const parsed = readNameFilter(value)
    mode.value = parsed.mode
    insensitive.value = parsed.insensitive
  }
  lastEmitted = undefined
})
const modes = computed(() => [{ value: 'contains', title: tr('containsText') }, { value: 'regex', title: tr('regularExpression') }])
const current = computed<NameFilter>(() => mode.value === 'regex'
  ? { mode: 'regex', text: props.modelValue, insensitive: false }
  : { ...readNameFilter(props.modelValue), mode: 'contains', insensitive: insensitive.value })
function send(value: NameFilter) { lastEmitted = writeNameFilter(value); emit('update:modelValue', lastEmitted) }
function update(patch: Partial<NameFilter>) {
  if (patch.insensitive !== undefined) insensitive.value = patch.insensitive
  send({ ...current.value, ...patch, mode: mode.value })
}
function changeMode(value: string) {
  const before = current.value
  mode.value = value === 'regex' ? 'regex' : 'contains'
  insensitive.value = false
  send({ mode: mode.value, text: mode.value === 'regex' ? props.modelValue : before.text, insensitive: false })
}
</script>

<style scoped>
.clash-name-filter { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:8px; min-width:0; }
.clash-name-filter :deep(.v-input) { min-width:0; }
</style>
