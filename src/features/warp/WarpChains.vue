<template>
  <div class="text-body-2 mb-2">
    {{ $t(summary ? 'warp.chainSummary' : 'warp.chainHint') }}
  </div>
  <v-btn
    v-if="failed || store.failed || inboundError"
    @click="load(); store.load(); loadInbounds()"
  >
    {{ $t('nodes.retry') }}
  </v-btn>
  <div v-else-if="!summary && !loading && !store.loading && !loadingInbounds && (!profiles.length || (!nodes.length && !inbounds.length))">
    {{ $t('warp.needs') }}
  </div>
  <v-table
    v-if="summary"
    density="compact"
    class="mb-3"
  >
    <thead>
      <tr>
        <th scope="col">
          WARP-AWG
        </th>
        <th scope="col">
          {{ $t('client.inboundTags') }}
        </th>
        <th scope="col">
          {{ $t('nodes.title') }}
        </th>
      </tr>
    </thead>
    <tbody>
      <tr
        v-for="row in groups"
        :key="row.id"
      >
        <td>{{ row.tag }}</td>
        <td>{{ names(row.local, inbounds) }}</td>
        <td>{{ names(row.remote, nodes) }}</td>
      </tr>
    </tbody>
  </v-table>
  <template v-else>
    <v-row
      v-for="row in groups"
      :key="row.id"
      align="center"
    >
      <v-col
        cols="12"
        sm="4"
        class="text-break"
      >
        {{ row.tag }}
      </v-col>
      <v-col
        cols="12"
        sm="4"
      >
        <AssignmentSelect
          :model-value="row.local"
          closable-chips
          :items="inbounds"
          :label="$t('client.inboundTags')"
          :disabled="inboundError || loadingInbounds || (!inbounds.length && !row.local.length)"
          :loading="loadingInbounds"
          @update:model-value="update(row.id, row.remote, $event)"
        />
      </v-col>
      <v-col
        cols="12"
        sm="4"
      >
        <AssignmentSelect
          :model-value="row.remote"
          closable-chips
          :items="nodes"
          :label="$t('nodes.title')"
          :disabled="store.failed || !store.loaded || (!nodes.length && !row.remote.length)"
          @update:model-value="update(row.id, $event, row.local)"
        />
      </v-col>
    </v-row>
  </template>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import Data from '@/store/modules/data'
import Nodes from '@/features/nodes/state/nodes'
import { isManagedNode } from '@/features/nodes/types/nodes'
import { useProfiles } from './api'
import { setTargets, type Chain } from './types'

const draft = defineModel<string>({ required: true })
const props = defineProps<{ summary?: boolean }>()
const { t } = useI18n()
const store = Nodes()
const { profiles, failed, loading, load } = useProfiles()
const nodes = computed(() => store.nodes.flatMap(n =>
  isManagedNode(n) && n.id ? [{ title: label(n.name, n.enable), value: n.id }] : []))
const rows = computed<Chain[]>(() => JSON.parse(draft.value))
const groups = computed(() => {
  const tags = new Map(profiles.value.map(p => [p.id, p.tag]))
  const ids = new Set(rows.value.map(r => r.profile_id))
  if (!props.summary) {
    for (const id of tags.keys()) ids.add(id)
  }
  return [...ids].sort((a, b) => a - b).map(id => {
    const targets = rows.value.filter(r => r.profile_id === id)
    return {
      id,
      tag: tags.get(id) ?? 'WARP-AWG #' + id,
      local: targets.flatMap(r => r.inbound_id ? [r.inbound_id] : []),
      remote: targets.flatMap(r => r.node_id ? [r.node_id] : []),
    }
  })
})
type Item = { title: string; value: number }
const inbounds = ref<Item[]>([])
const inboundError = ref(false)
const loadingInbounds = ref(false)

function names(ids: number[], items: Item[]) {
  return ids.map(id => items.find(i => i.value === id)?.title ?? '#' + id).join(', ') || '—'
}

function label(title: string, enabled?: boolean) {
  return enabled === false ? title + ' (' + t('warp.disabledTarget') + ')' : title
}

async function loadInbounds() {
  loadingInbounds.value = true
  try {
    const items = await Data().loadInbounds([])
    inbounds.value = items.filter(i => i.tag && (i as { users?: unknown }).users)
      .map(i => ({ title: label(i.tag, i.enable), value: i.id }))
    inboundError.value = false
  } catch {
    inboundError.value = true
  } finally {
    loadingInbounds.value = false
  }
}

function update(profile: number, ids: number[], inboundIDs: number[]) {
  draft.value = JSON.stringify(setTargets(rows.value, profile, ids, inboundIDs))
}
onMounted(() => {
  void store.load()
  void loadInbounds()
})
</script>
