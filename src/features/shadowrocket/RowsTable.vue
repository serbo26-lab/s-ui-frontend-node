<template>
  <div
    class="filter-row mb-3"
    :class="{ 'group-filter': !rules }"
  >
    <v-text-field
      v-model="query"
      :label="tr('search')"
      density="compact"
      hide-details
      prepend-inner-icon="mdi-magnify"
      clearable
    />
    <v-select
      v-if="rules"
      v-model="filter"
      :items="kinds"
      :label="$t('type')"
      density="compact"
      hide-details
      clearable
    />
    <div class="d-flex flex-wrap ga-2 align-center">
      <v-btn
        variant="outlined"
        prepend-icon="mdi-plus"
        data-testid="sr-add"
        @click="emit('edit', { mode: rules ? 'rule' : 'group' })"
      >
        {{ $t('actions.add') }}
      </v-btn>
      <v-btn
        v-if="rules"
        variant="outlined"
        data-testid="sr-add-bulk"
        @click="emit('edit', { mode: 'bulk' })"
      >
        {{ $t('actions.addbulk') }}
      </v-btn>
    </div>
  </div>
  <output class="text-caption">
    {{ filtered.length ? filtered.length + ' / ' + items.length : $t('noData') }}
  </output>
  <v-table
    v-if="filtered.length"
    density="compact"
    class="entries"
  >
    <thead>
      <tr>
        <th
          scope="col"
          class="line-column"
          :aria-label="tr('line')"
        >
          #
        </th>
        <th scope="col">
          {{ rules ? $t('type') : tr('name') }}
        </th>
        <th scope="col">
          {{ rules ? nativeText('condition') : $t('type') }}
        </th>
        <th scope="col">
          {{ rules ? nativeText('target') : tr('members') }}
        </th>
        <th
          scope="col"
          class="actions-column"
        >
          {{ tr('actions') }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="{ line, position } in visible"
        :key="line.index"
      >
        <td class="line-column">
          <v-btn
            size="x-small"
            variant="text"
            class="line-number"
            :aria-label="tr('line') + ' ' + (line.index + 1)"
            :title="tr('line') + ' ' + (line.index + 1)"
            @click="emit('jump', line.index)"
          >
            {{ position + 1 }}
          </v-btn>
        </td>
        <template v-if="line.rule">
          <td
            class="text-body-2 entry-type"
            dir="ltr"
          >
            {{ line.rule.type }}
          </td>
          <td
            class="entry-value"
            dir="ltr"
          >
            {{ line.rule.value || '—' }}
            <div
              v-if="line.rule.flags.length"
              class="text-caption text-medium-emphasis"
            >
              {{ line.rule.flags.join(', ') }}
            </div>
          </td>
          <td
            class="entry-value"
            dir="ltr"
          >
            {{ line.rule.target }}
          </td>
        </template>
        <template v-else-if="line.group">
          <td
            class="entry-value"
            dir="ltr"
          >
            {{ line.group.name }}
          </td>
          <td
            class="text-body-2 entry-type"
            dir="ltr"
          >
            {{ line.group.type }}
          </td>
          <td
            class="entry-value"
            dir="ltr"
          >
            {{ line.group.members.join(', ') }}
            <div
              v-if="line.group.options.length"
              class="text-caption text-medium-emphasis"
            >
              {{ line.group.options.join(', ') }}
            </div>
          </td>
        </template>
        <td
          v-else
          colspan="3"
          class="entry-value"
          dir="ltr"
        >
          {{ line.content }}
        </td>
        <td class="actions-column">
          <div class="entry-actions">
            <v-btn
              v-for="action in actions(line, position)"
              :key="action.icon"
              :icon="action.icon"
              :title="action.label"
              :aria-label="action.label + ' ' + (line.index + 1)"
              :data-testid="action.id + '-' + (line.index + 1)"
              :disabled="action.disabled"
              size="x-small"
              variant="text"
              @click="action.run"
            />
          </div>
        </td>
      </tr>
    </tbody>
  </v-table>
  <v-pagination
    v-if="pages > 1"
    v-model="page"
    density="compact"
    :length="pages"
    :total-visible="5"
  />
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { type Document, type Line, insertLines, rows, swapLines } from './document'
import { type Edit } from './edit'
import { useText } from './text'
import { useVisualText } from '@/features/clashVisual/text'

const props = defineProps<{ doc: Document; rules: boolean }>()
const emit = defineEmits<{
  change: [value: string]
  jump: [index: number]
  edit: [edit: Edit]
  remove: [index: number]
}>()
const tr = useText()
const nativeText = useVisualText()
const { t } = useI18n()
const query = ref('')
const filter = ref<string | null>(null)
const page = ref(1)
const pageSize = 25
const items = computed(() => rows(props.doc, props.rules ? 'rule' : 'proxy group'))
const kinds = computed(() => [...new Set(items.value.flatMap(l => l.rule?.type ?? []))])
const filtered = computed(() => {
  const keyword = query.value?.trim().toLowerCase()
  return items.value.map((line, position) => ({ line, position })).filter(({ line }) =>
    (!keyword || line.raw.toLowerCase().includes(keyword)) &&
    (!filter.value || line.rule?.type === filter.value),
  )
})
const pages = computed(() => Math.ceil(filtered.value.length / pageSize))
const visible = computed(() => filtered.value.slice((page.value - 1) * pageSize, page.value * pageSize))
watch([query, filter], () => page.value = 1)
watch(pages, n => page.value = Math.max(1, Math.min(n, page.value)))

function actions(line: Line, position: number) {
  const index = line.index
  const swap = (delta: number) => emit('change', swapLines(props.doc, index, items.value[position + delta].index))
  const result = [
    { icon: 'mdi-chevron-up', id: 'sr-up', label: t('actions.moveUp'), disabled: !position, run: () => swap(-1) },
    { icon: 'mdi-chevron-down', id: 'sr-down', label: t('actions.moveDown'),
      disabled: position === items.value.length - 1, run: () => swap(1) },
    { icon: 'mdi-delete-outline', id: 'sr-remove', label: t('actions.del'), disabled: false, run: () => emit('remove', index) },
  ]
  if (props.rules) result.splice(2, 0,
    { icon: 'mdi-plus', id: 'sr-before', label: tr('before'), disabled: false, run: () => emit('edit', { mode: 'rule', before: index }) },
    { icon: 'mdi-content-copy', id: 'sr-clone', label: t('actions.clone'), disabled: false,
      run: () => emit('change', insertLines(props.doc, 'Rule', [line.raw], index + 1)) },
  )
  if (line.rule || line.group) {
    result.splice(2, 0, { icon: 'mdi-pencil-outline', id: props.rules ? 'sr-rule-edit' : 'sr-group-edit',
      label: t('actions.edit'), disabled: false, run: () => emit('edit', { mode: props.rules ? 'rule' : 'group', index }) })
  }
  return result
}
</script>
<style scoped>
.filter-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 0.6fr) auto;
  gap: 12px;
}
.group-filter { grid-template-columns: minmax(0, 1fr) auto; }
.entry-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}
.entry-value {
  overflow-wrap: anywhere;
  white-space: normal;
}
.entry-type {
  white-space: nowrap;
}
.entries { overflow: auto; }
.entries :deep(th) { white-space: nowrap; }
.line-column { width: 65px; }
.actions-column { width: 236px; }
.line-number { min-width: 0; padding-inline: 4px; }
@media (max-width: 780px) {
  .filter-row, .group-filter { grid-template-columns: minmax(0, 1fr); }
  .entries :deep(table) { table-layout: fixed; }
  .entries thead { display: none; }
  .entries tr {
    display: grid;
    grid-template-columns: 2.25rem minmax(0, 1fr) minmax(0, 0.75fr);
    align-items: center;
    border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  }
  .entries tr td {
    width: auto;
    min-width: 0;
    height: auto !important;
    padding: 4px !important;
    border: 0 !important;
  }
  .entries tr td:first-child { grid-row: 1 / span 2; }
  .entries tr td:nth-child(2) { grid-column: 2 / -1; white-space: normal; font-weight: 500; }
  .entries tr td:nth-child(3) { grid-column: 2; }
  .entries tr td:nth-child(4) { grid-column: 3; }
  .entries tr td:last-child { grid-column: 1 / -1; }
  .entry-actions { justify-content: flex-end; }
}
</style>
