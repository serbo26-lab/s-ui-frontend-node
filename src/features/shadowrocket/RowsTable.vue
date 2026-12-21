<template>
  <div class="filter-row mb-3">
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
  <p class="text-body-2 text-medium-emphasis">
    {{ rules ? tr('firstMatch') : tr('proxy') }}
  </p>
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
        <th scope="col">
          {{ tr('line') }}
        </th>
        <th scope="col">
          {{ rules ? $t('objects.rule') : tr('groups') }}
        </th>
        <th scope="col">
          {{ $t('actions.action') }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="{ line, position } in visible"
        :key="line.index"
      >
        <td>
          <v-btn
            size="small"
            variant="text"
            class="line-number"
            :aria-label="tr('line') + ' ' + (line.index + 1)"
            :title="tr('text')"
            @click="emit('jump', line.index)"
          >
            {{ line.index + 1 }}
          </v-btn>
        </td>
        <td>
          <div
            class="entry-text"
            dir="ltr"
          >
            <template v-if="line.rule">
              <strong>{{ line.rule.type }}</strong>
              <span>{{ line.rule.value }}</span>
              <span class="text-primary">{{ line.rule.target }}</span>
              <small>{{ line.rule.flags.join(', ') }}</small>
            </template>
            <template v-else-if="line.group">
              <strong>{{ line.group.name }}</strong>
              <span>{{ line.group.type }}</span>
              <span class="text-primary">{{ line.group.members.join(', ') }}</span>
              <small>{{ line.group.options.join(', ') }}</small>
            </template>
            <template v-else>
              {{ line.content }}
            </template>
          </div>
        </td>
        <td>
          <div class="entry-actions">
            <v-btn
              v-for="action in actions(line, position)"
              :key="action.icon"
              :icon="action.icon"
              :title="action.label"
              :aria-label="action.label + ' ' + (line.index + 1)"
              :data-testid="action.id + '-' + (line.index + 1)"
              :disabled="action.disabled"
              size="small"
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

const props = defineProps<{ doc: Document; rules: boolean }>()
const emit = defineEmits<{
  change: [value: string]
  jump: [index: number]
  edit: [edit: Edit]
  remove: [index: number]
}>()
const tr = useText()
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
    { icon: 'mdi-arrow-up', id: 'sr-up', label: t('actions.moveUp'), disabled: !position, run: () => swap(-1) },
    { icon: 'mdi-arrow-down', id: 'sr-down', label: t('actions.moveDown'),
      disabled: position === items.value.length - 1, run: () => swap(1) },
    { icon: 'mdi-delete-outline', id: 'sr-remove', label: t('actions.del'), disabled: false, run: () => emit('remove', index) },
  ]
  if (props.rules) result.unshift(
    { icon: 'mdi-plus', id: 'sr-before', label: tr('before'), disabled: false, run: () => emit('edit', { mode: 'rule', before: index }) },
    { icon: 'mdi-content-copy', id: 'sr-clone', label: t('actions.clone'), disabled: false,
      run: () => emit('change', insertLines(props.doc, 'Rule', [line.raw], index + 1)) },
  )
  if (line.rule || line.group) {
    result.unshift({ icon: 'mdi-pencil-outline', id: props.rules ? 'sr-rule-edit' : 'sr-group-edit',
      label: t('actions.edit'), disabled: false, run: () => emit('edit', { mode: props.rules ? 'rule' : 'group', index }) })
  }
  return result
}
</script>
<style scoped>
.filter-row {display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 0.6fr) auto; gap:12px}
.entry-text, .entry-actions {display:flex; align-items:center; flex-wrap:wrap}
.entry-actions {justify-content:flex-end}
.entry-text {gap:3px 12px; overflow-wrap:anywhere; font-size:14px; padding-block:8px}
.entry-text span:empty, .entry-text small:empty {display:none}
.entries {max-height:44vh; overflow:auto}
.entries :deep(table) {table-layout:fixed}
.entries th:first-child {width:5.5em}
.entries th:last-child {width:264px; text-align:end}
.line-number {min-width:0; padding-inline:4px}
@media (max-width:780px) {
  .filter-row {grid-template-columns: minmax(0, 1fr)}
  .entries thead {display:none}
  .entries tr {display:grid; grid-template-columns: 3.5rem minmax(0, 1fr); align-items:center; border-bottom:1px solid rgba(var(--v-border-color),var(--v-border-opacity))}
  .entries tr td {height:auto !important; border:0 !important; padding: 3px !important}
  .entries tr td:last-child {grid-column:1 / -1}
}
</style>
