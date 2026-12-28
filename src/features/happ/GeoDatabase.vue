<template>
  <v-row align="center">
    <v-col
      cols="12"
      md="7"
      class="d-flex align-center ga-2"
    >
      <v-select
        :model-value="choice"
        :items="options"
        :label="kind === 'geosite' ? 'GeoSite' : 'GeoIP'"
        density="compact"
        hide-details
        @update:model-value="choose"
      />
      <v-btn
        v-if="choice !== 'app' && choice !== 'custom'"
        :href="url"
        rel="noopener noreferrer"
        target="_blank"
        icon="mdi-download"
        size="small"
        variant="text"
        :aria-label="download"
        :title="download"
      />
    </v-col>
    <v-col
      v-if="choice === 'custom'"
      cols="12"
      class="order-md-last"
    >
      <v-text-field
        v-model.trim="url"
        density="compact"
        :label="kind + '.dat · HTTPS'"
        dir="ltr"
        :placeholder="$t('happ.app')"
        persistent-placeholder
        hide-details
        @update:model-value="custom = true"
      />
    </v-col>
    <v-col
      cols="12"
      md="5"
    >
      <v-file-input
        :key="url"
        density="compact"
        :label="$t('happ.categories') + ' · ' + tags.length"
        accept=".dat"
        :loading="loading"
        :error-messages="failed ? $t('happ.datError') : ''"
        hide-details="auto"
        @update:model-value="load"
      />
    </v-col>
  </v-row>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { geoSource, geoSources, geoTags, type GeoKind } from './geo'

const { kind } = defineProps<{ kind: GeoKind }>()
const url = defineModel<string>({ required: true })
const tags = defineModel<string[]>('tags', { required: true })
const { t } = useI18n()
const options = computed(() => [
  { title: t('happ.app'), value: 'app', url: '' },
  ...Object.entries(geoSources).map(([value, address]) => ({ title: value, value, url: address(kind) })),
  { title: t('happ.customUrl'), value: 'custom', url: '' },
])
const download = computed(() => `${t('a11y.download')} ${kind}.dat`)
const custom = ref(false)
const choice = computed(() => custom.value && !url.value ? 'custom' : geoSource(kind, url.value))
const loading = ref(false)
const failed = ref(false)
let revision = 0

function choose(value: string) {
  const selected = options.value.find(option => option.value === value)
  if (!selected || value === choice.value) return
  custom.value = value === 'custom'
  url.value = selected.url
}

// Changing the profile URL also invalidates a read still in flight.
watch(url, () => {
  revision++
  tags.value = []
  failed.value = false
  loading.value = false
})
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
