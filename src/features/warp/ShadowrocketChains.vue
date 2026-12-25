<template>
  <div
    class="mt-4"
    data-testid="sr-chains"
  >
    <v-divider />
    <v-row
      align="center"
      no-gutters
      class="mt-3 mb-2"
    >
      <v-col>
        <h3 class="text-subtitle-1 font-weight-medium">
          {{ $t('warp.chains') }} · <bdi dir="ltr">WARP-AWG → VLESS</bdi>
        </h3>
      </v-col>
      <v-col cols="auto">
        <v-btn
          variant="text"
          size="small"
          :prepend-icon="detailsOpen ? 'mdi-chevron-up' : 'mdi-information-outline'"
          data-testid="sr-chain-details"
          :aria-expanded="detailsOpen"
          @click="detailsOpen = !detailsOpen"
        >
          {{ $t('warp.srDetails') }}
        </v-btn>
      </v-col>
    </v-row>
    <p
      class="text-body-2 mb-2"
      data-testid="sr-chain-short-warning"
    >
      <v-icon
        icon="mdi-alert-outline"
        color="warning"
        size="small"
        class="me-1"
      />
      {{ $t('warp.srSelectionShort') }}
    </p>
    <v-alert
      v-if="detailsOpen"
      class="mb-3"
      variant="tonal"
      density="compact"
      type="warning"
    >
      <p class="mb-2">
        {{ $t('warp.srHint') }}
      </p>
      <p
        v-if="warpOnly !== undefined"
        class="mb-2"
      >
        {{ $t('warp.srScopeHint') }}
      </p>
      <p class="mb-2">
        {{ $t('warp.srSelection') }}
      </p>
      <p>{{ $t('warp.srWarning') }}</p>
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
        class="text-body-2 text-medium-emphasis mb-2"
      >
        {{ $t('warp.srNeeds') }}
      </p>
      <template v-else>
        <p
          v-if="!lists.node_id.length"
          class="text-body-2 text-medium-emphasis mb-2"
          data-testid="sr-chain-no-nodes"
        >
          {{ $t('warp.srNoNodes') }}
        </p>
        <p
          v-if="!lists.inbound_id.length"
          class="text-body-2 text-medium-emphasis mb-2"
        >
          {{ $t('warp.srNoLocal') }}
        </p>
      </template>
      <v-row
        v-for="group in visibleFields.length ? groups : []"
        :key="group.id"
        :data-testid="'sr-chains-profile-' + group.id"
        align="center"
      >
        <v-col
          cols="12"
          :md="visibleFields.length === 3 ? 3 : 4"
          class="text-break"
          :data-testid="'sr-chain-tag-' + group.id"
        >
          <bdi>{{ group.tag }}</bdi>
          <div
            v-if="group.inbound_id.stale || group.node_id.stale || group.warpOnly.stale"
            class="text-caption text-medium-emphasis"
          >
            {{ $t('warp.srStale') }}
          </div>
        </v-col>
        <v-col
          v-for="field in visibleFields"
          :key="field.key"
          cols="12"
          sm="6"
          :md="visibleFields.length === 3 ? 3 : 4"
        >
          <AssignmentSelect
            v-if="group[field.key].choices.length"
            :data-testid="'sr-chains-' + field.name + '-' + group.id"
            :model-value="group[field.key].selected"
            :items="group[field.key].choices"
            :label="$t(field.label)"
            :disabled="disabled"
            closable-chips
            @update:model-value="update(group.id, field.key, $event)"
          />
          <div
            v-else
            :data-testid="'sr-chains-empty-' + field.name + '-' + group.id"
            class="text-body-2 text-medium-emphasis"
            :aria-label="$t(field.label) + ' · ' + $t('warp.srNoTargets')"
          >
            {{ $t(field.label) }}: {{ visibleFields.length === 1 ? $t('warp.srNoTargets') : '—' }}
          </div>
        </v-col>
      </v-row>
    </template>
  </div>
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
// Do not draw an entire empty column when no profile can select or clear a target.
const visibleFields = computed(() => fields.value.filter(field => groups.value.some(group => group[field.key].choices.length)))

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
