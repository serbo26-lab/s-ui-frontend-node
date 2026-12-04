<template>
  <v-row
    class="nodes-rule-facts nodes-rule-target"
    :class="{ 'nodes-rule-facts--empty': !facts.length, 'nodes-rule-facts--many': facts.length > 1 }"
  >
    <div
      v-for="fact in facts"
      :key="fact.key"
      class="nodes-rule-fact"
    >
      <span>{{ $te(fact.label) ? $t(fact.label) : fact.label }}</span>
      <strong>{{ typeof fact.value === 'boolean' ? $t(fact.value ? 'yes' : 'no') : factValue(fact.value) }}</strong>
    </div>
  </v-row>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ruleFacts, factValue } from '../ruleFacts'

const props = defineProps<{ rule: object, kind: 'route' | 'dns' }>()
const facts = computed(() => ruleFacts(props.rule, props.kind))
</script>
