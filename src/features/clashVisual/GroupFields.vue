<template>
  <div class="group-sections">
    <section class="group-section">
      <div class="group-heading">
        {{ tr('groupGeneral') }}
      </div>
      <div class="group-fields">
        <div class="group-wide">
          <slot name="position" />
        </div>
        <v-text-field
          :model-value="group.name"
          label="name"
          density="compact"
          hide-details
          @update:model-value="set('name', String($event ?? ''))"
        />
        <v-select
          :model-value="scalarText(group.type)"
          :items="types"
          label="type"
          density="compact"
          hide-details
          @update:model-value="changeType"
        />
      </div>
    </section>
    <section class="group-section">
      <div class="group-heading">
        {{ tr('groupOutbounds') }}
      </div>
      <div class="group-option">
        <v-combobox
          v-model="member"
          :items="memberChoices"
          label="proxies"
          density="compact"
          hide-details
          clearable
        />
        <v-btn
          icon="mdi-plus"
          size="small"
          variant="text"
          :aria-label="tr('addMember')"
          :disabled="!member"
          @click="addMember(member)"
        />
      </div>
      <div
        v-for="(name, i) in members"
        :key="i"
        class="group-member"
      >
        <span>{{ name }}</span><v-spacer />
        <v-btn
          icon="mdi-chevron-up"
          size="x-small"
          variant="text"
          :disabled="i === 0"
          :aria-label="tr('up') + ' ' + (i + 1)"
          @click="moveMember(i, i - 1)"
        />
        <v-btn
          icon="mdi-chevron-down"
          size="x-small"
          variant="text"
          :disabled="i === members.length - 1"
          :aria-label="tr('down') + ' ' + (i + 1)"
          @click="moveMember(i, i + 1)"
        />
        <v-btn
          icon="mdi-delete-outline"
          size="x-small"
          variant="text"
          :aria-label="tr('remove') + ' ' + (i + 1)"
          @click="
            set(
              'proxies',
              members.filter((_, j) => i !== j),
            )
          "
        />
      </div>
    </section>
    <section class="group-section">
      <div class="group-heading">
        {{ tr('options') }}
      </div>
      <div class="group-fields">
        <div class="group-wide text-caption text-medium-emphasis">
          {{ tr('warpGroupHint') }}
        </div>
        <template
          v-for="key in fields"
          :key="key"
        >
          <div
            class="group-option"
            :class="{ 'group-wide': key === 'use' || key === 'filter' || key === 'exclude-filter' }"
          >
            <v-switch
              v-if="typeof group[key] === 'boolean'"
              :model-value="group[key]"
              :label="key"
              color="primary"
              density="compact"
              hide-details
              @update:model-value="set(key, Boolean($event))"
            />
            <v-autocomplete
              v-else-if="key === 'use'"
              :model-value="strings(group[key])"
              :items="providerChoices"
              :label="key"
              multiple
              chips
              closable-chips
              density="compact"
              hide-details
              @update:model-value="set(key, $event as Value)"
            />
            <v-select
              v-else-if="key === 'strategy' || key === 'hash-key'"
              :model-value="String(group[key] ?? '')"
              :items="choices(key)"
              :label="key"
              density="compact"
              hide-details
              @update:model-value="set(key, String($event ?? ''))"
            />
            <v-combobox
              v-else-if="key === 'default-selected' || key === 'empty-fallback'"
              :model-value="String(group[key] ?? '')"
              :items="choices(key)"
              :label="key"
              density="compact"
              hide-details
              @update:model-value="set(key, String($event ?? ''))"
            />
            <v-text-field
              v-else-if="typeof group[key] === 'number' && key !== 'expected-status'"
              :model-value="group[key]"
              :label="key"
              type="number"
              density="compact"
              hide-details
              @update:model-value="number(key, $event)"
            />
            <v-text-field
              v-else
              :model-value="group[key]"
              :label="key"
              density="compact"
              hide-details
              @update:model-value="
                set(
                  key,
                  key === 'expected-status' &&
                    typeof group[key] === 'number' &&
                    /^\d+$/.test(String($event))
                    ? Number($event)
                    : String($event ?? ''),
                )
              "
            />
            <v-btn
              icon="mdi-close"
              variant="text"
              size="x-small"
              :aria-label="tr('remove') + ' ' + key"
              @click="remove(key)"
            />
          </div>
        </template>
        <div
          v-if="Object.keys(extra).length"
          class="group-wide"
        >
          <ExistingFields
            :value="extra"
            @change="changeExtra"
            @invalid="emit('invalid', $event)"
          />
        </div>
        <v-select
          v-if="available.length"
          class="group-wide"
          :model-value="''"
          :items="available"
          :label="tr('addParameter')"
          density="compact"
          hide-details
          @update:model-value="addParameter"
        />
      </div>
    </section>
  </div>
