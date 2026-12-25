<template>
  <v-row>
    <v-col
      v-for="field in fields"
      :key="field.key"
      cols="12"
      :sm="field.number ? 4 : 12"
    >
      <v-text-field
        :model-value="field.value"
        :label="tr(field.label)"
        :type="field.number ? 'number' : 'text'"
        :min="field.number ? 0 : undefined"
        :data-testid="'sr-group-option-' + field.key"
        density="compact"
        hide-details
        clearable
        dir="ltr"
        @update:model-value="update(field.key, $event)"
      />
    </v-col>
  </v-row>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { splitFields } from './document'
import { useText, type Term } from './text'

const model = defineModel<string>({ required: true })
const props = defineProps<{ groupType: string }>()
const tr = useText()
const specs: { key: string; label: Term; number?: boolean }[] = [
  { key: 'policy-regex-filter', label: 'groupFilter' },
  { key: 'url', label: 'groupUrl' },
  { key: 'interval', label: 'groupInterval', number: true },
  { key: 'timeout', label: 'groupTimeout', number: true },
  { key: 'tolerance', label: 'groupTolerance', number: true },
]
const tokens = computed(() => model.value.trim() ? splitFields(model.value) : [])
function keyOf(token: string) { return token.split('=', 1)[0].trim() }
const fields = computed(() => {
  if (!tokens.value) return []
  return specs.flatMap(spec => {
    const matches = tokens.value!.filter(token => keyOf(token) === spec.key)
    // Duplicate/unknown syntax stays editable in the live .conf, not silently normalized.
    if (matches.length > 1 || (!matches.length && spec.key !== 'policy-regex-filter' &&
      !['url-test', 'fallback', 'load-balance'].includes(props.groupType))) return []
    const value = matches[0]?.slice(matches[0].indexOf('=') + 1).trim() ?? ''
    if (spec.number && value && !/^\d+$/.test(value)) return []
    return [{ ...spec, value }]
  })
})
function update(key: string, value: string | null) {
  const list = tokens.value
  if (!list || !fields.value.some(field => field.key === key)) return
  const i = list.findIndex(token => keyOf(token) === key)
  const next = [...list]
  if (!value?.trim()) {
    if (i !== -1) next.splice(i, 1)
  } else {
    const raw = i === -1 ? key + '=' + value : next[i].slice(0, next[i].indexOf('=') + 1) + value
    if (i === -1) next.push(raw)
    else next[i] = raw
  }
  model.value = next.join(',')
}
</script>
