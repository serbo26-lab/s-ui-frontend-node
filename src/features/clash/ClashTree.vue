<template>
  <div
    class="clash-tree"
    :class="{ 'clash-map': isObject }"
  >
    <template v-if="isObject">
      <div
        v-for="entry in present"
        :key="entry.key"
        class="clash-field"
        :class="{ 'clash-field-wide': entry.kind === 'map' || entry.kind === 'list' }"
      >
        <div class="clash-field-heading">
          <span
            class="clash-key"
            :title="entry.key"
          >{{ label(entry.key) }}<span
            v-if="entry.required && path[0]==='proxies' && path.length===2"
            class="text-error"
          > *</span></span>
          <v-spacer />
          <v-icon
            v-if="fieldHint(entry.key)"
            v-tooltip="fieldHint(entry.key)"
            icon="mdi-information-outline"
            size="small"
            tabindex="0"
            :aria-label="fieldHint(entry.key)"
          />
          <v-btn
            v-tooltip="tr('remove') + ' ' + entry.key"
            icon="mdi-delete-outline"
            size="x-small"
            variant="text"
            :aria-label="tr('remove') + ' ' + entry.key"
            @click="emit('remove', [...path, entry.key])"
          />
        </div>
        <ClashTree
          :path="[...path, entry.key]"
          :value="object[entry.key]!"
          :field="entry"
          :fields="nestedFields(entry)"
          :targets="targets"
          :context="context"
          @set="forwardSet"
          @remove="emit('remove', $event)"
          @insert="forwardInsert"
          @move="forwardMove"
        />
      </div>
      <div
        v-if="recommendations.length"
        class="clash-recommendations"
      >
        <span class="text-caption">{{ tr('recommendedFields') }}</span>
        <v-chip
          v-for="key in recommendations"
          :key="key"
          size="small"
          variant="tonal"
          @click="newKey=key;addField()"
        >
          {{ label(key) }} +
        </v-chip>
      </div>
      <div class="clash-add-field">
        <v-combobox
          v-model="newKey"
          :items="available.map(f => ({value:f.key,title:label(f.key) + ' (' + f.key + ')'}))"
          :return-object="false"
          :label="tr('addField')"
          density="compact"
          hide-details
          clearable
        />
        <v-select
          v-if="newKey && !knownField"
          v-model="newKind"
          :items="kindItems"
          :label="tr('valueKind')"
          density="compact"
          hide-details
        />
        <v-btn
          v-tooltip="tr('addField')"
          variant="tonal"
          :disabled="!canAdd"
          :aria-label="tr('addField')"
          @click="addField"
        >
          {{ tr('add') }}
        </v-btn>
      </div>
    </template>
    <template v-else-if="Array.isArray(value)">
      <div
        v-for="(item, index) in value"
        :key="index"
        class="clash-array-item"
      >
        <div class="clash-array-controls">
          <span class="text-caption">{{ index + 1 }}</span>
          <v-spacer />
          <v-btn
            v-tooltip="tr('up') + ' ' + (index + 1)"
            icon="mdi-chevron-up"
            size="x-small"
            variant="text"
            :aria-label="tr('up') + ' ' + (index + 1)"
            :disabled="index === 0"
            @click="emit('move', path, index, index - 1)"
          />
          <v-btn
            v-tooltip="tr('down') + ' ' + (index + 1)"
            icon="mdi-chevron-down"
            size="x-small"
            variant="text"
            :aria-label="tr('down') + ' ' + (index + 1)"
            :disabled="index === value.length - 1"
            @click="emit('move', path, index, index + 1)"
          />
          <v-btn
            v-tooltip="tr('remove') + ' ' + (index + 1)"
            icon="mdi-delete-outline"
            size="x-small"
            variant="text"
            :aria-label="tr('remove') + ' ' + (index + 1)"
            @click="emit('remove', [...path, index])"
          />
        </div>
        <ClashTree
          :path="[...path, index]"
          :value="item"
          :field="collectionField(field, String(index))"
          :fields="listFields"
          :targets="targets"
          :context="context"
          @set="forwardSet"
          @remove="emit('remove', $event)"
          @insert="forwardInsert"
          @move="forwardMove"
        />
      </div>
      <div class="clash-add-field">
        <v-select
          v-if="!elementKind"
          v-model="itemKind"
          :items="listKindItems"
          :label="tr('valueKind')"
          density="compact"
          hide-details
        />
        <v-btn
          variant="tonal"
          prepend-icon="mdi-plus"
          @click="emit('insert', path, value.length, initial(elementKind ?? itemKind))"
        >
          {{ tr('add') }}
        </v-btn>
      </div>
    </template>
    <v-switch
      v-else-if="typeof value === 'boolean'"
      :model-value="value"
      :label="field ? undefined : inputLabel"
      :aria-label="inputLabel"
      density="compact"
      hide-details
      @update:model-value="emit('set', path, Boolean($event))"
    />
    <v-combobox
      v-else-if="field?.choices?.length || referenceChoices !== undefined"
      :model-value="String(value ?? '')"
      :items="choiceItems"
      :return-object="false"
      :label="field ? undefined : inputLabel"
      :aria-label="inputLabel"
      density="compact"
      hide-details
      @update:model-value="emit('set', path, String($event ?? ''))"
    />
    <v-text-field
      v-else-if="typeof value === 'number'"
      :model-value="value"
      :label="field ? undefined : inputLabel"
      :aria-label="inputLabel"
      type="number"
      density="compact"
      hide-details="auto"
      :error-messages="numberError ? tr('invalidFieldNumber') : []"
      @update:model-value="setNumber"
    />
    <v-text-field
      v-else-if="value !== null"
      :model-value="String(value)"
      :label="field ? undefined : inputLabel"
      :aria-label="inputLabel"
      :type="secretField ? 'password' : 'text'"
      density="compact"
      hide-details
      @update:model-value="emit('set', path, String($event ?? ''))"
    />
    <div
      v-else
      class="clash-add-field"
    >
      <span class="text-caption">null</span>
      <v-select
        v-model="newKind"
        :items="kindItems"
        :label="tr('valueKind')"
        density="compact"
        hide-details
      />
      <v-btn
        variant="tonal"
        @click="emit('set', path, initial(newKind))"
      >
        {{ tr('apply') }}
      </v-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, type PropType } from 'vue'
