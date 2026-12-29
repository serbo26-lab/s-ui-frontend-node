<template>
  <v-col
    cols="12"
    md="6"
  >
    <v-select
      :model-value="choice"
      :items="options"
      :label="kind === 'geosite' ? 'GeoSite' : 'GeoIP'"
      density="compact"
      hide-details
      :loading="choice !== 'custom' && loading"
      @update:model-value="choose"
    />
    <template v-if="choice === 'custom'">
      <v-text-field
        v-model.trim="url"
        class="mt-2"
        density="compact"
        :label="kind + '.dat · HTTPS'"
        dir="ltr"
        :placeholder="$t('happ.app')"
        persistent-placeholder
        hide-details
        @update:model-value="custom = true"
      />
      <v-file-input
        :key="url"
        class="mt-2"
        density="compact"
        :label="$t('happ.categories') + ' · ' + tags.length"
        accept=".dat"
        :loading="loading"
        :error-messages="failed ? $t('happ.datError') : ''"
        hide-details="auto"
        @update:model-value="load"
      />
    </template>
    <div
      v-else
      class="d-flex align-center ga-2 mt-1 text-caption text-medium-emphasis"
      role="status"
    >
      <span v-if="loading">{{ $t('loading') }}</span>
      <span v-else-if="failed">{{ $t('happ.offline') }}</span>
      <span v-else>
        {{ $t('happ.count', { count: tags.length }) }}
        <template v-if="stale"> · {{ $t('happ.cached') }}</template>
      </span>
      <v-btn
        v-if="failed || stale"
        density="compact"
        icon="mdi-refresh"
        variant="text"
        :title="$t('actions.update')"
        :aria-label="$t('actions.update')"
        @click="retry++"
      />
    </div>
  </v-col>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { geoSource, geoSources, geoTags, type GeoKind } from './geo'
import { categorySuggestions } from './suggestions'

const { kind } = defineProps<{ kind: GeoKind }>()
const url = defineModel<string>({ required: true })
const tags = defineModel<string[]>('tags', { required: true })
const { t } = useI18n()
const options = computed(() => [
  { title: t('happ.app'), value: 'app', url: '' },
  ...Object.entries(geoSources).map(([value, address]) => ({ title: value, value, url: address(kind) })),
  { title: t('happ.customUrl'), value: 'custom', url: '' },
])
const custom = ref(false)
const choice = computed(() => custom.value && !url.value ? 'custom' : geoSource(kind, url.value))
const loading = ref(false)
const failed = ref(false)
const stale = ref(false)
const retry = ref(0)
let revision = 0

function choose(value: string) {
  const selected = options.value.find(option => option.value === value)
  if (!selected || value === choice.value) return
  custom.value = value === 'custom'
  url.value = selected.url
}

// A custom URL is never requested here. Happ's default uses Loyalsoldier
// suggestions without adding either URL to the profile.
const provider = computed(() => choice.value === 'app' ? 'Loyalsoldier' : choice.value)
const customUrl = computed(() => choice.value === 'custom' ? url.value : '')
watch([provider, customUrl, retry], async ([source], _, onCleanup) => {
  const current = ++revision
  tags.value = []
  failed.value = false
  stale.value = false
  loading.value = source !== 'custom'
  if (source === 'custom') return
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)
  onCleanup(() => {
    revision++
    clearTimeout(timer)
    controller.abort()
  })
  const result = await categorySuggestions(source, kind, controller.signal)
  clearTimeout(timer)
  if (revision !== current) return
  tags.value = result.tags
  stale.value = result.stale
  failed.value = !result.tags.length
  loading.value = false
}, { immediate: true })

async function load(file: File | File[] | null) {
  const selected = Array.isArray(file) ? file[0] : file
  const current = ++revision
  tags.value = []
  failed.value = false
  loading.value = !!selected
  if (!selected) return
  try {
    const other = kind === 'geosite' ? 'geoip' : 'geosite'
    if (selected.name.toLowerCase().endsWith(other + '.dat')) throw new Error('kind')
    const list = await geoTags(selected, kind)
    if (current === revision) tags.value = list
  } catch {
    if (current === revision) failed.value = true
  } finally {
    if (current === revision) loading.value = false
  }
}
</script>
