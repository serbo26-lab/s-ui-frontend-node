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
        :model-value="members"
        :items="memberOptions"
        :label="tr('connectionsAndGroups')"
        :return-object="false"
        multiple
        chips
        closable-chips
        hide-details
        @update:model-value="set('proxies', $event)"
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
    <div
      v-if="needsCheck"
      class="clash-group-grid"
    >
      <v-text-field
        v-if="editable('url')"
        :model-value="value.url"
        :label="tr('probeUrl')"
        hide-details
        @update:model-value="set('url', String($event ?? ''))"
      />
      <v-text-field
        v-if="editable('interval')"
        :model-value="value.interval"
        :label="tr('checkSeconds')"
        type="number"
        min="0"
        hide-details
        @update:model-value="number('interval', $event)"
      />
      <v-text-field
        v-if="value.type === 'url-test' && editable('tolerance')"
        :model-value="value.tolerance"
        :label="tr('toleranceMs')"
        type="number"
        min="0"
        hide-details
        @update:model-value="number('tolerance', $event)"
      />
      <v-select
        v-if="value.type === 'load-balance' && editable('strategy')"
        :model-value="scalarText(value.strategy)"
        :items="strategies"
        :label="tr('balanceStrategy')"
        hide-details
        @update:model-value="set('strategy', $event)"
      />
    </div>
    <v-expansion-panels variant="accordion">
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
      <v-expansion-panel :title="tr('advanced')">
        <v-expansion-panel-text>
          <div class="clash-group-grid mb-4">
            <v-text-field
              v-for="key in filterKeys"
              :key="key"
              :model-value="value[key]"
              :label="tr(key === 'filter' ? 'nameFilter' : 'excludeFilter')"
              hide-details
              @update:model-value="set(key, String($event ?? ''))"
            />
          </div>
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
import { computed } from 'vue'
import ClashTree from './ClashTree.vue'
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
const typeItems = computed(() => groupTypes.map(value => ({ value, title: tr(choiceTerm(props.path, 'type', value)!) })))
const strategies = computed(() => [
  { value: 'consistent-hashing', title: tr('consistentAssignment') },
  { value: 'round-robin', title: tr('roundRobin') },
  { value: 'sticky-sessions', title: tr('stickySessions') },
])
const editable = (key: string) => editableGroupField(key, props.value[key])
const members = computed(() => strings(props.value.proxies))
const providers = computed(() => strings(props.value.use))
const memberOptions = computed(() => referenceOptions([...props.path, 'proxies', 0], props.context, props.targets) ?? [])
const providerOptions = computed(() => Object.keys(asMap(props.context['proxy-providers'])))
const allProxies = computed(() => props.value['include-all'] === true || props.value['include-all-proxies'] === true)
const allProviders = computed(() => props.value['include-all'] === true || props.value['include-all-providers'] === true)
const editableFlags = computed(() => ['include-all', 'include-all-proxies', 'include-all-providers'].every(editable))
const showProviders = computed(() => providerOptions.value.length > 0 || Object.hasOwn(props.value, 'use') || allProviders.value || Object.hasOwn(props.value, 'include-all-providers'))
const needsCheck = computed(() => props.value.type !== 'select')
const filterKeys = computed(() => ['filter', 'exclude-filter'].filter(editable))
const managedKeys = computed(() => {
  const keys = ['name', 'type', 'proxies', ...filterKeys.value]
  if (editableFlags.value) keys.push('include-all', 'include-all-proxies', 'include-all-providers')
  if (showProviders.value) keys.push('use')
  if (needsCheck.value) keys.push('url', 'interval')
  if (props.value.type === 'url-test') keys.push('tolerance')
  if (props.value.type === 'load-balance') keys.push('strategy')
  return keys.filter(editable)
})
const advancedValue = computed(() => Object.fromEntries(Object.entries(props.value).filter(([key]) => !managedKeys.value.includes(key))) as Mapping)
const advancedFields = computed(() => schema.Group!.filter(field => !managedKeys.value.includes(field.key)))
function set(key: string, value: Value) { emit('set', [...props.path, key], value) }
function patch(values: Mapping) { for (const [key, value] of Object.entries(values)) set(key, value) }
function changeType(type: string) { patch(groupTypeDefaults(props.value, type)) }
function include(key: 'include-all-proxies' | 'include-all-providers', enabled: boolean) { patch(groupInclusionPatch(props.value, key, enabled)) }
function number(key: string, value: unknown) {
  if (value === '' || value === null) emit('remove', [...props.path, key])
  else if (Number.isFinite(Number(value)) && Number(value) >= 0) set(key, Number(value))
}
</script>

<style scoped>
.clash-group-form, .clash-group-membership { display: grid; gap: 16px; min-width: 0; }
.clash-group-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,240px),1fr)); gap: 8px; min-width: 0; }
.clash-group-form :deep(.v-input) { min-width: 0; }
.clash-group-form :deep(.v-chip__content) { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
</style>
