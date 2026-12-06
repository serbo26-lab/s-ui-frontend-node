<template>
  <div class="clash-member-composer">
    <div class="clash-member-lookup">
      <v-autocomplete
        v-model="client"
        :items="clients"
        :label="tr('subscriptionClient')"
        hide-details
        clearable
      />
      <v-btn
        :loading="busy"
        :disabled="!client"
        variant="tonal"
        @click="load"
      >
        {{ tr('loadConnections') }}
      </v-btn>
    </div>
    <v-alert
      v-if="error"
      type="error"
      variant="tonal"
      density="compact"
    >
      {{ error }}
    </v-alert>
    <div class="clash-member-add">
      <v-select
        v-model="kind"
        :items="kinds"
        :label="tr('memberKind')"
        hide-details
      />
      <v-autocomplete
        v-model="selected"
        :items="choices"
        :label="tr('member')"
        hide-details
        clearable
      />
      <v-btn
        :disabled="!selected"
        variant="tonal"
        @click="add"
      >
        {{ tr('add') }}
      </v-btn>
    </div>
    <v-list
      v-if="members.length"
      density="compact"
    >
      <v-list-item
        v-for="(name, index) in members"
        :key="index"
        :title="name"
        :subtitle="description(name)"
      >
        <template #append>
          <v-btn
            v-tooltip="tr('up')"
            icon="mdi-chevron-up"
            size="small"
            variant="text"
            :aria-label="tr('up') + ' ' + (index + 1)"
            :disabled="index === 0"
            @click="emit('move', [...path, 'proxies'], index, index - 1)"
          />
          <v-btn
            v-tooltip="tr('down')"
            icon="mdi-chevron-down"
            size="small"
            variant="text"
            :aria-label="tr('down') + ' ' + (index + 1)"
            :disabled="index === members.length - 1"
            @click="emit('move', [...path, 'proxies'], index, index + 1)"
          />
          <v-btn
            v-tooltip="tr('remove')"
            icon="mdi-delete-outline"
            size="small"
            variant="text"
            :aria-label="tr('remove') + ' ' + (index + 1)"
            @click="emit('remove', [...path, 'proxies', index])"
          />
        </template>
      </v-list-item>
    </v-list>
    <v-alert
      v-if="!choices.length && kind === 'connection' && !loaded"
      type="info"
      variant="tonal"
      density="compact"
    >
      {{ tr('chooseClientConnections') }}
    </v-alert>
    <v-expansion-panels
      v-if="loaded"
      v-model="resultOpen"
      variant="accordion"
    >
      <v-expansion-panel
        value="membership"
        :title="tr('previewMembership')"
      >
        <v-expansion-panel-text>
          <div
            v-if="stale"
            class="text-medium-emphasis"
          >
            {{ tr('refreshMembership') }}
          </div>
          <template v-else-if="inspection">
            <div>{{ tr('effectiveMembers') }}</div>
            <v-list density="compact">
              <v-list-item
                v-for="(name, index) in inspection.effective"
                :key="index"
                :title="name"
                :subtitle="description(name)"
              />
            </v-list>
            <div v-if="inspection.incomplete">
              {{ tr('membershipIncomplete') }}
            </div>
            <div v-if="inspection.fallback">
              {{ tr('emptyGroupFallback') }}
            </div>
          </template>
          <div v-else>
            {{ tr('inspectionUnavailable') }}
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import Data from '@/store/modules/data'
import HttpUtils from '@/plugins/httputil'
import { memberCatalog, memberOptions, proxySummaries, type MemberKind, type ProxySummary } from './domain'
import { readConfig, strings, type Mapping, type Path, type Value } from './model'
import { useClashText } from './messages'
import { scalarText } from './validationUtils'