import { asMap, mapping, type Mapping, type Path, type Value } from './model'
import { schema, type Field, type Kind } from './schema'
import { serviceTypes } from './domain'
import { numberValue, collectionField, itemKinds } from './fieldValues'
import { useClashText } from './messages'
import { useFieldHint } from './presentation'
import { recommendedFields } from './recommendations'
import { applicableFields, choiceTerm, fieldChoices, fieldTerm, kindOptions, kindTerm, referenceOptions } from './workflow'

// A union that contains Boolean before String casts an empty string prop to true.
// The YAML value is intentionally uncoerced, including '', null, false and zero.
const props = defineProps({
  path: { type: Array as PropType<Path>, required: true },
  value: { type: null as unknown as PropType<Value>, required: true },
  field: { type: Object as PropType<Field>, default: undefined },
  fields: { type: Array as PropType<Field[]>, default: () => [] },
  targets: { type: Array as PropType<string[]>, default: () => [] },
  context: { type: Object as PropType<Mapping>, default: () => ({}) },
  onlyFields: { type: Boolean, default: false },
  blockedKeys: { type: Array as PropType<string[]>, default: () => [] },
})
const emit = defineEmits<{
  set: [path: Path, value: Value]
  remove: [path: Path]
  insert: [path: Path, index: number, value: Value]
  move: [path: Path, from: number, to: number]
}>()
const tr = useClashText()
const fieldHint = useFieldHint()
const kindItems = computed(() => kindOptions.map(value => ({ value, title: tr(kindTerm(value)) })))
const listKindItems = computed(() => itemKinds(props.field, kindOptions).map(value => ({ value, title: tr(kindTerm(value)) })))
const newKey = ref<string | null>(null)
const newKind = ref<Kind>('string')
const itemKind = ref<Kind>('string')
const numberError = ref(false)
const elementKind = computed(() => props.field?.itemKind ?? collectionField(props.field, '')?.kind)
const listFields = computed(() => schema[props.field?.itemSchema ?? (props.field?.sourceType ?? '').replace(/^\[\]/, '')] ?? [])
const object = computed(() => asMap(props.value))
const isObject = computed(() => mapping(props.value))
const fieldMap = computed(() => new Map(props.fields.map(f=>[f.key,f])))
const present = computed(() => Object.keys(object.value)
  .filter(key=>!props.onlyFields || fieldMap.value.has(key))
  .map(key=>fieldMap.value.get(key) ?? collectionField(props.field, key) ?? {key,kind:kindOf(object.value[key])}))
