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
      <v-combobox
        v-if="editable('proxies')"
        :model-value="directMembers"
        :items="directMemberOptions"
        :label="tr('selectedConnections')"
        :return-object="false"
        multiple
        chips
        closable-chips
        hide-details
        @update:model-value="changeMembers(false, $event)"
      />
      <v-autocomplete
        v-if="editable('proxies') && (nestedMemberOptions.length || nestedMembers.length)"
        :model-value="nestedMembers"
        :items="nestedMemberOptions"
        :label="tr('nestedGroups')"
        :return-object="false"
        multiple
        chips
        closable-chips
        hide-details
        @update:model-value="changeMembers(true, $event)"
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
        <v-combobox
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
        v-if="members.length > 1"
        :title="tr('memberOrder')"
      >
        <v-expansion-panel-text>
          <v-list density="compact">
            <v-list-item
              v-for="(member, index) in members"
              :key="index"
              :title="member"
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
              </template>
            </v-list-item>
          </v-list>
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
import ClashGroupControls from './ClashGroupControls.vue'
import ClashNameFilter from './ClashNameFilter.vue'
import { additionalControls, behaviorControls, checkControls, filterControls, groupNames, initialMemberOptions, managedControlKeys, replaceMemberKind } from './groupControls'
import { groupTypes, strings, asMap, type Mapping, type Path, type Value } from './model'
import { schema } from './schema'
import { useClashText } from './messages'
import { choiceTerm, referenceOptions } from './workflow'
import { editableGroupField, groupInclusionPatch, groupTypeDefaults } from './groupForm'
import { scalarText } from './validationUtils'

const props = defineProps<{ value: Mapping; path: Path; targets: string[]; context: Mapping }>()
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
const members = computed(() => strings(props.value.proxies))
const providers = computed(() => strings(props.value.use))
const knownGroups = computed(() => new Set(groupNames(props.context)))
const directMembers = computed(() => members.value.filter(name => !knownGroups.value.has(name)))
const nestedMembers = computed(() => members.value.filter(name => knownGroups.value.has(name)))
const memberOptions = computed(() => referenceOptions([...props.path, 'proxies', 0], props.context, props.targets) ?? [])
const directMemberOptions = computed(() => memberOptions.value.filter(name => !knownGroups.value.has(name)))
const nestedMemberOptions = computed(() => memberOptions.value.filter(name => knownGroups.value.has(name)))
const providerOptions = computed(() => Object.keys(asMap(props.context['proxy-providers'])))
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
function changeMembers(group: boolean, value: unknown) {
  if (Array.isArray(value) && value.every(item => typeof item === 'string')) {
    set('proxies', replaceMemberKind(members.value, value, knownGroups.value, group))
  }
}
const protocolControls = filterControls.filter(field => field.key === 'exclude-type')
const controlOptions = computed(() => ({
  'default-selected': initialMemberOptions(props.value, props.context),
  'empty-fallback': (referenceOptions([...props.path, 'empty-fallback'], props.context, props.targets) ?? []).map(policyOption),
  strategy: strategies.value,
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
