<template>
  <slot v-if="!rows.length" />
  <div
    v-else
    class="list-tools d-flex align-center flex-wrap mb-3"
  >
    <v-text-field
      v-model="query"
      :label="t('srFilter.search')"
      data-testid="sr-filter-search"
      prepend-inner-icon="mdi-magnify"
      hide-details
      density="compact"
      clearable
    />
    <v-btn
      data-testid="sr-filter-more"
      prepend-icon="mdi-filter-variant"
      variant="outlined"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      {{ t('srFilter.filters') }}<template v-if="selected">
        · {{ selected }}
      </template>
    </v-btn>
    <v-pagination
      v-if="pages > 1"
      v-model="page"
      data-testid="sr-filter-page"
      :total-visible="5"
      density="compact"
      :length="pages"
    />
    <slot />
  </div>
  <v-row
    v-if="expanded && rows.length"
    class="mb-3"
  >
    <v-col
      v-for="field in fields"
      :key="field.key"
      cols="6"
      md
    >
      <v-select
        v-model="selection[field.key]"
        :data-testid="'sr-filter-' + field.key"
        :label="field.label"
        :items="field.items"
        clearable
        density="compact"
        hide-details
      />
    </v-col>
  </v-row>
  <PermitRows
    v-if="matches.length"
    :rows="matches.slice((page - 1) * size, page * size)"
    :preview="!!candidates"
    :allow="allow"
    :disabled="disabled"
    :data-testid="candidates ? 'sr-filter-candidates' : 'sr-filter-allow'"
    @add="$emit('add', $event)"
    @remove="$emit('remove', $event)"
  />
  <p
    v-else-if="rows.length"
    class="text-body-2"
  >
    {{ t('srFilter.noResults') }}
  </p>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import PermitRows from './PermitRows.vue'
import { useLabels } from './labels'
import type { Candidate, Permit, Preview } from './policy'

const props = defineProps<{ candidates?: Candidate[]; allow: Permit[]; disabled: boolean; sources?: Preview['sources'] }>()
defineEmits<{ add: [Permit]; remove: [Permit] }>()
const { t } = useI18n()
const { source, tls, role } = useLabels()
const query = ref<string | null>('')
const expanded = ref(false)
const keys = ['source', 'protocol', 'transport', 'tls', 'role'] as const
const selection = ref<Partial<Record<typeof keys[number], string | null>>>({})
const selected = computed(() => keys.filter(key => selection.value[key]).length)
const rows = computed<{ rule: Permit; candidate?: Candidate }[]>(() =>
  props.candidates?.map(candidate => ({ rule: candidate.rule, candidate })) ?? props.allow.map(rule => ({ rule })))

const sources = computed(() => {
  const indexes = new Map<string, number>()
  for (const item of props.sources ?? []) indexes.set(item.source, item.index)
  const labels = new Map<string, string>()
  const counts = new Map<string, number>()
  for (const { rule, candidate } of rows.value) {
    if (labels.has(rule.source)) continue
    const index = indexes.get(rule.source)
    const name = source(rule.source, candidate?.personalId) + (index === undefined ? '' : ' #' + index.toString())
    labels.set(rule.source, name)
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  for (const [value, name] of labels) {
    if ((counts.get(name) ?? 0) > 1) labels.set(value, name + ' · ' + value.split('.').slice(1).join('.').slice(0, 8))
  }
  return labels
})
function title(key: typeof keys[number], value: string) {
  if (key === 'source') return sources.value.get(value)
  if (key === 'tls') return tls(value)
  if (key === 'role') return t('srFilter.' + value)
  return value.toUpperCase()
}
const fields = computed(() => keys.map(key => {
  const labelKey = key === 'source' ? 'sourceFilter' : key
  return {
    key,
    label: key === 'tls' ? 'TLS' : t('srFilter.' + labelKey),
    items: [...new Set(rows.value.map(c => c.rule[key]))].map(value => ({ value, title: title(key, value) })),
  }
}))
const matches = computed(() => {
  const search = query.value?.trim().toLowerCase()
  if (!search && !selected.value) return rows.value
  const words = search?.split(/\s+/u)
  return rows.value.filter(({ rule: p, candidate }) => {
    if (keys.some(key => selection.value[key] && p[key] !== selection.value[key])) return false
    if (!words) return true
    const text = [sources.value.get(p.source), p.source, p.endpoint, p.protocol, p.transport, p.tls, tls(p.tls), role(p),
      p.signature.slice(0, 12), candidate?.sni].join(' ').toLowerCase()
    return words.every(w => text.includes(w))
  })
})
const size = 10
const page = ref(1)
const pages = computed(() => Math.ceil(matches.value.length / size))
watch([query, selection], () => { page.value = 1 }, { deep: true })
watch(pages, n => {
  // A refresh temporarily clears the candidates while the request is pending.
  if (n && page.value > n) page.value = n
})
</script>

<style scoped>
.list-tools { gap: 8px; }
.list-tools .v-text-field { flex: 1 1 11rem; min-width: 0; }
</style>
