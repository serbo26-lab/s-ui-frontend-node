<template>
  <v-row align="center">
    <v-col cols="auto">
      <v-btn
        prepend-icon="mdi-plus"
        variant="outlined"
        :disabled="!available.length || !nodes.length || !!adding"
        @click="adding = true"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </v-col>
    <v-col v-if="failed || store.failed">
      <v-btn @click="load(); store.load()">
        {{ $t('nodes.retry') }}
      </v-btn>
    </v-col>
    <v-col v-else-if="!loading && !store.loading && (!profiles.length || !nodes.length)">
      {{ $t('warp.needs') }}
    </v-col>
  </v-row>
  <v-row
    v-if="adding"
    align="center"
  >
    <v-col
      cols="12"
      sm="4"
    >
      <v-select
        v-model="selected"
        :items="available"
        item-title="tag"
        item-value="id"
        label="WARP-AWG"
        hide-details
      />
    </v-col>
    <v-col
      cols="12"
      sm="6"
    >
      <v-select
        v-model="targets"
        multiple
        chips
        :items="nodes"
        :label="$t('nodes.title')"
        hide-details
      />
    </v-col>
    <v-col cols="auto">
      <v-btn
        icon="mdi-check"
        v-tooltip:top="$t('actions.apply')"
        :aria-label="$t('actions.apply')"
        :disabled="!selected || !targets.length"
        @click="add"
      />
      <v-btn
        icon="mdi-close"
        v-tooltip:top="$t('actions.close')"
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
      sm="4"
    >
      <v-select
        :model-value="profile"
        :items="profiles.filter(p => p.id === profile || !used.includes(p.id))"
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
      sm="6"
    >
      <v-select
        :model-value="current(profile)"
        multiple
        chips
        closable-chips
        :items="nodes"
        :label="$t('nodes.title')"
        :disabled="store.failed || !store.loaded"
        hide-details
        @update:model-value="update(profile, $event)"
      />
    </v-col>
    <v-col cols="auto">
      <v-btn
        v-tooltip:top="$t('actions.del')"
        :aria-label="$t('actions.del')"
        icon="mdi-delete"
        @click="update(profile, [])"
      />
    </v-col>
  </v-row>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import Nodes from '@/features/nodes/state/nodes'
import { isManagedNode } from '@/features/nodes/types/nodes'
import { useProfiles } from './api'
import { setNodes, type Chain } from './types'

const draft = defineModel<string>({ required: true })
const adding = defineModel<boolean>('adding', { required: true })
const store = Nodes()
const { profiles, failed, loading, load } = useProfiles()
const nodes = computed(() => store.nodes.flatMap(n =>
  isManagedNode(n) && n.id ? [{ title: n.name, value: n.id }] : []))
const rows = computed<Chain[]>(() => JSON.parse(draft.value))
const used = computed(() => [...new Set(rows.value.map(c => c.profile_id))])
const available = computed(() => profiles.value.filter(p => !used.value.includes(p.id)))
const selected = ref<number>()
const targets = ref<number[]>([])
const current = (id: number) => rows.value.filter(c => c.profile_id === id).map(c => c.node_id)

function update(profile: number, ids: number[]) {
  draft.value = JSON.stringify(setNodes(rows.value, profile, ids))
}
function replace(profile: number, next: number) {
  draft.value = JSON.stringify(setNodes(setNodes(rows.value, profile, []), next, current(profile)))
}
function add() {
  if (!selected.value || !targets.value.length) return
  update(selected.value, targets.value)
  cancel()
}
function cancel() {
  selected.value = undefined
  targets.value = []
  adding.value = false
}
onMounted(() => store.load())
</script>
