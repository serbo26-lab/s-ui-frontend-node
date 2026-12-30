<template>
  <div class="logical-conditions">
    <div
      v-for="(condition, i) in children"
      :key="i"
      class="logical-condition"
    >
      <div class="logical-heading">
        <span class="text-caption">{{ tr('condition') }} {{ i + 1 }}</span>
        <v-spacer />
        <v-btn
          v-if="children.length > 1"
          icon="mdi-delete-outline"
          size="x-small"
          variant="text"
          :aria-label="tr('remove') + ' ' + tr('condition') + ' ' + (i + 1)"
          @click="remove(i)"
        />
      </div>
      <v-autocomplete
        :model-value="condition.type"
        :items="conditionTypes(config, condition.type)"
        :label="tr('type')"
        density="compact"
        hide-details
        @update:model-value="$event && changeType(i, $event)"
      />
      <LogicalConditions
        v-if="isLogical(condition.type)"
        :type="condition.type"
        :children="condition.children"
        :config="config"
        :depth="depth + 1"
        @update="replace(i, { ...condition, children: $event })"
      />
      <template v-else>
        <RuleValue
          :type="condition.type"
          :value="leafParts(condition).value"
          :config="config"
          @update="changeValue(i, $event)"
        />
        <v-select
          v-if="
            parameterChoices(
              condition.type,
              leafParts(condition).options,
              config,
              leafParts(condition).value,
            ).length
          "
          :model-value="leafParts(condition).options"
          :items="
            parameterChoices(
              condition.type,
              leafParts(condition).options,
              config,
              leafParts(condition).value,
            )
          "
          :label="tr('options')"
          multiple
          chips
          closable-chips
          density="compact"
          hide-details
          @update:model-value="changeOptions(i, $event)"
        />
      </template>
    </div>
    <v-btn
      v-if="!['NOT', 'SUB-RULE'].includes(type) || children.length === 0"
      variant="outlined"
      prepend-icon="mdi-plus"
      size="small"
      class="logical-add"
      @click="emit('update', [...children, blankCondition()])"
    >
      {{ tr('addCondition') }}
    </v-btn>
  </div>
</template>
<script setup lang="ts">
import { scalarText, asMap, type Condition, type Mapping } from './model'
import RuleValue from './RuleValue.vue'
import { parameterChoices, normalizeOptions } from './ruleChoices'
import {
  isLogical,
  blankCondition,
  conditionTypes,
  leafParts,
  leafValue,
  switchCondition,
} from './logical'
import { useVisualText } from './text'
const props = withDefaults(
  defineProps<{ type: string; children: Condition[]; config: Mapping; depth?: number }>(),
  { depth: 0 },
)
const emit = defineEmits<{ update: [children: Condition[]] }>()
const tr = useVisualText()
function replace(i: number, c: Condition) {
  emit(
    'update',
    props.children.map((v, j) => (j === i ? c : v)),
  )
}
function remove(i: number) {
  emit(
    'update',
    props.children.filter((_, j) => j !== i),
  )
}
function changeType(i: number, type: string) {
  const c = props.children[i]
  if (!c || !type) return
  if (props.depth >= 64 && isLogical(type) && !isLogical(c.type)) return
  if (
    isLogical(c.type) &&
    !isLogical(type) &&
    c.children.length > 1 &&
    !confirm(tr('replaceCondition'))
  )
    return
  const next = switchCondition(c, type)
  if (
    type === 'RULE-SET' &&
    !Object.hasOwn(asMap(props.config['rule-providers']), leafParts(next).value)
  )
    next.value = ''
  replace(i, next)
}
function changeValue(i: number, value: unknown) {
  const c = props.children[i]
  if (c) {
    const v = scalarText(value)
    replace(i, leafValue(c, v, normalizeOptions(c.type, leafParts(c).options, props.config, v)))
  }
}
function changeOptions(i: number, value: string[]) {
  const c = props.children[i]
  if (c) {
    const p = leafParts(c)
    replace(
      i,
      leafValue(c, p.value, normalizeOptions(c.type, value, props.config, p.value, p.options)),
    )
  }
}
</script>
<style scoped>
.logical-conditions {
  display: grid;
  gap: 8px;
  min-width: 0;
}
.logical-condition {
  display: grid;
  gap: 8px;
  padding: 10px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  min-width: 0;
}
.logical-heading {
  display: flex;
  align-items: center;
  min-height: 22px;
}
.logical-add {
  justify-self: start;
}
.logical-condition :deep(.v-input) {
  min-width: 0;
}
</style>
