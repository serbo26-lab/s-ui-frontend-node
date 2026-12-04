<template>
  <div class="nodes-condition-values">
    <template v-if="rules">
      <div
        v-for="(condition, index) in rules"
        :key="index"
        class="nodes-condition-line"
      >
        {{ JSON.stringify(condition) }}
      </div>
    </template>
    <template v-else>
      <div
        v-for="key in keys"
        :key="key"
        class="nodes-condition-line"
      >
        <code>{{ key }}</code><span>{{ conditionValue(data[key]) }}</span>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ rule: object, actionKeys: readonly string[] }>()
const data = computed(() => props.rule as Record<string, unknown>)
const rules = computed(() => Array.isArray(data.value.rules) ? data.value.rules : undefined)
const keys = computed(() => Object.keys(data.value).filter(key =>
  !props.actionKeys.includes(key) && !['invert', 'type', 'mode'].includes(key)))

function conditionValue(value: unknown) {
  if (Array.isArray(value)) return value.join(', ')
  if (typeof value === 'object') return JSON.stringify(value)
  return value
}
</script>
