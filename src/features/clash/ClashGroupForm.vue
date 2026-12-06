<template>
  <div class="clash-group-form">
    <div class="clash-group-grid">
      <v-text-field
        v-if="editable('name')"
        :model-value="value.name"
        :label="tr('name')"
        hide-details
        @update:model-value="set('name', String($event ?? ''))"
      />
      <v-select
        :model-value="scalarText(value.type)"
        :items="typeItems"
        :label="tr('groupType')"
        hide-details
        @update:model-value="changeType"
      />
    </div>
    <v-divider />
    <div class="clash-group-membership">
      <div class="d-flex align-center ga-2">
        <span>{{ tr('groupMembers') }}</span>
        <v-icon
          v-tooltip="tr('groupRoutingHint')"
          icon="mdi-information-outline"
          size="small"
          tabindex="0"
          :aria-label="tr('groupRoutingHint')"
        />
      </div>
      <v-switch
        v-if="editableFlags"
        :model-value="allProxies"
        :label="tr('allConnections')"
        color="primary"
        hide-details
        @update:model-value="include('include-all-proxies', Boolean($event))"
      />
      <ClashGroupMembers
        v-if="editable('proxies')"
        :path="path"
        :value="value"
        :context="context"
        :template="template"
        :no-default="noDefault"
        :support-all="supportAll"
        :default-udp="defaultUdp"
        @set="forwardSet"
        @remove="forwardRemove"
        @move="(p, a, b) => emit('move', p, a, b)"
        @catalog="generated = $event"
        @effective="effective = $event"
      />
      <template v-if="showProviders">
        <v-switch
          v-if="editableFlags"
          :model-value="allProviders"
          :label="tr('includeProviders')"
          color="primary"
          hide-details
          @update:model-value="include('include-all-providers', Boolean($event))"
        />
        <v-autocomplete
          v-if="editable('use')"
          :model-value="providers"
          :items="providerOptions"
          :label="tr('providerMembers')"
          :return-object="false"
          :disabled="allProviders"
          multiple
          chips
          closable-chips
          hide-details
          @update:model-value="set('use', $event)"
        />
      </template>
    </div>
    <v-expansion-panels
      v-model="sections"
      multiple
      variant="accordion"
    >
      <v-expansion-panel
        value="filters"
        :title="tr('connectionFilters')"
      >
        <v-expansion-panel-text>
          <div class="clash-group-filters">
            <ClashNameFilter
              v-for="key in filterKeys"
              :key="key"
              :model-value="scalarText(value[key])"
              :label="tr(key === 'filter' ? 'includeNames' : 'excludeNames')"
              @update:model-value="text(key, $event)"
            />
            <ClashGroupControls
              :path="path"
              :value="value"
              :fields="protocolControls"
              @set="forwardSet"
              @remove="forwardRemove"
            />
          </div>
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel
        value="behavior"
        :title="tr('groupBehavior')"
      >
        <v-expansion-panel-text>
          <ClashGroupControls
            :path="path"
            :value="value"
            :fields="behaviorControls"
            :options="controlOptions"
            @set="forwardSet"
            @remove="forwardRemove"
          />
          <ClashGroupControls
            v-if="value.type === 'load-balance'"
            class="mt-2"
            :path="path"
            :value="value"
            :fields="additionalControls"
            :options="controlOptions"
            @set="forwardSet"
            @remove="forwardRemove"
          />
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel
        value="checks"
        :title="tr('connectionChecks')"
      >
        <v-expansion-panel-text>
          <ClashGroupControls
            :path="path"
            :value="value"
            :fields="checkControls"
            @set="forwardSet"
            @remove="forwardRemove"
          />
        </v-expansion-panel-text>
      </v-expansion-panel>
      <v-expansion-panel
        value="other"
        :title="tr('otherFields')"
      >
        <v-expansion-panel-text>
          <ClashTree
            :path="path"
            :value="advancedValue"
            :fields="advancedFields"
            :blocked-keys="managedKeys"
            :targets="targets"
            :context="context"
            @set="(p, v) => emit('set', p, v)"
            @remove="p => emit('remove', p)"
            @insert="(p, i, v) => emit('insert', p, i, v)"
            @move="(p, a, b) => emit('move', p, a, b)"
          />
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ClashTree from './ClashTree.vue'
import ClashGroupMembers from './ClashGroupMembers.vue'
import { memberCatalog, type ProxySummary } from './domain'
import ClashGroupControls from './ClashGroupControls.vue'
import ClashNameFilter from './ClashNameFilter.vue'
import { additionalControls, behaviorControls, checkControls, filterControls, managedControlKeys } from './groupControls'
import { groupTypes, strings, asMap, type Mapping, type Path, type Value } from './model'
import { schema } from './schema'
import { useClashText } from './messages'
import { choiceTerm } from './workflow'
import { editableGroupField, groupInclusionPatch, groupTypeDefaults } from './groupForm'
import { scalarText } from './validationUtils'

