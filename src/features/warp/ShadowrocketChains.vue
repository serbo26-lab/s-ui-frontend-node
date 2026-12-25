<template>
  <v-card
    variant="outlined"
    class="pa-4 mt-4"
    data-testid="sr-chains"
  >
    <h3 class="text-subtitle-1 font-weight-medium">
      {{ $t('warp.chains') }} · <bdi dir="ltr">Shadowrocket → WARP-AWG → VLESS</bdi>
    </h3>
    <p class="text-body-2 mb-3">
      {{ $t('warp.srHint') }}
    </p>
    <p
      v-if="warpOnly !== undefined"
      class="text-body-2 mb-3"
    >
      {{ $t('warp.srScopeHint') }}
    </p>
    <v-alert
      class="mb-3"
      variant="tonal"
      density="compact"
      type="warning"
    >
      <p class="font-weight-medium mb-2">
        {{ $t('warp.srSelection') }}
      </p>
      <v-btn
        variant="text"
        size="small"
        class="px-0"
        :prepend-icon="detailsOpen ? 'mdi-chevron-up' : 'mdi-chevron-down'"
        data-testid="sr-chain-details"
        :aria-expanded="detailsOpen"
        @click="detailsOpen = !detailsOpen"
      >
        {{ $t('warp.srDetails') }}
      </v-btn>
      <p
        v-if="detailsOpen"
        class="mt-2"
      >
        {{ $t('warp.srWarning') }}
      </p>
    </v-alert>
    <v-alert
      v-if="!rows"
      type="error"
      :text="$t('warp.errors.shadowrocket_chain_invalid')"
    />
    <v-progress-linear
      v-else-if="busy"
      indeterminate
      :aria-label="$t('warp.chains')"
    />
    <v-btn
      v-else-if="loadError"
      data-testid="sr-chain-retry"
      :disabled="disabled"
      @click="load(); loadTargets()"
    >
      {{ $t('nodes.retry') }}
    </v-btn>
    <template v-else>
      <p
        v-if="!groups.length || (!lists.node_id.length && !lists.inbound_id.length)"
        class="text-body-2"
      >
        {{ $t('warp.srNeeds') }}
      </p>
      <section
        v-for="group in groups"
        :key="group.id"
        :data-testid="'sr-chains-profile-' + group.id"
        class="mt-4"
      >
        <h4 class="text-body-1 font-weight-medium text-break">
          <bdi>{{ group.tag }}</bdi>
        </h4>
        <p
          v-if="group.inbound_id.stale || group.node_id.stale || group.warpOnly.stale"
          class="text-caption"
        >
          {{ $t('warp.srStale') }}
        </p>
        <div class="chain-fields mt-2">
          <AssignmentSelect
            v-for="field in fields"
            :key="field.key"
            :data-testid="'sr-chains-' + field.name + '-' + group.id"
            :model-value="group[field.key].selected"
            :items="group[field.key].choices"
            :label="$t(field.label)"
            :disabled="disabled || !group[field.key].choices.length"
            closable-chips
            @update:model-value="update(group.id, field.key, $event)"
          />
        </div>
      </section>
    </template>
  </v-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import Nodes from '@/features/nodes/state/nodes'
import HttpUtils from '@/plugins/httputil'
import type { Inbound } from '@/types/inbounds'
import { useProfiles } from './api'
import { chainGroups, changeTarget, readAssignments, targetLists } from './shadowrocketChains'

const draft = defineModel<string>({ required: true })
const warpOnly = defineModel<string>('warpOnly')
const props = defineProps<{ disabled?: boolean }>()
const { t } = useI18n()
const store = Nodes()
const { profiles, failed, loading, load } = useProfiles()
const local = ref<Inbound[]>([])
const detailsOpen = ref(false)
const fetching = ref(false)
const unavailable = ref(false)
const busy = computed(() => loading.value || store.loading || fetching.value)
const loadError = computed(() => failed.value || store.failed || !store.loaded || unavailable.value)
const commonFields = [
  { key: 'inbound_id', name: 'local', label: 'client.inboundTags' },
  { key: 'node_id', name: 'nodes', label: 'nodes.title' },
] as const
const fields = computed(() => warpOnly.value === undefined ? commonFields : [
  commonFields[0],
  { ...commonFields[1], label: 'warp.srAllNodes' },
  { key: 'warpOnly', name: 'warp-only', label: 'warp.srWarpOnly' },
] as const)
const rows = computed(() => readAssignments(draft.value, warpOnly.value))
const lists = computed(() => targetLists(local.value, store.nodes, store.inbounds))
const groups = computed(() => rows.value ? chainGroups(rows.value, profiles.value, lists.value, t('warp.srUnavailable')) : [])

function update(profile: number, kind: typeof fields.value[number]['key'], ids: number[]) {
  if (props.disabled || busy.value || loadError.value || !rows.value) return
  const group = groups.value.find(g => g.id === profile)
  if (!group) return
  const next = changeTarget(rows.value, group, kind, ids)
  if (!next) return
  if (kind === 'warpOnly') warpOnly.value = JSON.stringify(next)
  else draft.value = JSON.stringify(next)
}

async function loadTargets() {
  fetching.value = true
  try {
    // A failed request must not be presented as a list of removed targets.
    const [msg] = await Promise.all([
      HttpUtils.get<{ inbounds: Inbound[] | null }>('api/inbounds', {}, { timeout: 30_000 }),
      store.load(),
    ])
    const list = msg.obj?.inbounds
    unavailable.value = !msg.success || (list !== null && !Array.isArray(list))
    if (!unavailable.value) local.value = list ?? []
  } catch {
    unavailable.value = true
  } finally {
    fetching.value = false
  }
}

onMounted(loadTargets)
</script>

<style scoped>
.chain-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 19rem), 1fr));
  gap: 1rem;
}
</style>
