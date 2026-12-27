<template>
  <div
    v-if="facts.length"
    class="nodes-rule-facts"
  >
    <div
      v-for="fact in facts"
      :key="fact.key"
      class="nodes-rule-fact"
    >
      <span>{{ $te(fact.label) ? $t(fact.label) : fact.label }}</span>
      <strong>{{ typeof fact.value === 'boolean' ? $t(fact.value ? 'yes' : 'no') : factValue(fact.value) }}</strong>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ruleFacts, factValue } from '../ruleFacts'

const props = defineProps<{ rule: object, kind: 'route' | 'dns' }>()
const facts = computed(() => ruleFacts(props.rule, props.kind))
</script>