interface Inspection { name: string; effective: string[]; incomplete: boolean; fallback: boolean }
const props = defineProps<{ value: Mapping; path: Path; context: Mapping; template: string; noDefault: boolean; supportAll: boolean; defaultUdp: boolean }>()
const emit = defineEmits<{ set: [path: Path, value: Value]; remove: [path: Path]; move: [path: Path, from: number, to: number]; catalog: [value: ProxySummary[]]; effective: [value: string[]] }>()
const tr = useClashText()
const client = ref<string | null>(null)
const clients = computed(() => Data().clients.filter(c => c.enable).map(c => c.name))
const kind = ref<MemberKind>('connection'), selected = ref<string | null>(null)
const generated = ref<ProxySummary[]>([]), busy = ref(false), error = ref(''), snapshot = ref('')
const inspection = ref<Inspection | null>(null), loaded = ref(false)
const resultOpen = ref<string | undefined>()
let serial = 0
const terms = { connection: 'connectionMember', group: 'groupMember', action: 'actionMember', unresolved: 'unresolvedMember' } as const
const kinds = computed(() => (['connection', 'group', 'action'] as const).map(value => ({ value, title: tr(terms[value]) })))
const catalog = computed(() => memberCatalog(props.context, props.noDefault, generated.value))
const allowed = computed(() => memberOptions(catalog.value, props.context, scalarText(props.value.name), props.noDefault))
const choices = computed(() => allowed.value.filter(member => member.kind === kind.value).map(member => ({ value: member.name, title: member.kind === 'connection' ? `${member.name} (${member.type})` : member.name })))
const members = computed(() => strings(props.value.proxies))
const stale = computed(() => snapshot.value !== props.template)
watch(kind, () => { selected.value = null })
watch([() => client.value, () => JSON.stringify(props.context.proxies), () => props.noDefault, () => props.supportAll, () => props.defaultUdp], () => {
  serial++; selected.value = null; busy.value = false; error.value = ''; generated.value = []; loaded.value = false; inspection.value = null
  emit('catalog', []); emit('effective', [])
})
watch(() => props.template, () => { serial++; busy.value = false; emit('effective', []) })
onBeforeUnmount(() => { serial++ })
function description(name: string) {
  const member = catalog.value.find(item => item.name === name)
  return tr(terms[member?.kind ?? 'unresolved']) + (member?.kind === 'connection' ? ` (${member.type})` : '')
}
function add() {
  if (!selected.value || !allowed.value.some(member => member.name === selected.value && member.kind === kind.value)) return
  emit('set', [...props.path, 'proxies'], [...members.value, selected.value]); selected.value = null
}
async function load() {
  if (!client.value) return
  const request = ++serial, template = props.template
  busy.value = true; error.value = ''
  try {
    const res = await HttpUtils.post<{ yaml: string; groups?: Inspection[]; inspectionAvailable?: boolean }>('api/clash-preview', {
      client: client.value, template, noDefaultGroups: props.noDefault, supportAll: props.supportAll, defaultUDP: props.defaultUdp,
    }, { headers: { 'Content-Type': 'application/json' } })
    if (request !== serial) return
    if (!res.success || typeof res.obj?.yaml !== 'string') throw new Error(tr('previewUnavailable'))
    // Retain names and types only; generated credentials never enter the form draft.
    generated.value = proxySummaries(readConfig(res.obj.yaml))
    inspection.value = res.obj.inspectionAvailable ? res.obj.groups?.find(group => group.name === props.value.name) ?? null : null
    snapshot.value = template; loaded.value = true; resultOpen.value = 'membership'
    emit('catalog', generated.value); emit('effective', inspection.value?.effective ?? [])
  } catch { if (request === serial) error.value = tr('previewUnavailable') }
  finally { if (request === serial) busy.value = false }
}
</script>

<style scoped>
.clash-member-composer { display:grid; gap:12px; min-width:0; }
.clash-member-lookup, .clash-member-add { display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
.clash-member-lookup :deep(.v-input), .clash-member-add :deep(.v-input) { min-width:170px; flex:1 1 200px; }
.clash-member-composer :deep(.v-list-item-title) { white-space:normal; overflow-wrap:anywhere; }
.clash-member-composer :deep(.v-list-item-subtitle) { white-space:normal; overflow-wrap:anywhere; -webkit-line-clamp:unset; }
</style>