</template>
<script setup lang="ts">
import {
  scalarText,
  asMap,
  strings,
  groupTypes,
  type Mapping,
  type Path,
  type Value,
} from './model'
import { computed, ref, nextTick } from 'vue'
import {
  availableGroupFields,
  changeGroupType,
  concreteProxyNames,
  groupDefaults,
  groupMemberAllowed,
  groupMemberChoices,
  groupStrategies,
  cloneGroupValue,
} from './groupModel'
import ExistingFields from './ExistingFields.vue'
import { useVisualText } from './text'
const props = defineProps<{
  group: Mapping
  config: Mapping
  index: number
  noDefault: boolean
  supportAll: boolean
}>()
const emit = defineEmits<{ update: [group: Mapping]; invalid: [message: string] }>()
const tr = useVisualText()
const member = ref<string | null>(null)
const types = computed(() =>
  !props.noDefault && props.group.name === 'Proxy'
    ? ['select']
    : [...new Set([...groupTypes, String(props.group.type ?? '')].filter(Boolean))],
)
const members = computed(() => strings(props.group.proxies))
const memberChoices = computed(() =>
  groupMemberChoices(props.config, props.index, props.group, props.noDefault, props.supportAll),
)
const providerChoices = computed(() => [
  ...new Set([...Object.keys(asMap(props.config['proxy-providers'])), ...strings(props.group.use)]),
])
const fields = computed(() =>
  Object.keys(props.group).filter((k) => Object.hasOwn(groupDefaults, k)),
)
const available = computed(() => availableGroupFields(props.group, props.config, props.noDefault))
const extra = computed(
  () =>
    Object.fromEntries(
      Object.entries(props.group).filter(
        ([k]) => !['name', 'type', 'proxies'].includes(k) && !Object.hasOwn(groupDefaults, k),
      ),
    ) as Mapping,
)
function set(key: string, value: Value) {
  const next = { ...props.group, [key]: value }
  if (key === 'strategy' && value === 'round-robin') delete next['hash-key']
  emit('update', next)
}
function remove(key: string) {
  const next = { ...props.group }
  delete next[key]
  emit('update', next)
}
function number(key: string, value: unknown) {
  const s = scalarText(value)
  const n = Number(s)
  if (!s.trim() || !Number.isSafeInteger(n)) {
    emit('invalid', tr('invalidNumber'))
    return
  }
  set(key, n)
}
function addParameter(key: string | null) {
  if (key && available.value.includes(key)) set(key, cloneGroupValue(groupDefaults[key]!))
}
function changeType(type: string | null) {
  if (!type || type === props.group.type) return
  const next = changeGroupType(props.group, type)
  emit('update', next)
}
function addMember(value: unknown) {
  if (typeof value !== 'string' || !value.trim()) return
  const name = value.trim()
  if (name.toLowerCase() === 'all' && !props.supportAll && !memberChoices.value.includes(name)) {
    emit('invalid', tr('suiAllDisabled'))
  } else if (!groupMemberAllowed(props.config, props.index, props.group, name, props.noDefault)) {
    emit('invalid', tr('cycle') + name)
  } else if (!members.value.includes(name)) set('proxies', [...members.value, name])
  void nextTick(() => {
    member.value = null
  })
}
function moveMember(from: number, to: number) {
  const next = [...members.value]
  const [v] = next.splice(from, 1)
  if (v !== undefined) {
    next.splice(to, 0, v)
    set('proxies', next)
  }
}
function choices(key: string): string[] {
  const current = String(props.group[key] ?? '')
  let list = members.value
  if (key === 'strategy') list = groupStrategies
  else if (key === 'hash-key') list = ['in-user']
  else if (key === 'empty-fallback') list = concreteProxyNames(props.config)
  return [...new Set([...list, current].filter(Boolean))]
}
function changeExtra(path: Path, value: Value) {
  const next = cloneGroupValue(props.group) as Mapping
  let node = next as unknown as Record<string | number, Value>
  for (const key of path.slice(0, -1)) node = node[key] as unknown as Record<string | number, Value>
  node[path.at(-1)!] = value
  emit('update', next)
}
</script>
<style scoped>
.group-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 10px;
  min-width: 0;
}
.group-wide {
  grid-column: 1/-1;
}
.group-option,
.group-member {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.group-member {
  padding: 4px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.group-member > span {
  overflow-wrap: anywhere;
  min-width: 0;
}
.group-option :deep(.v-input) {
  min-width: 0;
  flex: 1;
}
.group-sections {
  display: grid;
  gap: 14px;
  min-width: 0;
}
.group-section {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  padding: 12px;
  min-width: 0;
}
.group-heading {
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  margin-bottom: 12px;
}
.group-section > .group-member:last-child {
  border-bottom: 0;
}
</style>