const available = computed(() => applicableFields(props.path, props.fields, object.value).filter(f=>!Object.hasOwn(object.value,f.key)))
const recommendations = computed(() => recommendedFields(props.path, object.value).filter(key => available.value.some(field => field.key === key)))
const knownField = computed(() => newKey.value ? fieldMap.value.get(newKey.value) ?? collectionField(props.field, newKey.value) : undefined)
const canAdd = computed(() => !!newKey.value?.trim() && !Object.hasOwn(object.value,newKey.value.trim()) && !props.blockedKeys.includes(newKey.value.trim()) && (!props.onlyFields || !!knownField.value))
function label(key: string, path: Path = props.path): string { const term = key === 'type' && path[0] === 'proxies' && serviceTypes.includes(String(object.value.type)) ? 'actionMember' : fieldTerm(path,key); return term ? tr(term) : key }
const inputLabel = computed(() => typeof props.path.at(-1) === 'number' ? label(String(props.path.at(-2)),props.path.slice(0,-2)) : label(props.field?.key ?? String(props.path.at(-1)),props.path.slice(0,-1)))
const referenceChoices = computed(() => referenceOptions(props.path,props.context,props.targets))
const choiceItems = computed(() => (props.field?.choices ? fieldChoices(props.path,props.field,props.context) : referenceChoices.value ?? []).map(value => {
  const term=choiceTerm(props.path.slice(0,-1),props.field?.key ?? String(props.path.at(-1)),value)
  return {value,title:term ? tr(term) + ' (' + value + ')' : value}
}))
const secretField = computed(() => /password|secret|private-key|token/i.test(String(props.path.at(-1))))
function kindOf(value: Value | undefined): Kind {
  if (value === null || value === undefined) return 'null'
  if (Array.isArray(value)) return 'list'
  if (mapping(value)) return 'map'
  return typeof value as Kind
}
function initial(kind: Kind): Value {
  if (kind === 'map') return {}
  if (kind === 'list') return []
  if (kind === 'boolean') return false
  if (kind === 'number') return 0
  if (kind === 'null') return null
  return ''
}
function nestedFields(field: Field): Field[] {
  return schema[(field.sourceType ?? '').replace(/^\*/,'')] ?? []
}
function addField() {
  if (!canAdd.value || !newKey.value) return
  const field = knownField.value ?? collectionField(props.field, newKey.value.trim())
  emit('set', [...props.path,newKey.value.trim()], field?.choices?.[0] ?? initial(field?.kind ?? newKind.value))
  newKey.value = null
}
function setNumber(value: unknown) {
  if (value === '' || value === null || value === undefined) return
  const num = numberValue(props.field, value)
  numberError.value = num === undefined
  if (num !== undefined) emit('set',props.path,num)
}
function forwardSet(path:Path,value:Value) { emit('set',path,value) }
function forwardInsert(path:Path,index:number,value:Value) { emit('insert',path,index,value) }
function forwardMove(path:Path,from:number,to:number) { emit('move',path,from,to) }
</script>

<style scoped>
.clash-tree { display: grid; gap: 8px; min-width: 0; }
.clash-map { grid-template-columns: repeat(auto-fit,minmax(min(100%,210px),1fr)); align-items:start; }
.clash-map > .clash-field-wide, .clash-map > .clash-add-field, .clash-map > .clash-recommendations { grid-column:1/-1; }
.clash-recommendations { display:flex; flex-wrap:wrap; align-items:center; gap:6px; }
.clash-field, .clash-array-item { border: 1px solid rgba(var(--v-border-color),var(--v-border-opacity)); border-radius: 7px; padding: 8px; min-width: 0; }
.clash-field-heading, .clash-array-controls, .clash-add-field { display: flex; align-items: center; gap: 6px; min-width: 0; flex-wrap: wrap; }
.clash-field-heading { margin-bottom: 4px; }
.clash-key { font-family: monospace; overflow-wrap: anywhere; font-weight: 500; font-size: .83rem; }
.clash-add-field > :deep(.v-input) { min-width: 110px; flex: 1 1 160px; }
.clash-field > .clash-tree:has(.clash-field), .clash-array-item > .clash-tree:has(.clash-field) { padding-inline-start: 4px; }
</style>
