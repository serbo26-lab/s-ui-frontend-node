<template>
  <div class="clash-group-controls">
    <template
      v-for="field in visible"
      :key="field.key"
    >
      <v-switch
        v-if="field.kind === 'switch'"
        :model-value="switchValue(field)"
        :label="tr(field.label)"
        color="primary"
        hide-details
        @update:model-value="set(field.key, field.inverse ? !$event : Boolean($event))"
      />
      <v-autocomplete
        v-else-if="field.kind === 'protocols'"
        :model-value="protocols(field.key)"
        :items="protocolChoices(value[field.key])"
        :label="tr(field.label)"
        :return-object="false"
        multiple
        chips
        closable-chips
        hide-details
        @update:model-value="text(field.key, $event.join('|'))"
      />
      <v-combobox
        v-else-if="field.kind === 'choice'"
        :model-value="scalarText(value[field.key])"
        :items="options[field.key] ?? []"
        :label="tr(field.label)"
        :placeholder="field.key === 'default-selected' ? tr('firstMember') : tr('clientDefault')"
        :return-object="false"
        clearable
        hide-details
        @update:model-value="text(field.key, $event)"
      />
      <v-text-field
        v-else-if="field.kind === 'number'"
        :model-value="value[field.key]"
        :label="tr(field.label)"
        :placeholder="tr('clientDefault')"
        type="number"
        min="0"
        hide-details
        @update:model-value="number(field.key, $event)"
      />
      <v-text-field
        v-else
        :model-value="value[field.key]"
        :label="tr(field.label)"
        :placeholder="tr('leaveBlank')"
        hide-details
        @update:model-value="text(field.key, $event)"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useClashText } from './messages'
import { scalarText } from './validationUtils'
import { applicableControl, protocolChoices, supportedControl, type GroupControl } from './groupControls'
import type { Mapping, Path, Value } from './model'

const props = withDefaults(defineProps<{ value: Mapping; path: Path; fields: GroupControl[]; options?: Record<string, (string | {value:string;title:string})[]> }>(), { options: () => ({}) })
const emit = defineEmits<{ set: [path: Path, value: Value]; remove: [path: Path] }>()
const tr = useClashText()
const visible = computed(() => props.fields.filter(field => applicableControl(field, props.value) && supportedControl(field, props.value[field.key])))
function set(key: string, value: Value) { emit('set', [...props.path, key], value) }
function text(key: string, value: unknown) {
  const next = typeof value === 'string' ? value : ''
  if (next === '') emit('remove', [...props.path, key])
  else set(key, next)
}
function number(key: string, value: unknown) {
  if (value === '' || value === null) emit('remove', [...props.path, key])
  else if (Number.isFinite(Number(value)) && Number(value) >= 0) set(key, Number(value))
}
function switchValue(field: GroupControl): boolean {
  const value = typeof props.value[field.key] === 'boolean' ? props.value[field.key] : field.default ?? false
  return field.inverse ? !value : Boolean(value)
}
function protocols(key: string): string[] {
  const value = props.value[key]
  return typeof value === 'string' && value !== '' ? value.split('|') : []
}
</script>

<style scoped>
.clash-group-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:8px; min-width:0; }
.clash-group-controls :deep(.v-input) { min-width:0; }
.clash-group-controls :deep(.v-autocomplete--multiple) { grid-column:1/-1; }
</style>
