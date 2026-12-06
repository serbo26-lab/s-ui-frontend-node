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
      <template v-else-if="field.kind === 'protocols'">
        <v-autocomplete
          :model-value="protocols(field.key, false)"
          :items="protocolChoices(value[field.key])"
          :label="tr(field.label)"
          :return-object="false"
          multiple
          chips
          closable-chips
          hide-details
          @update:model-value="exclusions(field.key, $event, false)"
        />
        <v-autocomplete
          :model-value="protocols(field.key, true)"
          :items="protocolChoices(value[field.key], true)"
          :label="tr('excludedAdapters')"
          :return-object="false"
          multiple
          chips
          closable-chips
          hide-details
          @update:model-value="exclusions(field.key, $event, true)"
        />
      </template>
      <v-autocomplete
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
        :max="field.key === 'tolerance' ? 65535 : undefined"
        :error-messages="invalid.includes(field.key) ? tr('invalidFieldNumber') : []"
        hide-details="auto"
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
import { computed, ref } from 'vue'
import { useClashText } from './messages'
import { scalarText } from './validationUtils'
import { applicableControl, protocolChoices, supportedControl, type GroupControl } from './groupControls'
import type { Mapping, Path, Value } from './model'
import { exclusionKind, replaceExclusions } from './domain'

const props = withDefaults(defineProps<{ value: Mapping; path: Path; fields: GroupControl[]; options?: Record<string, (string | {value:string;title:string})[]> }>(), { options: () => ({}) })
const emit = defineEmits<{ set: [path: Path, value: Value]; remove: [path: Path] }>()
const tr = useClashText()
const invalid = ref<string[]>([])
const visible = computed(() => props.fields.filter(field => applicableControl(field, props.value) && supportedControl(field, props.value[field.key])))
function set(key: string, value: Value) { emit('set', [...props.path, key], value) }
function text(key: string, value: unknown) {
  const next = typeof value === 'string' ? value : ''
  if (next === '') emit('remove', [...props.path, key])
  else set(key, next)
}
function number(key: string, value: unknown) {
  invalid.value = invalid.value.filter(item => item !== key)
  if (value === '' || value === null) emit('remove', [...props.path, key])
  else if (Number.isSafeInteger(Number(value)) && Number(value) >= 0 && (key !== 'tolerance' || Number(value) <= 65535)) set(key, Number(value))
  else invalid.value.push(key)
}
function switchValue(field: GroupControl): boolean {
  const value = typeof props.value[field.key] === 'boolean' ? props.value[field.key] : field.default ?? false
  return field.inverse ? !value : Boolean(value)
}
function protocols(key: string, technical: boolean): string[] {
  const value = props.value[key]
  return typeof value === 'string' && value !== '' ? value.split('|').filter(name => (exclusionKind(name) === 'technical') === technical) : []
}
function exclusions(key: string, selected: string[], technical: boolean) {
  text(key, replaceExclusions(scalarText(props.value[key]), selected, technical ? 'technical' : 'protocol'))
}
</script>

<style scoped>
.clash-group-controls { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)); gap:8px; min-width:0; }
.clash-group-controls :deep(.v-input) { min-width:0; }
.clash-group-controls :deep(.v-autocomplete--multiple) { grid-column:1/-1; }
</style>