const props = defineProps<{ value: Mapping; path: Path; targets: string[]; context: Mapping; template: string; noDefault: boolean; supportAll: boolean; defaultUdp: boolean }>()
const emit = defineEmits<{
  set: [path: Path, value: Value]
  remove: [path: Path]
  insert: [path: Path, index: number, value: Value]
  move: [path: Path, from: number, to: number]
}>()
const tr = useClashText()
const sections = ref<string[]>([])
watch(() => props.path.join(':'), () => {
  sections.value = []
  if (['filter', 'exclude-filter', 'exclude-type'].some(key => props.value[key] !== undefined)) sections.value.push('filters')
  if (props.value.type === 'select' || ['hidden', 'empty-fallback', 'disable-udp', 'icon'].some(key => props.value[key] !== undefined)) sections.value.push('behavior')
  if (props.value.type !== 'select' || ['url', 'interval'].some(key => props.value[key] !== undefined)) sections.value.push('checks')
}, { immediate: true })
const typeItems = computed(() => groupTypes.map(value => ({ value, title: tr(choiceTerm(props.path, 'type', value)!) })))
const strategies = computed(() => [
  { value: 'consistent-hashing', title: tr('consistentAssignment') },
  { value: 'round-robin', title: tr('roundRobin') },
  { value: 'sticky-sessions', title: tr('stickySessions') },
])
const editable = (key: string) => editableGroupField(key, props.value[key])
const generated = ref<ProxySummary[]>([])
const effective = ref<string[]>([])
const catalog = computed(() => memberCatalog(props.context, props.noDefault, generated.value))
const providerOptions = computed(() => Object.keys(asMap(props.context['proxy-providers'])))
const providers = computed(() => strings(props.value.use))
const allProxies = computed(() => props.value['include-all'] === true || props.value['include-all-proxies'] === true)
const allProviders = computed(() => props.value['include-all'] === true || props.value['include-all-providers'] === true)
const editableFlags = computed(() => ['include-all', 'include-all-proxies', 'include-all-providers'].every(editable))
const showProviders = computed(() => providerOptions.value.length > 0 || Object.hasOwn(props.value, 'use') || allProviders.value || Object.hasOwn(props.value, 'include-all-providers'))
const filterKeys = computed(() => ['filter', 'exclude-filter'].filter(editable))
const managedKeys = computed(() => {
  const keys = ['name', 'type', 'proxies', 'use', ...managedControlKeys(props.value)]
  if (editableFlags.value) keys.push('include-all', 'include-all-proxies', 'include-all-providers')
  return keys.filter(key => managedControlKeys(props.value).includes(key) || editable(key))
})
const advancedValue = computed(() => Object.fromEntries(Object.entries(props.value).filter(([key]) => !managedKeys.value.includes(key))) as Mapping)
const advancedFields = computed(() => schema.Group!.filter(field => !managedKeys.value.includes(field.key)))
function set(key: string, value: Value) { emit('set', [...props.path, key], value) }
function patch(values: Mapping) { for (const [key, value] of Object.entries(values)) set(key, value) }
function changeType(type: string) {
  patch(groupTypeDefaults(props.value, type))
  const section = type === 'select' ? 'behavior' : 'checks'
  if (!sections.value.includes(section)) sections.value.push(section)
}
function include(key: 'include-all-proxies' | 'include-all-providers', enabled: boolean) { patch(groupInclusionPatch(props.value, key, enabled)) }
function text(key: string, value: string) {
  if (value === '') emit('remove', [...props.path, key])
  else set(key, value)
}
const protocolControls = filterControls.filter(field => field.key === 'exclude-type')
const controlOptions = computed(() => ({
  'default-selected': [...new Set([...strings(props.value.proxies), ...effective.value])],
  'empty-fallback': catalog.value.filter(member => member.kind === 'connection' || member.kind === 'action').map(member => policyOption(member.name)),
  strategy: strategies.value.filter(item => item.value !== 'round-robin' || !props.value['hash-key']),
  'hash-key': ['in-user'],
}))
function forwardSet(path: Path, value: Value) { emit('set', path, value) }
function forwardRemove(path: Path) { emit('remove', path) }
function policyOption(value: string) {
  let title = value
  if (value === 'DIRECT') title = tr('directConnection')
  if (value === 'REJECT') title = tr('rejectConnection')
  return { value, title }
}
</script>

<style scoped>
.clash-group-form, .clash-group-membership, .clash-group-filters { display: grid; gap: 16px; min-width: 0; }
.clash-group-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,240px),1fr)); gap: 8px; min-width: 0; }
.clash-group-form :deep(.v-input) { min-width: 0; }
.clash-group-form :deep(.v-chip__content) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
</style>
