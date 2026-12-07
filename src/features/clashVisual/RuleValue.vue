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
  <v-textarea
    v-else
    :model-value="value"
    :label="tr('condition')"
    rows="1"
    auto-grow
    density="compact"
    hide-details
    @update:model-value="update"
  />
</template>
<script setup lang="ts">
import { scalarText, type Mapping } from './model'
import { computed } from 'vue'
import { providerChoices } from './ruleChoices'
import { useVisualText } from './text'
const props = defineProps<{ type: string; value: string; config: Mapping }>()
const emit = defineEmits<{ update: [value: string] }>()
const tr = useVisualText()
const networkItems = computed(() => [...new Set(['tcp', 'udp', props.value].filter(Boolean))])
function update(value: unknown) {
  emit('update', scalarText(value))
}
</script>
