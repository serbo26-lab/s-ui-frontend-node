<template>
  <v-card>
    <v-row align="center">
      <v-col
        cols="12"
        md="6"
      >
        <v-switch
          :model-value="saved?.enabled ?? false"
          :disabled="disabled || !saved"
          :label="$t('happ.publish')"
          color="primary"
          hide-details
          @update:model-value="toggle"
        />
        <div class="text-body-2 text-medium-emphasis text-break">
          <template v-if="saved">
            <bdi>{{ saved.profile.Name }}</bdi>
            <div class="text-caption">
              <bdi>{{ geoOrigin(saved.profile) }}</bdi>
            </div>
          </template>
          <template v-else>
            {{ $t('happ.empty') }}
          </template>
        </div>
      </v-col>
      <v-col
        cols="12"
        md="6"
      >
        <v-card-actions class="flex-wrap justify-end">
          <v-btn
            variant="outlined"
            prepend-icon="mdi-tune-variant"
            :disabled="disabled"
            @click="open('rules')"
          >
            {{ $t('happ.builder') }}
          </v-btn>
          <v-btn
            variant="outlined"
            :disabled="disabled"
            @click="open('json')"
          >
            {{ $t('editor') }}
          </v-btn>
        </v-card-actions>
      </v-col>
    </v-row>
    <v-alert
      v-if="model && !saved"
      type="warning"
      variant="tonal"
      :text="$t('happ.invalid')"
    />
    <v-alert
      v-if="saved?.enabled && !available"
      type="warning"
      variant="tonal"
      :text="$t('happ.unavailable')"
    />
  </v-card>
  <v-dialog
    v-model="visible"
    width="1200"
    scrollable
    persistent
    :fullscreen="$vuetify.display.xs"
  >
    <v-card
      class="rounded-lg"
      @keydown.esc.stop="close"
    >
      <v-card-title class="d-flex align-center">
        {{ $t('happ.builder') }} — Happ
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="$t('actions.close')"
          @click="close"
        />
      </v-card-title>
      <v-divider />
      <v-card-text class="happ-body">
        <div class="d-flex align-center flex-wrap ga-2 mb-3">
          <v-tabs
            class="happ-tabs"
            density="compact"
            :model-value="tab"
            color="primary"
            :show-arrows="!$vuetify.display.xs"
            @update:model-value="select"
          >
            <v-tab
              v-for="name in tabs"
              :key="name"
              :value="name"
              :aria-label="tabLabel(name)"
            >
              {{ name === geoTab && $vuetify.display.xs ? 'Geo' : tabLabel(name) }}
            </v-tab>
          </v-tabs>
          <v-spacer />
          <label
            for="happ-profile-file"
            class="d-sr-only"
          >{{ $t('happ.import') }}</label>
          <input
            id="happ-profile-file"
            ref="fileInput"
            type="file"
            accept=".json,.txt"
            hidden
            @change="loadFile"
          >
          <v-btn
            variant="outlined"
            prepend-icon="mdi-upload-outline"
            size="small"
            @click="fileInput?.click()"
          >
            {{ $t('happ.import') }}
          </v-btn>
        </div>
        <v-alert
          v-if="failed"
          density="compact"
          class="mb-3"
          type="error"
          variant="tonal"
          :text="$t('happ.invalid')"
        />
        <v-alert
          v-if="missing.length && (tab === 'rules' || tab === geoTab)"
          class="mb-3 text-break"
          type="warning"
          density="compact"
          variant="tonal"
        >
          {{ $t('happ.missing') }}
          <bdi>{{ missing.join(', ') }}</bdi>
        </v-alert>
        <template v-if="tab === 'rules'">
          <v-row>
            <v-col
              cols="12"
              md="4"
            >
              <v-text-field
                v-model="profile.Name"
                density="compact"
                :label="$t('happ.name')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              md="3"
            >
              <v-select
                v-model="profile.GlobalProxy"
                density="compact"
                :items="defaults"
                :label="$t('happ.default')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              md="5"
            >
              <v-select
                v-model="profile.RouteOrder"
                density="compact"
                class="happ-order"
                :items="priorities"
                :label="$t('happ.order')"
                hide-details
              />
            </v-col>
          </v-row>
          <p class="text-body-2 text-medium-emphasis mt-4">
            {{ $t('happ.hint') }}
          </p>
          <div
            v-for="action in actions"
            :key="action"
            class="mt-4"
          >
            <h3 class="text-subtitle-2 mb-2">
              {{ $t('happ.' + action) }}
            </h3>
            <v-row>
              <v-col
                v-for="(key,index) in lists[action]"
                :key="key"
                cols="12"
                md="6"
              >
                <v-combobox
                  density="compact"
                  :model-value="profile[key]"
                  :label="$t(index ? 'happ.ips' : 'happ.sites')"
                  :placeholder="index ? 'IP / CIDR / geoip:…' : 'domain:… / geosite:…'"
                  :items="index ? tags.geoip : tags.geosite"
                  :delimiters="[',',' ',';']"
                  :error="profile[key].some(value => !validEntry(value, !index))"
                  multiple
                  chips
                  closable-chips
                  hide-selected
                  hide-details
                  hide-no-data
                  dir="ltr"
                  @update:model-value="profile[key] = cleanList($event)"
                  @paste="paste($event, key)"
                />
              </v-col>
            </v-row>
          </div>
        </template>
        <template v-else-if="tab === 'DNS'">
          <v-row align="center">
            <v-col
              cols="12"
              sm="6"
            >
              <v-select
                v-model="profile.DomainStrategy"
                density="compact"
                label="DomainStrategy"
                :items="strategies"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
            >
              <v-switch
                v-model="profile.FakeDNS"
                density="compact"
                label="FakeDNS"
                color="primary"
                true-value="true"
                false-value="false"
                hide-details
              />
            </v-col>
          </v-row>
          <div
            v-for="family in resolvers"
            :key="family"
            class="mt-4"
          >
            <h3 class="text-subtitle-2 mb-2">
              {{ $t('happ.' + family) }}
            </h3>
            <v-row>
              <v-col
                cols="12"
                md="3"
              >
                <v-select
                  density="compact"
                  :model-value="profile[`${family}DNSType`]"
                  :items="dnsTypes"
                  :label="$t('happ.type')"
                  hide-details
                  @update:model-value="setDNS(family, $event)"
                />
              </v-col>
              <v-col
                v-if="profile[`${family}DNSType`]"
                cols="12"
                md="4"
              >
                <v-text-field
                  v-model.trim="profile[`${family}DNSIP`]"
                  density="compact"
                  label="IP"
                  dir="ltr"
                  hide-details
                />
              </v-col>
              <v-col
                v-if="profile[`${family}DNSType`] === 'DoH'"
                cols="12"
                md="5"
              >
                <v-text-field
                  v-model.trim="profile[`${family}DNSDomain`]"
                  density="compact"
                  label="DoH URL"
                  dir="ltr"
                  hide-details
                />
              </v-col>
            </v-row>
          </div>
          <div class="d-flex align-center mt-4 mb-2">
            <h3 class="text-subtitle-2 me-4">
              DNS Hosts
            </h3>
            <v-btn
              size="small"
              variant="outlined"
              prepend-icon="mdi-plus"
              @click="hosts.push(['',''])"
            >
              {{ $t('actions.add') }}
            </v-btn>
          </div>
          <v-row
            v-for="(pair, index) in hosts"
            :key="index"
            align="center"
          >
            <v-col>
              <v-text-field
                v-model.trim="pair[0]"
                density="compact"
                :label="$t('happ.domain')"
                dir="ltr"
                hide-details
              />
            </v-col>
            <v-col>
              <v-text-field
                v-model.trim="pair[1]"
                density="compact"
                label="IP"
                dir="ltr"
                hide-details
              />
            </v-col>
            <v-col cols="auto">
              <v-btn
                icon="mdi-delete"
                variant="text"
                :aria-label="$t('actions.del')"
                @click="hosts.splice(index,1)"
              />
            </v-col>
          </v-row>
        </template>
        <template v-else-if="tab === geoTab">
          <p class="text-body-2 mb-3">
            {{ $t('happ.geoHint') }}
          </p>
          <v-row
            v-for="source in sources"
            :key="source.kind"
            align="center"
          >
            <v-col
              cols="12"
              md="7"
            >
              <v-text-field
                v-model.trim="profile[source.key]"
                density="compact"
                :label="source.kind + '.dat · HTTPS'"
                :placeholder="$t('happ.app')"
                persistent-placeholder
                dir="ltr"
                hide-details
                @update:model-value="tags[source.kind] = []"
              />
            </v-col>
            <v-col
              cols="12"
              md="5"
            >
              <v-file-input
                :key="profile[source.key]"
                density="compact"
                :label="$t('happ.categories') + ' · ' + tags[source.kind].length"
                accept=".dat"
                hide-details
                @update:model-value="loadTags(source.kind, $event)"
              />
            </v-col>
          </v-row>
          <v-row align="center">
            <v-col
              cols="12"
              md="7"
            >
              <v-text-field
                v-model.trim="profile.LastUpdated"
                density="compact"
                :label="$t('happ.date')"
                inputmode="numeric"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              md="5"
            >
              <v-switch
                v-model="profile.UseChunkFiles"
                density="compact"
                :label="$t('happ.chunks')"
                color="primary"
                true-value="true"
                false-value="false"
                hide-details
              />
            </v-col>
          </v-row>
          <v-alert
            v-if="geoError"
            variant="tonal"
            type="error"
            :text="$t('happ.datError')"
          />
        </template>
        <v-textarea
          v-else
          v-model="text"
          class="happ-json"
          :label="$t('happ.raw')"
          dir="ltr"
          rows="16"
          spellcheck="false"
          hide-details
          @update:model-value="failed=false"
        />
      </v-card-text>
      <v-divider />
      <v-card-actions class="flex-wrap">
        <span
          v-if="changed"
          class="text-caption text-medium-emphasis ms-2 text-break"
          :class="{ 'text-error': error }"
        >
          {{ error ? $t('happ.check', { field: error }) : $t('happ.save') }}
        </span>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="close"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="disabled || !!error || !changed"
          @click="apply"
        >
          {{ $t('actions.apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts" setup>
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { actions, lists, orders, strategies, resolvers, emptyProfile, problem, readProfile, serialize, stored, validEntry, type Profile } from './profile'
import { geoTags, missingCategories } from './geo'

const model = defineModel<string>({ required: true })
defineProps<{ disabled: boolean; available: boolean }>()
const { t } = useI18n()
const saved = computed(() => stored(model.value))
const geoTab = 'GeoSite / GeoIP'
const tabs = ['rules', 'DNS', geoTab, 'JSON']
function tabLabel(name: string) {
  return name === 'rules' ? t('happ.rules') : name
}
const visible = ref(false)
const tab = ref('rules')
const profile = ref(emptyProfile())
const hosts = ref<[string, string][]>([])
const text = ref('')
const failed = ref(false)
const fileInput = ref<HTMLInputElement>()
const defaults = computed(() => [{ title: t('happ.proxy'), value: 'true' }, { title: t('happ.direct'), value: 'false' }])
const priorities = computed(() => orders.map(value => ({
  value, title: value.split('-').map(x => t('happ.' + x)).join(' → '),
})))
const dnsTypes = computed(() => [{ value: '', title: t('happ.app') }, ...['DoU','DoH'].map(value => ({ value, title: value }))])
const sources = [{ kind: 'geosite', key: 'Geositeurl' }, { kind: 'geoip', key: 'Geoipurl' }] as const
const tags = ref({ geosite: [] as string[], geoip: [] as string[] })
const geoError = ref(false)
let revision = 0
const baseline = ref('')
const changed = computed(() => snapshot() !== baseline.value)
const missing = computed(() => missingCategories(profile.value, tags.value))

function geoOrigin(p: Profile) {
  const title = (url: string) => url ? new URL(url).hostname : t('happ.app')
  const site = title(p.Geositeurl)
  const ip = title(p.Geoipurl)
  return site === ip ? `GeoSite / GeoIP · ${site}` : `GeoSite · ${site} / GeoIP · ${ip}`
}

function toggle(enabled: boolean | null) {
  if (saved.value) model.value = serialize(saved.value.profile, !!enabled)
}
function setDNS(family: typeof resolvers[number], value: string) {
  profile.value[`${family}DNSType`] = value
  if (value !== 'DoH') profile.value[`${family}DNSDomain`] = ''
  if (!value) profile.value[`${family}DNSIP`] = ''
}
function cleanList(values: string[]) {
  return [...new Set(values.map(x => x.trim()).filter(Boolean))]
}
function paste(e: ClipboardEvent, key: typeof lists[typeof actions[number]][number]) {
  const values = e.clipboardData?.getData('text').trim().split(/[\s,;]+/)
  if (!values || values.length < 2) return
  e.preventDefault()
  profile.value[key] = cleanList([...profile.value[key], ...values])
}
function reset(p: Profile) {
  if (profile.value.Geositeurl !== p.Geositeurl) tags.value.geosite = []
  if (profile.value.Geoipurl !== p.Geoipurl) tags.value.geoip = []
  profile.value = p
  hosts.value = Object.entries(p.DnsHosts)
  text.value = JSON.stringify(p, null, 2)
  failed.value = false
}
const draft = computed(() => {
  if (tab.value !== 'JSON') return { ...profile.value, DnsHosts: Object.fromEntries(hosts.value) }
  try { return readProfile(text.value) } catch { return undefined }
})
const error = computed(() => {
  if (!draft.value) return 'JSON'
  if (tab.value !== 'JSON' && Object.keys(draft.value.DnsHosts).length !== hosts.value.length) return 'DnsHosts'
  if (!draft.value.Name && tab.value !== 'JSON') return t('happ.name')
  return problem(draft.value)
})
function open(mode: string) {
  revision++
  geoError.value = false
  tags.value = { geosite: [], geoip: [] }
  reset(saved.value ? structuredClone(saved.value.profile) : emptyProfile())
  tab.value = mode === 'json' ? 'JSON' : 'rules'
  if (model.value && !saved.value) {
    tab.value = 'JSON'
    text.value = model.value
  }
  baseline.value = snapshot()
  visible.value = true
}
function snapshot() {
  return JSON.stringify(draft.value ?? text.value)
}
function close() {
  if (changed.value && !window.confirm(t('happ.discard'))) return
  visible.value = false
  revision++
}
function select(name: unknown) {
  if (typeof name !== 'string' || name === tab.value) return
  if (!draft.value || (hosts.value.length !== Object.keys(draft.value.DnsHosts).length && name === 'JSON')) {
    failed.value = true
    return
  }
  if (tab.value === 'JSON' || name === 'JSON') reset(draft.value)
  tab.value = name
}
function apply() {
  if (!draft.value || error.value || !changed.value) return
  model.value = serialize(draft.value, saved.value?.enabled ?? false)
  visible.value = false
  revision++
}
async function loadFile(e: Event) {
  const field = e.target as HTMLInputElement
  const file = field.files?.[0]
  field.value = ''
  if (!file) return
  const session = ++revision
  try {
    if (file.size > 131072) throw new Error('size')
    const p = readProfile(await file.text())
    if (session === revision) {
      reset(p)
      tab.value = 'rules'
    }
  } catch {
    if (session === revision) failed.value = true
  }
}
async function loadTags(kind: keyof typeof tags.value, file: File | File[] | null) {
  const selected = Array.isArray(file) ? file[0] : file
  tags.value[kind] = []
  const entry = tags.value[kind]
  geoError.value = false
  if (!selected) return
  try {
    const other = kind === 'geosite' ? 'geoip' : 'geosite'
    if (selected.name.toLowerCase().endsWith(other + '.dat')) throw new Error('kind')
    if (selected.size > 64 * 1024 * 1024) throw new Error('size')
    const list = geoTags(new Uint8Array(await selected.arrayBuffer()), kind)
    entry.push(...list)
  } catch {
    if (tags.value[kind] === entry) geoError.value = true
  }
}
</script>

<style scoped>
.happ-json :deep(textarea) {
  font: 14px/21px monospace;
}
@media (max-width: 600px) {
  .happ-body {
    padding: 12px !important;
  }
  .happ-tabs :deep(.v-tab) {
    min-width: 0;
    padding-inline: 8px;
  }
  .happ-order :deep(.v-select__selection-text) {
    white-space: normal;
    line-height: 1.35;
  }
}
</style>
