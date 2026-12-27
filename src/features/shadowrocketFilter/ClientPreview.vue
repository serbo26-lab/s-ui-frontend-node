<template>
  <p class="text-body-2 text-medium-emphasis mb-3">
    {{ t('srFilter.snapshot') }}
  </p>
  <div class="filter-picker d-flex align-center flex-wrap">
    <v-autocomplete
      v-model="client"
      :custom-filter="matchClient"
      data-testid="sr-filter-client"
      :label="t('srFilter.client')"
      :placeholder="t('srFilter.clientSearch')"
      :items="clients"
      :list-props="{ class: 'client-name-list' }"
      :disabled="disabled"
      clearable
      hide-details
      density="compact"
      variant="solo-filled"
    />
    <v-btn
      data-testid="sr-filter-refresh"
      variant="outlined"
      :prepend-icon="$vuetify.display.xs ? undefined : 'mdi-refresh'"
      :icon="$vuetify.display.xs"
      :size="$vuetify.display.xs ? 'small' : 'default'"
      :aria-label="t('actions.update')"
      :title="t('actions.update')"
      :disabled="disabled || !client || pending"
      @click="refresh()"
    >
      <v-icon
        v-if="$vuetify.display.xs"
        icon="mdi-refresh"
      />
      <template v-else>
        {{ t('actions.update') }}
      </template>
    </v-btn>
  </div>
  <v-progress-linear
    v-if="pending"
    indeterminate
    class="mt-4"
    :aria-label="t('srFilter.preview')"
  />
  <v-alert
    v-if="problem"
    variant="tonal"
    type="warning"
    class="mt-4"
    :text="t(problem)"
  />
  <template v-else-if="preview">
    <div
      class="filter-summary d-flex flex-wrap my-4"
      data-testid="sr-filter-summary"
      aria-live="polite"
    >
      <div
        v-for="name in metrics"
        :key="name"
        class="d-flex align-center"
      >
        <strong class="text-body-1">{{ preview[name] }}</strong>
        <span class="ms-2 text-body-2">{{ t('srFilter.' + name) }}</span>
      </div>
    </div>
    <v-alert
      v-if="preview.issues.includes('rules:filter.target')"
      class="mb-3"
      variant="tonal"
      density="compact"
      type="warning"
      data-testid="sr-filter-route-warning"
      :text="t('srFilter.target')"
    />
    <v-alert
      v-if="preview.issues.includes('filter:reapprove')"
      class="mb-3"
      variant="tonal"
      density="compact"
      type="warning"
      :text="t('sr.reapprove')"
    />
    <v-alert
      v-if="preview.issues.includes('personal:experimentalAWG')"
      class="mb-3"
      variant="tonal"
      density="compact"
      type="info"
      data-testid="sr-filter-personal-awg"
      :text="t('personalWG.experimentalAWG')"
    />
    <details
      v-if="issues.length"
      class="mb-3 text-body-2"
      data-testid="sr-filter-issues"
    >
      <summary class="cursor-pointer">
        {{ t('srFilter.reasons') }} · {{ issues.length }}
      </summary>
      <ul class="ps-5">
        <li
          v-for="(note, i) in issues"
          :key="i"
        >
          <bdi>{{ issue(note) }}</bdi>
        </li>
      </ul>
    </details>
    <div
      v-if="preview.sources.length"
      class="filter-picker d-flex align-center flex-wrap mb-3"
    >
      <v-select
        v-if="preview.sources.length > 1"
        v-model="provider"
        :items="preview.sources"
        item-value="source"
        :item-title="item => '#' + item.index"
        :label="t('srFilter.sourceFilter')"
        density="compact"
        hide-details
      />
      <v-btn
        v-if="selectedSource"
        v-tooltip:top="t('srFilter.remote')"
        size="small"
        variant="outlined"
        :data-testid="'sr-filter-inspect-' + selectedSource.index"
        :disabled="disabled || pending"
        @click="refresh(selectedSource.source)"
      >
        {{ t('srFilter.inspect') }} #{{ selectedSource.index }}
      </v-btn>
    </div>
  </template>
  <p
    v-if="preview?.candidates.some(c => c.rule.role === 'exit')"
    class="text-body-2 mb-3"
  >
    {{ t('srFilter.dependencies') }}
  </p>
  <div
    v-if="client && !problem"
    v-show="!!preview?.candidates.length"
    :aria-busy="pending"
    :class="{ 'opacity-50': pending }"
  >
    <PermitList
      :key="client"
      :candidates="preview?.candidates ?? []"
      :sources="preview?.sources"
      :allow="allow"
      :disabled="disabled || pending"
      @add="add"
    />
  </div>
  <p
    v-if="preview && !preview.candidates.length"
    class="text-body-2"
  >
    {{ t('srFilter.noResults') }}
  </p>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Data from '@/store/modules/data'
import { useLabels } from './labels'
import { usePreview, type RouteDraft } from './usePreview'
import { ruleId, type Permit } from './policy'
import PermitList from './PermitList.vue'

const props = defineProps<{ allow: Permit[]; policy: string; routes?: RouteDraft; disabled: boolean }>()
const emit = defineEmits<{ add: [Permit] }>()
const { t } = useI18n()
const { issue } = useLabels()
const data = Data()
const client = ref<number | null>(null)
const clients = computed(() => data.clients.filter(c => c.id).map(c => ({
  title: c.name, value: c.id, props: { subtitle: ['#' + c.id, c.group, c.remark].filter(Boolean).join(' · ') },
})))
function matchClient(title: string, query: string, item?: { raw: typeof clients.value[number] }) {
  return (title + ' ' + (item?.raw.props.subtitle ?? '')).toLowerCase().includes(query.trim().toLowerCase())
}

const metrics = ['count', 'excluded', 'deferred'] as const
const { preview, pending, problem, refresh } = usePreview(client, computed(() => props.policy),
  computed(() => !props.disabled), computed(() => props.routes))
const provider = ref<string>()
watch(client, () => { provider.value = undefined })
const selectedSource = computed(() => preview.value?.sources.find(s => s.source === provider.value))
watch(preview, result => {
  if (result && !selectedSource.value) provider.value = result.sources[0]?.source
})
const issues = computed(() => preview.value?.issues.filter(value => !['rules:filter.target', 'filter:reapprove', 'warp:chain', 'personal:experimentalAWG'].includes(value)) ?? [])

function add(rule: Permit) {
  const selected = preview.value?.candidates.find(c => ruleId(c.rule) === ruleId(rule))
  if (selected && !pending.value) emit('add', selected.rule)
}
</script>

<style scoped>
.filter-picker, .filter-summary { gap: 12px; }
.filter-picker > .v-input { flex: 1 1 13rem; min-width: 0; }
</style>
