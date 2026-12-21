<template>
  <v-row align="center">
    <v-col cols="auto">
      <v-btn
        prepend-icon="mdi-plus"
        variant="outlined"
        :disabled="loading || failed || !profiles.length || !hasTargets || adding"
        @click="adding = true"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </v-col>
    <v-col v-if="failed || store.failed || inboundError">
      <v-btn @click="load(); store.load(); loadInbounds()">
        {{ $t('nodes.retry') }}
      </v-btn>
    </v-col>
    <v-col v-else-if="!loading && !store.loading && !loadingInbounds && (!profiles.length || !hasTargets)">
      {{ $t('warp.needs') }}
    </v-col>
  </v-row>
  <v-row
    v-if="adding"
    align="center"
  >
    <v-col
      cols="12"
      sm="3"
    >
      <v-select
        v-model="selected"
        :items="profiles"
        item-title="tag"
        item-value="id"
        label="WARP-AWG"
        hide-details
      />
    </v-col>
    <v-col
      cols="12"
      sm="3"
    >
      <AssignmentSelect
        v-model="targets"
        closable-chips
        :items="nodes"
        :disabled="store.failed || !store.loaded"
        :label="$t('nodes.title')"
      />
    </v-col>
    <v-col
      cols="12"
      sm="3"
    >
      <AssignmentSelect
        v-model="local"
        closable-chips
        :items="inbounds"
        :disabled="inboundError || loadingInbounds"
        :label="$t('client.inboundTags')"
        :loading="loadingInbounds"
      />
    </v-col>
    <v-col cols="auto">
      <v-btn
        v-tooltip:top="$t('actions.apply')"
        icon="mdi-check"
        :aria-label="$t('actions.apply')"
        :disabled="!canAdd"
        @click="add"
      />
      <v-btn
        v-tooltip:top="$t('actions.close')"
        icon="mdi-close"
        :aria-label="$t('actions.close')"
        @click="cancel"
      />
    </v-col>
  </v-row>
  <v-row
    v-for="profile in used"
    :key="profile"
    align="center"
  >
    <v-col
      cols="12"
      sm="3"
    >
      <v-select
        :model-value="profile"
        :items="profiles"
        item-title="tag"
        item-value="id"
        label="WARP-AWG"
        :disabled="loading || failed || adding"
        hide-details
        @update:model-value="replace(profile, $event)"
      />
    </v-col>
    <v-col
      cols="12"
      sm="3"
    >
      <AssignmentSelect
        :model-value="current(profile)"
        closable-chips
        :items="nodes"
        :label="$t('nodes.title')"
        :disabled="store.failed || !store.loaded"
        @update:model-value="update(profile, $event)"
      />
    </v-col>
    <v-col
      cols="12"
      sm="3"
    >
      <AssignmentSelect
        :model-value="localIDs(profile)"
        closable-chips
        :items="inbounds"
        :label="$t('client.inboundTags')"
        :disabled="inboundError || loadingInbounds"
        @update:model-value="update(profile, current(profile), $event)"
      />
    </v-col>
    <v-col cols="auto">
      <v-btn
        v-tooltip:top="$t('actions.del')"
        :aria-label="$t('actions.del')"
        icon="mdi-delete"
        @click="update(profile, [], [])"
      />
    </v-col>
  </v-row>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import Data from '@/store/modules/data'
import Nodes from '@/features/nodes/state/nodes'
import { isManagedNode } from '@/features/nodes/types/nodes'
import { useProfiles } from './api'
import { mergeTargets, setTargets, type Chain } from './types'

const draft = defineModel<string>({ required: true })
const adding = defineModel<boolean>('adding', { required: true })
const store = Nodes()
const { profiles, failed, loading, load } = useProfiles()
const nodes = computed(() => store.nodes.flatMap(n =>
  isManagedNode(n) && n.id ? [{ title: n.name, value: n.id }] : []))
const rows = computed<Chain[]>(() => JSON.parse(draft.value))
const used = computed(() => [...new Set(rows.value.map(c => c.profile_id))])
const selected = ref<number>()
const targets = ref<number[]>([])
const local = ref<number[]>([])
const inbounds = ref<{ title: string; value: number }[]>([])
const inboundError = ref(false)
const loadingInbounds = ref(false)
const hasTargets = computed(() => nodes.value.length || inbounds.value.length)
const current = (id: number) => rows.value.flatMap(c => c.profile_id === id && c.node_id ? [c.node_id] : [])
const localIDs = (id: number) => rows.value.flatMap(c => c.profile_id === id && c.inbound_id ? [c.inbound_id] : [])

const canAdd = computed(() => {
  const id = selected.value
  if (!id) return false
  const assignedNodes = new Set(current(id))
  const assignedInbounds = new Set(localIDs(id))
  return targets.value.some(n => !assignedNodes.has(n)) || local.value.some(i => !assignedInbounds.has(i))
})

async function loadInbounds() {
  loadingInbounds.value = true
  try {
    const items = await Data().loadInbounds([])
    inbounds.value = items.filter(i => i.tag && (i as { users?: unknown }).users)
      .map(i => ({ title: i.tag, value: i.id }))
    inboundError.value = false
  } catch {
    inboundError.value = true
  } finally {
    loadingInbounds.value = false
  }
}

function update(profile: number, ids: number[], inboundIDs = localIDs(profile)) {
  draft.value = JSON.stringify(setTargets(rows.value, profile, ids, inboundIDs))
}
function replace(profile: number, next: number) {
  const rest = rows.value.filter(c => c.profile_id !== profile)
  draft.value = JSON.stringify(mergeTargets(rest, next, current(profile), localIDs(profile)))
}
function add() {
  if (!selected.value || !canAdd.value) return
  draft.value = JSON.stringify(mergeTargets(rows.value, selected.value, targets.value, local.value))
  cancel()
}
function cancel() {
  selected.value = undefined
  targets.value = []
  local.value = []
  adding.value = false
}
onMounted(() => {
  void store.load()
  void loadInbounds()
})
</script>
