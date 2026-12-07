<template>
  <div class="clash-member-composer">
    <v-autocomplete
      :model-value="selection('group')"
      :items="options('group')"
      :label="tr('nestedGroups')"
      multiple
      chips
      closable-chips
      hide-details
      @update:model-value="select('group', $event)"
    />
    <v-autocomplete
      v-if="showConnections"
      :model-value="selection('connection')"
      :items="options('connection')"
      :label="tr('namedConnections')"
      :return-object="false"
      multiple
      chips
      closable-chips
      hide-details
      @update:model-value="select('connection', $event)"
    />
    <v-autocomplete
      :model-value="selection('action')"
      :items="options('action')"
      :label="tr('routingChoices')"
      multiple
      chips
      closable-chips
      hide-details
      @update:model-value="select('action', $event)"
    />
    <v-expansion-panels
      v-if="members.length > 1"
      variant="accordion"
    >
      <v-expansion-panel :title="tr('memberOrder')">
        <v-expansion-panel-text>
          <v-list density="compact">
            <v-list-item
              v-for="(name, index) in members"
              :key="index"
              :title="name"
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
        </v-expansion-panel-text>
      </v-expansion-panel>
    </v-expansion-panels>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { memberCatalog, memberOptions, replaceMembers, type MemberKind } from './domain'
import { strings, type Mapping, type Path, type Value } from './model'
import { useClashText } from './messages'
import { scalarText } from './validationUtils'

const props = defineProps<{ value: Mapping; path: Path; context: Mapping; noDefault: boolean }>()
const emit = defineEmits<{ set: [path: Path, value: Value]; remove: [path: Path]; move: [path: Path, from: number, to: number] }>()
const tr = useClashText()
const catalog = computed(() => memberCatalog(props.context, props.noDefault))
const allowed = computed(() => memberOptions(catalog.value, props.context, scalarText(props.value.name), props.noDefault))
const members = computed(() => strings(props.value.proxies))
function category(name: string): MemberKind {
  const kind = catalog.value.find(member => member.name === name)?.kind
  return kind === 'group' || kind === 'action' ? kind : 'connection'
}
function selection(kind: MemberKind) { return members.value.filter(name => category(name) === kind) }
function actionTitle(name: string) {
  if (name === 'DIRECT') return tr('directConnection')
  if (name === 'REJECT') return tr('rejectConnection')
  return name
}
function options(kind: MemberKind) {
  return allowed.value.filter(member => member.kind === kind).map(member => ({
    value: member.name, title: kind === 'action' ? actionTitle(member.name) : member.name,
  }))
}
const showConnections = computed(() => options('connection').length > 0 || selection('connection').length > 0)
function select(kind: MemberKind, names: string[]) {
  emit('set', [...props.path, 'proxies'], replaceMembers(members.value, names, name => category(name) === kind))
}
</script>

<style scoped>
.clash-member-composer { display:grid; gap:12px; min-width:0; }
.clash-member-composer :deep(.v-list-item-title) { white-space:normal; overflow-wrap:anywhere; }
</style>
