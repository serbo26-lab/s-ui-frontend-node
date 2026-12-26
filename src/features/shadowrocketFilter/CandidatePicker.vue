<template>
  <v-row class="mb-3">
    <v-col
      cols="12"
      md="4"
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
    </v-col>
    <v-col
      v-for="field in fields"
      :key="field.key"
      cols="6"
      md="4"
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
    :candidates="matches"
    :allow="allow"
    :disabled="disabled"
    data-testid="sr-filter-candidates"
    @add="$emit('add', $event)"
  />
  <p
    v-else
    class="text-body-2"
  >
    {{ t('srFilter.noResults') }}
  </p>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PermitRows from './PermitRows.vue'
import { useLabels } from './labels'
import type { Candidate, Permit } from './policy'

const props = defineProps<{ candidates: Candidate[]; allow: Permit[]; disabled: boolean; sources?: { source: string; index: number }[] }>()
defineEmits<{ add: [Permit] }>()
const { t } = useI18n()
const { source, tls, role } = useLabels()
const query = ref('')
const keys = ['source', 'protocol', 'transport', 'tls', 'role'] as const
const selection = ref<Partial<Record<typeof keys[number], string | null>>>({})
function title(key: typeof keys[number], value: string) {
  if (key === 'source') {
    const personalId = props.candidates.find(c => c.rule.source === value)?.personalId
    if (personalId) return source(value, personalId)
    const index = props.sources?.find(item => item.source === value)?.index
    if (index !== undefined) return source(value) + ' #' + index
    const peers = [...new Set(props.candidates.map(c => c.rule.source))].filter(id => source(id) === source(value))
    return peers.length > 1 ? source(value) + ' #' + (peers.indexOf(value) + 1) : source(value)
  }
  if (key === 'tls') return tls(value)
  if (key === 'role') return t('srFilter.' + value)
  return value.toUpperCase()
}
const fields = computed(() => keys.map(key => {
  const labelKey = key === 'source' ? 'sourceFilter' : key
  return {
    key,
    label: key === 'tls' ? 'TLS' : t('srFilter.' + labelKey),
    items: [...new Set(props.candidates.map(c => c.rule[key]))].map(value => ({ value, title: title(key, value) })),
  }
}))
const matches = computed(() => {
  const words = query.value?.trim().toLowerCase().split(/\s+/u) ?? []
  return props.candidates.filter(({ rule: p, sni, personalId }) => {
    if (keys.some(key => selection.value[key] && p[key] !== selection.value[key])) return false
    const text = [source(p.source, personalId), p.source, p.endpoint, p.protocol, p.transport, p.tls, tls(p.tls), role(p),
      p.signature.slice(0, 12), sni].join(' ').toLowerCase()
    return words.every(w => text.includes(w))
  })
})
</script>
