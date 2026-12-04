<template>
  <v-dialog
    class="node-website-dialog"
    :model-value="visible"
    :persistent="busy"
    width="800"
    scrollable
    transition="dialog-bottom-transition"
    @update:model-value="!$event && emit('close')"
  >
    <v-card
      class="rounded-lg"
      :loading="busy || loading"
    >
      <v-card-title>{{ $t('nodeUI.website') }}</v-card-title>
      <v-divider />
      <v-card-text class="pa-4">
        <v-container class="pa-0">
          <v-card
            class="border mb-4"
            elevation="0"
          >
            <v-card-text>
              <v-row>
                <v-col
                  cols="12"
                  sm="4"
                >
                  <v-switch
                    v-model="enabled"
                    color="primary"
                    :label="$t('enable')"
                    :disabled="busy"
                    hide-details
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="8"
                >
                  <v-text-field
                    :model-value="targetDomain"
                    :label="$t('setting.domain')"
                    readonly
                    hide-details
                  />
                </v-col>
              </v-row>
              <v-row
                v-if="plan"
                class="text-body-2 mt-1"
                no-gutters
                aria-live="polite"
              >
                <v-col>{{ $t('nodes.status') }}</v-col>
                <v-col>{{ $t('nodes.state.' + websitePlanState(plan, enabled)) }}</v-col>
              </v-row>
            </v-card-text>
          </v-card>
          <v-card
            v-if="plan?.connections.length"
            class="border mt-3"
            elevation="0"
            :subtitle="$t('nodeUI.website')"
          >
            <v-card-text>
              <v-table
                v-if="plan?.connections.length"
                class="nodes-website-connections"
                density="compact"
              >
                <thead>
                  <tr>
                    <th scope="col">
                      {{ $t('objects.tag') }}
                    </th>
                    <th scope="col">
                      {{ $t('type') }}
                    </th>
                    <th scope="col">
                      {{ $t('in.port') }}
                    </th>
                    <th scope="col">
                      {{ $t('nodeUI.website') }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="connection in plan.connections"
                    :key="connection.id"
                  >
                    <td :data-label="$t('objects.tag')">
                      {{ connectionName(connection) }}
                    </td>
                    <td :data-label="$t('type')">
                      {{ connection.protocol }}
                    </td>
                    <td :data-label="$t('in.port')">
                      {{ connection.port || '-' }}
                    </td>
                    <td :data-label="$t('nodeUI.website')">
                      {{ $t(websiteConnectionState(connection)) }}
                    </td>
                  </tr>
                </tbody>
              </v-table>
            </v-card-text>
          </v-card>
          <v-alert
            v-if="error || planError"
            type="error"
            variant="tonal"
            class="mt-3"
          >
            {{ error || planError }}
          </v-alert>
        </v-container>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-btn
          v-if="planError"
          color="primary"
          variant="text"
          :disabled="busy || loading"
          @click="loadPlan"
        >
          {{ $t('nodes.retry') }}
        </v-btn>
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          :disabled="busy"
          @click="emit('close')"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="busy || enabled === !!target?.website"
          :loading="busy"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Nodes from '@/features/nodes/state/nodes'
import Http from '@/plugins/httputil'
import type { NodeInbound, NodeRecord } from '@/features/nodes/types/nodes'
import { nodeErrorCode } from '@/features/nodes/types/nodeErrors'
import { websiteConnectionState, websitePlanState } from '@/features/nodes/types/websitePlan'
import type { WebsiteConnectionPlan, WebsitePlan } from '@/features/nodes/types/websitePlan'
import { clone } from '@/features/nodes/types/nodeJSON'

const props = defineProps<{ visible: boolean; node: NodeRecord; domain: string; inbounds?: NodeInbound[] }>()
const emit = defineEmits<{ close: [] }>()
const { t, te } = useI18n()
const store = Nodes()
const busy = ref(false)
const loading = ref(false)
const enabled = ref(false)
const target = ref<NodeRecord>()
const error = ref('')
const planError = ref('')
const plan = ref<WebsitePlan>()
const targetDomain = ref('')
const targetInbounds = ref<NodeInbound[]>([])
let session = 0
let alive = true
let timer: ReturnType<typeof setInterval> | undefined
watch([() => props.visible, () => props.node.id], () => {
  session++
  if (timer) clearInterval(timer)
  loading.value = false
  busy.value = false
  plan.value = undefined
  planError.value = ''
  if (!props.visible) return
  target.value = { ...props.node }
  targetDomain.value = props.domain
  targetInbounds.value = clone(props.inbounds ?? [])
  enabled.value = !!props.node.website
  error.value = ''
  void loadPlan()
  timer = setInterval(() => { if (!planError.value) void loadPlan() }, 5000)
}, { immediate: true })

function connectionName(connection: WebsiteConnectionPlan): string {
  const inbound = targetInbounds.value.find(value => value.id === connection.id)
  return inbound?.display_name || inbound?.tag || connection.tag
}

function active(current: number, id: number | undefined): boolean {
  return alive && props.visible && current === session && id === props.node.id
}

async function loadPlan() {
  if (loading.value || busy.value || !alive || !props.visible) return
  const current = session, id = props.node.id
  loading.value = true
  try {
    const result = await Http.get<WebsitePlan>('api/node-website-plan', { id })
    if (!active(current, id)) return
    if (result.success && result.obj?.node_id === id) {
      plan.value = result.obj
      planError.value = ''
    } else planError.value = t('nodeUI.websitePlan.loadFailed')
  } catch {
    if (active(current, id)) planError.value = t('nodeUI.websitePlan.loadFailed')
  } finally {
    if (active(current, id)) loading.value = false
  }
}

async function save() {
  if (busy.value || !target.value) return
  busy.value = true
  const current = session, id = props.node.id
  error.value = ''
  try {
    const saved = await store.saveWebsite(target.value, enabled.value)
    if (!active(current, id)) return
    if (saved) emit('close')
    else {
      const key = 'nodeUI.errors.' + nodeErrorCode(store.lastSaveError)
      error.value = te(key) ? t(key) : t('nodes.saveFailed')
    }
  } finally {
    if (active(current, id)) busy.value = false
  }
}
onUnmounted(() => {
  alive = false
  session++
  if (timer) clearInterval(timer)
})
</script>
