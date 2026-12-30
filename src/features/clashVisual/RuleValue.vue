<template>
  <v-select
    v-if="type === 'NETWORK'"
    :model-value="value"
    :items="networkItems"
    :label="tr('condition')"
    density="compact"
    hide-details
    @update:model-value="update"
  />
  <v-autocomplete
    v-else-if="type === 'RULE-SET'"
    :model-value="value"
    :items="providerChoices(config, value)"
    :label="tr('condition')"
    density="compact"
    hide-details
    @update:model-value="update"
  />
  <v-autocomplete
    v-else-if="type === 'IN-TYPE'"
    :model-value="selectedTypes"
    :items="inboundTypes"
    :label="tr('condition')"
    density="compact"
    multiple
    chips
    closable-chips
    hide-details
    @update:model-value="update($event.join('/'))"
  />
  <v-textarea
    v-else
    :model-value="value"
    :label="tr('condition')"
    rows="1"
    auto-grow
    density="compact"
    :placeholder="example"
    :hint="hint"
    :persistent-hint="!!hint"
    :hide-details="!hint"
    @update:model-value="update"
  />
</template>
<script setup lang="ts">
import { scalarText, type Mapping } from './model'
import { computed } from 'vue'
import { providerChoices } from './ruleChoices'
import { inboundTypes } from './ruleValidation'
import { useVisualText } from './text'
const props = defineProps<{ type: string; value: string; config: Mapping }>()
const emit = defineEmits<{ update: [value: string] }>()
const tr = useVisualText()
const selectedTypes = computed(() =>
  props.value
    .split('/')
    .map((v) => v.trim().toUpperCase())
    .filter(Boolean),
)
const hint = computed(() => {
  if (props.type === 'UID') return tr('uidPlatform')
  if (props.type.startsWith('PROCESS-')) return tr('localProcess')
  if (props.type.endsWith('IP-ASN')) return tr('asnHint')
  if (props.type === 'DSCP') return '0–63'
  return ''
})
const example = computed(() => {
  switch (props.type) {
    case 'UID':
      return '1000/1002-1005'
    case 'DSCP':
      return '8-12/46'
    case 'IN-USER':
      return 'user1/user2'
    case 'IN-NAME':
      return 'lan/guest'
    case 'REMATCH-NAME':
      return 'target-rematch-name'
    case 'SRC-IP-CIDR':
      return '192.0.2.0/24'
    default:
      return props.type.endsWith('IP-ASN') ? '64500' : ''
  }
})
const networkItems = computed(() => [...new Set(['tcp', 'udp', props.value].filter(Boolean))])
function update(value: unknown) {
  emit('update', scalarText(value))
}
</script>
