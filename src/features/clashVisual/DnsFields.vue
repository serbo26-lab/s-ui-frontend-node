<template>
  <div class="dns-sections">
    <section
      v-for="block in blocks"
      :key="block.title"
      class="dns-section"
    >
      <div class="dns-heading">
        {{ tr(block.title) }}
      </div>
      <div class="dns-grid">
        <div
          v-for="key in block.keys"
          :key="key"
          class="dns-option"
          :class="{ 'dns-wide': Array.isArray(dns[key]) || mapping(dns[key]) }"
        >
          <v-switch
            v-if="typeof dns[key] === 'boolean'"
            :model-value="dns[key]"
            :label="key"
            density="compact"
            hide-details
            color="primary"
            @update:model-value="set(key, Boolean($event))"
          />
          <v-select
            v-else-if="dnsEnums[key]"
            :items="[...new Set([...dnsEnums[key]!, String(dns[key] ?? '')])]"
            :model-value="String(dns[key] ?? '')"
            :label="key"
            density="compact"
            hide-details
            @update:model-value="set(key, String($event ?? ''))"
          />
          <DnsListField
            v-else-if="Array.isArray(dns[key]) && dns[key].every((v) => typeof v === 'string')"
            :value="dns[key]!"
            :label="key"
            @update="set(key, $event)"
          />
          <div
            v-else-if="mapping(dns[key])"
            class="dns-map"
          >
            <div class="dns-heading">
              {{ key }}
            </div>
            <template v-if="key === 'fallback-filter'">
              <div
                v-for="(val, k) in asMap(dns[key])"
                :key="k"
                class="dns-option"
              >
                <v-switch
                  v-if="typeof val === 'boolean'"
                  :label="String(k)"
                  :model-value="val"
                  density="compact"
                  hide-details
                  @update:model-value="setNested(key, String(k), Boolean($event))"
                />
                <DnsListField
                  v-else-if="Array.isArray(val) && val.every((v) => typeof v === 'string')"
                  :label="String(k)"
                  :value="val"
                  @update="setNested(key, String(k), $event)"
                />
                <v-text-field
                  v-else-if="typeof val === 'string'"
                  :label="String(k)"
                  :model-value="val"
                  density="compact"
                  hide-details
                  @update:model-value="setNested(key, String(k), String($event ?? ''))"
                />
                <ExistingFields
                  v-else
                  :value="{ [k]: val }"
                  @change="(p, v) => changeNested(key, p, v)"
                  @invalid="emit('invalid', $event)"
                />
                <v-btn
                  icon="mdi-close"
                  variant="text"
                  size="x-small"
                  :aria-label="tr('remove') + ' ' + k"
                  @click="removeNested(key, String(k))"
                />
              </div>
              <v-select
                v-if="fallbackAvailable.length"
                :items="fallbackAvailable"
                :model-value="''"
                :label="tr('addParameter')"
                density="compact"
                hide-details
                @update:model-value="addFallback"
              />
            </template>
            <template v-else-if="policyKeys.includes(key)">
              <div
                v-for="(val, k) in asMap(dns[key])"
                :key="k"
                class="dns-option"
              >
                <DnsListField
                  :label="String(k)"
                  :value="val"
                  scalar
                  @update="setNested(key, String(k), $event)"
                />
                <v-btn
                  icon="mdi-close"
                  variant="text"
                  size="x-small"
                  :aria-label="tr('remove') + ' ' + k"
                  @click="removeNested(key, String(k))"
                />
              </div>
              <div class="dns-option">
                <v-text-field
                  :model-value="policyNames[key] ?? ''"
                  label="domain"
                  density="compact"
                  hide-details
                  @update:model-value="policyNames[key] = String($event ?? '')"
                />
                <v-btn
                  icon="mdi-plus"
                  variant="text"
                  size="small"
                  :aria-label="tr('add') + ' ' + key"
                  :disabled="!validPolicyKey(key)"
                  @click="addPolicy(key)"
                />
              </div>
            </template>
            <ExistingFields
              v-else
              :value="dns[key]!"
              @change="(p, v) => changeNested(key, p, v)"
              @invalid="emit('invalid', $event)"
            />
          </div>
          <v-text-field
            v-else-if="typeof dns[key] === 'number'"
            :label="key"
            :model-value="dns[key]"
            type="number"
            density="compact"
            hide-details
            @update:model-value="number(key, $event)"
          />
          <v-text-field
            v-else-if="typeof dns[key] === 'string'"
            :label="key"
            :model-value="dns[key]"
            density="compact"
            hide-details
            @update:model-value="set(key, String($event ?? ''))"
          />
          <ExistingFields
            v-else
            :value="{ [key]: dns[key]! }"
            @change="(p, v) => changeExtra(p, v)"
            @invalid="emit('invalid', $event)"
          />
          <v-btn
            icon="mdi-close"
            variant="text"
            size="x-small"
            :aria-label="tr('remove') + ' ' + key"
            @click="remove(key)"
          />
        </div>
        <v-select
          v-if="block.title === 'options' && available.length"
          class="dns-wide"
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
  cloneValue,
  scalarText,
  asMap,
  mapping,
  type Mapping,
  type Path,
  type Value,
} from './model'
import { computed, reactive } from 'vue'
import {
  dnsDefaults,
  dnsEnums,
  dnsServers,
  fallbackDefaults,
  cloneDns,
  dnsParameterActive,
} from './dnsModel'
import DnsListField from './DnsListField.vue'
import ExistingFields from './ExistingFields.vue'
import { useVisualText, type Term } from './text'
const props = defineProps<{ dns: Mapping }>()
const emit = defineEmits<{ update: [value: Mapping]; invalid: [message: string] }>()
const tr = useVisualText()
const policyKeys = ['nameserver-policy', 'proxy-server-nameserver-policy']
const basic = ['enable', 'ipv6', 'enhanced-mode']
const blocks = computed<{ title: Term; keys: string[] }[]>(() => [
  { title: 'groupGeneral', keys: basic.filter((k) => Object.hasOwn(props.dns, k)) },
  {
    title: 'dnsServerHeading',
    keys: [...dnsServers, ...policyKeys].filter((k) => Object.hasOwn(props.dns, k)),
  },
  {
    title: 'options',
    keys: Object.keys(props.dns).filter(
      (k) => ![...basic, ...dnsServers, ...policyKeys].includes(k),
    ),
  },
])
const available = computed(() =>
  Object.keys(dnsDefaults).filter(
    (k) => !Object.hasOwn(props.dns, k) && dnsParameterActive(k, props.dns),
  ),
)
const fallbackAvailable = computed(() =>
  Object.keys(fallbackDefaults).filter(
    (k) => !Object.hasOwn(asMap(props.dns['fallback-filter']), k),
  ),
)
const policyNames = reactive<Record<string, string>>({})
function set(key: string, value: Value) {
  emit('update', { ...props.dns, [key]: value })
}
function remove(key: string) {
  const next = { ...props.dns }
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
  if (key && available.value.includes(key)) set(key, cloneValue(dnsDefaults[key]!))
}
function setNested(parent: string, key: string, value: Value) {
  set(parent, { ...asMap(props.dns[parent]), [key]: value })
}
function removeNested(parent: string, key: string) {
  const next = { ...asMap(props.dns[parent]) }
  delete next[key]
  set(parent, next)
}
function addFallback(key: string | null) {
  if (key && fallbackAvailable.value.includes(key))
    setNested('fallback-filter', key, cloneValue(fallbackDefaults[key]!))
}
function validPolicyKey(key: string) {
  const name = (policyNames[key] ?? '').trim()
  return (
    !!name &&
    !['__proto__', 'constructor', 'prototype', '<<'].includes(name) &&
    !Object.hasOwn(asMap(props.dns[key]), name)
  )
}
function addPolicy(key: string) {
  if (validPolicyKey(key)) {
    setNested(key, policyNames[key]!.trim(), '')
    policyNames[key] = ''
  }
}
function changeExtra(path: Path, value: Value) {
  const next = cloneDns(props.dns)
  let node = next as unknown as Record<string | number, Value>
  for (const k of path.slice(0, -1)) node = node[k] as unknown as Record<string | number, Value>
  node[path.at(-1)!] = value
  emit('update', next)
}
function changeNested(key: string, path: Path, value: Value) {
  changeExtra([key, ...path], value)
}
</script>
<style scoped>
.dns-sections {
  display: grid;
  gap: 14px;
  min-width: 0;
}
.dns-section {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  padding: 12px;
  min-width: 0;
}
.dns-heading {
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  margin-bottom: 12px;
}
.dns-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 10px;
  min-width: 0;
}
.dns-wide {
  grid-column: 1/-1;
}
.dns-option {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.dns-option > :deep(.v-input),
.dns-map {
  min-width: 0;
  flex: 1;
}
.dns-map {
  display: grid;
  gap: 8px;
  border-inline-start: 2px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-inline-start: 10px;
}
</style>
