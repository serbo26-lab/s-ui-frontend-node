<template>
  <div class="other-sections">
    <p class="text-body-2">
      {{ tr('rawSections') }}
    </p>
    <div class="other-actions">
      <v-select
        v-model="selected"
        :items="sections"
        :label="tr('sections')"
        density="compact"
        hide-details
        clearable
      />
      <v-btn
        variant="outlined"
        prepend-icon="mdi-plus"
        data-testid="sr-new-section"
        @click="creating = true"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </div>
    <template v-if="header">
      <v-btn
        variant="text"
        prepend-icon="mdi-code-tags"
        class="justify-self-start"
        @click="emit('jump', header.index)"
      >
        {{ tr('line') }} {{ header.index + 1 }}
      </v-btn>
      <v-textarea
        dir="ltr"
        :label="header.header"
        :model-value="normalize(body)"
        spellcheck="false"
        autocomplete="off"
        hide-details
        data-testid="sr-section-body"
        rows="10"
        @update:model-value="update"
      />
    </template>
    <span v-else-if="!sections.length">{{ $t('noData') }}</span>
    <div
      v-if="creating"
      class="other-actions"
    >
      <v-combobox
        v-model="name"
        dir="ltr"
        :items="['Host', 'URL Rewrite', 'Header Rewrite', 'Body Rewrite', 'Map Local']"
        :label="tr('sectionName')"
        density="compact"
        hide-details
      />
      <v-btn
        variant="tonal"
        :disabled="!valid"
        @click="add"
      >
        {{ $t('actions.apply') }}
      </v-btn>
      <v-btn @click="creating = false">
        {{ tr('cancel') }}
      </v-btn>
    </div>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { insertLines, normalize, reconcile, replaceSection, sectionBody, type Document } from './document'
import { useText } from './text'

const props = defineProps<{ doc: Document }>()
const emit = defineEmits<{ change: [value: string]; jump: [index: number] }>()
const tr = useText()
const headers = computed(() => props.doc.lines.filter(l =>
  l.header && !['general', 'proxy group', 'rule'].includes(l.section)))
const sections = computed(() => headers.value.map(l => ({
  title: (l.index + 1) + ' · [' + l.header + ']', value: l.index,
})))
const selected = ref<number | null>(headers.value[0]?.index ?? null)
const header = computed(() => headers.value.find(l => l.index === selected.value))
const body = computed(() => header.value ? sectionBody(props.doc, header.value.index) : '')
const creating = ref(false)
const name = ref('Host')
const valid = computed(() => {
  const next = name.value?.trim()
  return next && !/[[\]\r\n]/.test(next) && !props.doc.lines.some(l => l.section === next.toLowerCase())
})

watch(headers, list => {
  if (!header.value) selected.value = list[0]?.index ?? null
})

function update(value: string) {
  if (header.value) emit('change', replaceSection(props.doc, header.value.index, reconcile(body.value, value)))
}

function add() {
  if (!valid.value) return
  const doc = props.doc
  selected.value = doc.lines.length
  emit('change', insertLines(doc, name.value.trim(), []))
  creating.value = false
}
</script>
<style scoped>
.other-sections {display:grid; grid-template-columns:minmax(0, 1fr); gap:12px}
.other-actions {display:flex; align-items:center; flex-wrap:wrap; gap:8px}
.other-actions .v-input {flex:1 1 230px; min-width:0}
.other-sections :deep(textarea) {font-family:monospace}
</style>
