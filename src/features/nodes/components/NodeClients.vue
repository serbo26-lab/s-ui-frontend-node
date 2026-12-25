<template>
  <v-alert
    v-if="error"
    type="error"
    variant="tonal"
    class="mb-3"
    :text="error"
  />
  <v-combobox
    v-model="groups"
    :items="regularOptions"
    :list-props="{ class: 'client-name-list' }"
    :item-title="groupLabel"
    :label="$t('nodes.groups')"
    :rules="[validRegularGroups]"
    :disabled="saving"
    multiple
    chips
    closable-chips
    hide-details="auto"
  >
    <template #append>
      <v-btn
        v-tooltip:top="$t('actions.update')"
        variant="text"
        icon="mdi-refresh"
        :aria-label="$t('actions.update')"
        :disabled="saving || store.loading || store.writes > 0"
        @click.stop="reload"
      />
    </template>
  </v-combobox>
  <v-combobox
    v-if="supportsWarpOnly"
    v-model="warpGroups"
    :items="warpOptions"
    :list-props="{ class: 'client-name-list' }"
    :item-title="groupLabel"
    :label="$t('nodes.warpOnlyGroups')"
    :rules="[validWarpGroups]"
    :disabled="saving"
    multiple
    chips
    closable-chips
    hide-details="auto"
    class="mt-3"
  />
  <v-card
    :subtitle="$t('main.stats.title')"
    elevation="0"
    class="border my-3"
  >
    <v-card-text>
      <v-table density="compact">
        <tbody>
          <tr>
            <td class="pa-2">
              <v-icon
                icon="mdi-account-multiple"
                size="small"
              />
            </td>
            <td class="pa-2">
              {{ $t('pages.clients') }}
            </td>
            <td class="pa-2 text-end">
              {{ node.usage?.clients ?? '—' }}
            </td>
          </tr>
          <tr>
            <td class="pa-2">
              <v-icon
                icon="mdi-account-group"
                size="small"
              />
            </td>
            <td class="pa-2">
              {{ $t('nodes.groups') }}
            </td>
            <td class="pa-2 text-end">
              {{ node.usage?.groups ?? '—' }}
            </td>
          </tr>
        </tbody>
      </v-table>
    </v-card-text>
  </v-card>
</template>

<script setup lang="ts">
import { groupLabel } from '@/composables/clientGroups'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Data from '@/store/modules/data'
import Nodes from '../state/nodes'
import type { NodeRecord } from '../types/nodes'
import { nodeErrorCode } from '../types/nodeErrors'

const props = defineProps<{ node: NodeRecord; visible: boolean }>()
const store = Nodes()
const data = Data()
const { t } = useI18n()
const groups = ref<string[]>([])
const warpGroups = ref<string[]>([])
const supportsWarpOnly = ref(false)
const original = ref({ groups: [] as string[], warpGroups: [] as string[] })
const revision = ref(0)
const saving = ref(false)
const error = ref('')
const sorted = (values: string[]) => [...values].sort((a, b) => a.localeCompare(b))
const selection = computed(() => ({ groups: sorted(groups.value), warpGroups: sorted(warpGroups.value) }))
const changed = computed(() => JSON.stringify(selection.value) !== JSON.stringify(original.value))
const availableGroups = computed(() => sorted([...new Set([
  ...data.clients.map(client => client.group).filter(Boolean), ...store.nodes.flatMap(node => node.groups ?? []), ...groups.value, ...warpGroups.value,
])]))
const regularOptions = computed(() => availableGroups.value.filter(group => !warpGroups.value.includes(group)))
const warpOptions = computed(() => availableGroups.value.filter(group => !groups.value.includes(group)))
function validGroups(value: unknown, other: string[]): true | string {
  return Array.isArray(value) && value.every(group => typeof group === 'string' && group.trim().length > 0) &&
    new Set(value).size === value.length && value.every(group => !other.includes(group)) || t('error.invalidData')
}
const validRegularGroups = (value: unknown) => validGroups(value, warpGroups.value)
const validWarpGroups = (value: unknown) => validGroups(value, groups.value)
function reset(node: NodeRecord) {
  supportsWarpOnly.value = Array.isArray(node.warp_only_groups)
  warpGroups.value = sorted(node.warp_only_groups ?? [])
  groups.value = sorted((node.groups ?? []).filter(group => !warpGroups.value.includes(group)))
  original.value = selection.value
  revision.value = node.group_revision ?? 0
  error.value = ''
}
async function reload() {
  if (store.loading || store.writes) return
  const id = props.node.id
  saving.value = true
  try {
    await store.load()
    const node = store.nodes.find(node => node.id === id)
    if (!props.visible || props.node.id !== id) return
    if (node && !store.failed) reset(node)
    else error.value = t('nodes.loadFailed')
  } finally { saving.value = false }
}
async function save() {
  if (!props.node.id || !changed.value || validRegularGroups(groups.value) !== true || validWarpGroups(warpGroups.value) !== true || saving.value) return false
  const id = props.node.id
  saving.value = true
  error.value = ''
  try {
    const combined = sorted([...groups.value, ...warpGroups.value])
    const success = await store.saveGroups(id, revision.value, combined, supportsWarpOnly.value ? sorted(warpGroups.value) : undefined)
    if (success) {
      const current = store.nodes.find(node => node.id === id)
      if (current && props.node.id === id) reset(current)
    } else error.value = t(nodeErrorCode(store.lastSaveError) === 'node_groups_conflict' ? 'nodes.groupConflict' : 'nodes.saveFailed')
    return success
  } finally { saving.value = false }
}
watch([() => props.visible, () => props.node.id], ([visible]) => { if (visible) reset(props.node) }, { immediate: true })
defineExpose({ save, changed })
</script>
