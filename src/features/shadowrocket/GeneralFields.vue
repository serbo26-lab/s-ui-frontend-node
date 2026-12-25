<template>
  <div
    v-for="(keys, category) in generalFields"
    :key="category"
    class="mb-5"
  >
    <h3 class="text-subtitle-1 font-weight-medium mb-2">
      {{ tr(category) }}
    </h3>
    <div class="general-options">
      <div
        v-for="item in entries(keys)"
        :key="item.key + '-' + item.line?.index"
        class="general-option"
      >
        <label
          :for="inputId + item.key + item.line?.index"
          dir="ltr"
          class="text-caption font-weight-medium"
        >{{ item.key }} <span v-if="item.line"> · {{ tr('line') }} {{ item.line.index + 1 }}</span></label>
        <v-select
          v-if="choices(item.key)"
          :id="inputId + item.key + item.line?.index"
          :items="choices(item.key)"
          :model-value="item.line?.entry?.value ?? null"
          :placeholder="tr('notSet')"
          clearable
          persistent-placeholder
          density="compact"
          hide-details
          @update:model-value="set(item, $event)"
        />
        <v-text-field
          v-else
          :id="inputId + item.key + item.line?.index"
          :model-value="item.line?.entry?.value ?? ''"
          :placeholder="item.key === 'update-url' ? updateURL : $t('commaSeparated')"
          :data-testid="'sr-field-' + item.key"
          density="compact"
          hide-details
          dir="ltr"
          autocomplete="off"
          clearable
          @change="set(item, $event.target.value)"
          @click:clear="set(item, null)"
        />
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, useId } from 'vue'
import {
  changeLine, formatEntry, generalFields, insertLines, removeLine, rows,
  toggles, udpKey, type Document, type Line,
} from './document'
import { useText } from './text'

const props = defineProps<{ doc: Document; updateURL: string }>()
const emit = defineEmits<{ change: [value: string] }>()
const tr = useText()
const inputId = useId()
const general = computed(() => rows(props.doc, 'general'))
interface Field { key: string; line?: Line }

function entries(keys: string[]): Field[] {
  return keys.flatMap(key => {
    const matches = general.value.filter(l => l.entry?.key.toLowerCase() === key)
    return matches.length ? matches.map(line => ({ key, line })) : [{ key }]
  })
}

function choices(key: string) {
  if (toggles.has(key)) return ['true', 'false']
  if (key === udpKey) return ['DIRECT', 'REJECT']
}

function set({ key, line }: Field, input: string | null) {
  const value = input?.trim()
  const doc = props.doc
  if (!value) {
    if (line) emit('change', removeLine(doc, line.index))
    return
  }
  const body = formatEntry(line?.entry?.key ?? key, value, line)
  emit('change', line ? changeLine(doc, line.index, body) : insertLines(doc, 'General', [body]))
}
</script>
<style scoped>
.general-options {display:grid; grid-template-columns:repeat(auto-fit, minmax(min(310px, 100%), 1fr)); gap:12px}
.general-option {min-width:0}
.general-option label {display:block; overflow-wrap:anywhere; margin-block-end:3px}
</style>
