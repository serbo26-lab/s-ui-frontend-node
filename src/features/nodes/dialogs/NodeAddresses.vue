<template>
  <v-dialog
    :model-value="visible"
    width="800"
    scrollable
    transition="dialog-bottom-transition"
    :persistent="busy"
    @update:model-value="!$event && emit('close')"
  >
    <v-card
      rounded="lg"
      :loading="busy"
    >
      <v-card-title>{{ $t('nodeUI.rotation.title') }}</v-card-title>
      <v-divider class="flex-0-0-auto" />
      <v-card-text class="pa-4">
        <v-container class="pa-0">
          <v-alert
            v-if="error || view?.pool?.last_error"
            type="error"
            variant="tonal"
            density="compact"
            class="mb-3"
          >
            {{ message(error || view?.pool?.last_error || '') }}
          </v-alert>
          <v-alert
            v-if="view && !view.supported"
            type="info"
            variant="tonal"
            density="compact"
          >
            {{ $t('nodeUI.errors.node_address_agent_update_required') }}
          </v-alert>
          <v-alert
            v-else-if="view && !view.managed_domain"
            type="info"
            variant="tonal"
            density="compact"
          >
            {{ $t('nodeUI.errors.node_address_managed_domain_required') }}
          </v-alert>
          <template v-if="view">
            <v-card
              elevation="0"
              class="border mb-4"
            >
              <v-card-text>
                <v-row
                  class="my-2"
                  no-gutters
                >
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    {{ $t('nodeUI.rotation.management') }}
                  </v-col>
                  <v-col class="text-break">
                    {{ view.management_ip || '—' }}
                  </v-col>
                </v-row>
                <v-row
                  class="my-2"
                  no-gutters
                >
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    {{ $t('nodeUI.rotation.published') }}
                  </v-col>
                  <v-col class="text-break">
                    {{
                      view.pool?.published_ip || '—'
                    }}
                  </v-col>
                </v-row>
                <v-row
                  v-if="pending"
                  class="my-2"
                  no-gutters
                >
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    {{ $t('nodeUI.states.pending') }}
                  </v-col>
                  <v-col class="text-break">
                    {{ pending.target_ip }}
                  </v-col>
                </v-row>
              </v-card-text>
            </v-card><v-card
              :subtitle="$t('nodeUI.rotation.title')"
              elevation="0"
              class="border mb-4"
            >
              <v-card-text>
                <v-row
                  class="mt-3"
                  align="center"
                >
                  <v-col>
                    <v-combobox
                      v-model="candidate"
                      :items="available"
                      :label="$t('in.addr')"
                      hide-details
                      clearable
                      :disabled="!editable"
                      @keydown.enter.prevent="add"
                    />
                  </v-col>
                  <v-col
                    cols="auto"
                    class="px-0"
                  >
                    <v-btn
                      v-tooltip="$t('actions.add')"
                      icon="mdi-plus"
                      variant="text"
                      :disabled="!editable || !canAdd"
                      :aria-label="$t('actions.add')"
                      @click="add"
                    />
                    <v-btn
                      v-tooltip="$t('nodeUI.rotation.refresh')"
                      icon="mdi-refresh"
                      variant="text"
                      :disabled="busy || !view.supported"
                      :aria-label="$t('nodeUI.rotation.refresh')"
                      @click="load(false, true)"
                    />
                  </v-col>
                </v-row>
                <v-table
                  density="compact"
                  class="mt-3"
                >
                  <thead>
                    <tr>
                      <th scope="col">
                        {{ $t('in.addr') }}
                      </th>
                      <th scope="col">
                        {{ $t('nodeUI.rotation.automatic') }}
                      </th>
                      <th scope="col">
                        {{ $t('actions.action') }}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr
                      v-for="(member, index) in members"
                      :key="member.ip"
                    >
                      <td class="text-no-wrap">
                        {{ member.ip }}
                      </td>
                      <td>
                        <v-checkbox
                          v-model="member.rotate"
                          hide-details
                          density="compact"
                          :disabled="!editable"
                          :aria-label="$t('nodeUI.rotation.automatic')"
                        />
                      </td>
                      <td class="text-end text-no-wrap">
                        <v-btn
                          v-tooltip="$t('nodeUI.rotation.up')"
                          icon="mdi-arrow-up"
                          size="small"
                          variant="text"
                          :disabled="!editable || index === 0"
                          :aria-label="$t('nodeUI.rotation.up')"
                          @click="move(index, -1)"
                        />
                        <v-btn
                          v-tooltip="$t('nodeUI.rotation.down')"
                          icon="mdi-arrow-down"
                          size="small"
                          variant="text"
                          :disabled="!editable || index === members.length - 1"
                          :aria-label="$t('nodeUI.rotation.down')"
                          @click="move(index, 1)"
                        />
                        <v-btn
                          v-tooltip="$t('nodeUI.rotation.publish')"
                          icon="mdi-swap-horizontal"
                          size="small"
                          variant="text"
                          :disabled="
                            !editable ||
                              dirty ||
                              !view.pool ||
                              member.ip === view.pool.published_ip
                          "
                          :aria-label="$t('nodeUI.rotation.publish')"
                          @click="publish(member.ip)"
                        />
                        <v-btn
                          v-tooltip="$t('actions.del')"
                          icon="mdi-delete"
                          size="small"
                          variant="text"
                          :disabled="
                            !editable || member.ip === view.pool?.published_ip
                          "
                          :aria-label="$t('actions.del')"
                          @click="members.splice(index, 1)"
                        />
                      </td>
                    </tr>
                  </tbody>
                </v-table>
              </v-card-text>
            </v-card>
            <v-card
              :subtitle="$t('nodeUI.rotation.automatic')"
              elevation="0"
              class="border mb-4"
            >
              <v-card-text>
                <v-row>
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    <v-switch
                      v-model="automatic"
                      color="primary"
                      :disabled="!view.supported || !view.managed_domain || busy || (!!view.pool?.pending_id && !automatic)"
                      :label="$t('nodeUI.rotation.automatic')"
                      hide-details
                      @update:model-value="toggleAutomatic"
                    />
                  </v-col>
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    <v-select
                      v-model="method"
                      :items="methods"
                      :disabled="!editable || !automatic"
                      :label="$t('nodeUI.rotation.method')"
                      hide-details
                    />
                  </v-col>
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    <v-text-field
                      v-model.number="minutes"
                      type="number"
                      min="1"
                      max="525600"
                      :disabled="!editable || !automatic"
                      :label="$t('nodeUI.rotation.interval')"
                      hide-details
                    />
                  </v-col>
                </v-row>
                <v-row
                  v-if="view.pool?.automatic && view.pool.next_switch_at"
                  class="my-3"
                  no-gutters
                >
                  <v-col
                    cols="12"
                    sm="4"
                  >
                    {{ $t('nodeUI.rotation.next') }}
                  </v-col>
                  <v-col>{{ formatTime(view.pool.next_switch_at) }}</v-col>
                </v-row>
              </v-card-text>
            </v-card><v-expansion-panels
              v-if="view.changes.length"
              variant="accordion"
              class="mt-3"
            >
              <v-expansion-panel
                class="border rounded-lg"
                elevation="0"
              >
                <v-expansion-panel-title>
                  {{
                    $t('nodeUI.rotation.history')
                  }}
                </v-expansion-panel-title>
                <v-expansion-panel-text class="pt-3">
                  <v-divider class="mb-3" />
                  <v-table density="compact">
                    <thead>
                      <tr>
                        <th scope="col">
                          {{ $t('nodeUI.rotation.time') }}
                        </th>
                        <th scope="col">
                          {{ $t('in.addr') }}
                        </th>
                        <th scope="col">
                          {{ $t('nodes.status') }}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr
                        v-for="change in view.changes"
                        :key="change.id"
                      >
                        <td>{{ formatTime(change.created_at) }}</td>
                        <td>{{ change.target_ip }}</td>
                        <td>
                          {{ $t('nodeUI.rotation.states.' + change.state) }}
                        </td>
                      </tr>
                    </tbody>
                  </v-table>
                </v-expansion-panel-text>
              </v-expansion-panel>
            </v-expansion-panels>
          </template>
        </v-container>
      </v-card-text>
      <v-divider />
      <v-card-actions>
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
          :disabled="!editable || !dirty || !valid"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Http from '@/plugins/httputil'
import { nodeErrorCode } from '@/features/nodes/types/nodeErrors'
import { validAddress } from '@/features/nodes/types/nodeAddresses'
import type {
  AddressMember,
  NodeAddresses,
} from '@/features/nodes/types/nodeAddresses'
import type { NodeRecord } from '@/features/nodes/types/nodes'

const props = defineProps<{ visible: boolean; node: NodeRecord }>()
const emit = defineEmits<{ close: []; saved: [] }>()
const { t, te, locale } = useI18n()
const view = ref<NodeAddresses>(),
  members = ref<AddressMember[]>([]),
  candidate = ref<string | null>(null)
const automatic = ref(false),
  method = ref<'sequential' | 'random'>('sequential'),
  minutes = ref(60)
const version = ref(0),
  baseline = ref(''),
  busy = ref(false),
  error = ref('')
let timer: ReturnType<typeof setInterval> | undefined,
  ticket = 0
const pending = computed(() =>
  view.value?.changes.find(
    (change) => change.id === view.value?.pool?.pending_id,
  ),
)
const editable = computed(
  () =>
    !!view.value?.supported &&
    view.value.managed_domain &&
    !view.value.pool?.pending_id &&
    !busy.value,
)
const snapshot = () =>
  JSON.stringify([members.value, automatic.value, method.value, minutes.value])
const dirty = computed(() => snapshot() !== baseline.value)
const available = computed(
  () =>
    view.value?.inventory
      .filter(
        (address) =>
          address.up &&
          !members.value.some((member) => member.ip === address.ip),
      )
      .map((address) => address.ip) ?? [],
)
const canAdd = computed(
  () =>
    typeof candidate.value === 'string' &&
    validAddress(candidate.value) &&
    !members.value.some((member) => member.ip === candidate.value?.trim()) &&
    members.value.length < 128,
)
const valid = computed(
  () =>
    members.value.length > 0 &&
    Number.isInteger(minutes.value) &&
    minutes.value >= 1 &&
    minutes.value <= 525600,
)
const methods = computed(() => [
  { title: t('nodeUI.rotation.sequential'), value: 'sequential' },
  { title: t('nodeUI.rotation.random'), value: 'random' },
])
function message(raw: string) {
  const code = nodeErrorCode(raw)
  return te('nodeUI.errors.' + code)
    ? t('nodeUI.errors.' + code)
    : t('nodeUI.operationFailed') + ' (' + code + ')'
}
function formatTime(seconds: number) {
  const tags: Record<string, string> = { zhHans: 'zh-CN', zhHant: 'zh-TW' }
  return new Date(seconds * 1000).toLocaleString(
    tags[locale.value] ?? locale.value,
  )
}
function reset(value: NodeAddresses) {
  members.value = value.members.map((member) => ({ ...member }))
  automatic.value = value.pool?.automatic ?? false
  method.value = value.pool?.method ?? 'sequential'
  minutes.value = (value.pool?.interval_seconds ?? 3600) / 60
  version.value = value.pool?.version ?? 0
  baseline.value = snapshot()
}
async function load(resetForm = false, discover = false) {
  if (!props.visible || busy.value) return
  const current = ++ticket,
    id = props.node.id
  if (discover) busy.value = true
  try {
    const result = await Http.get<NodeAddresses>('api/node-addresses', {
      node_id: id,
      refresh: discover ? 1 : 0,
    })
    if (current !== ticket || !props.visible || id !== props.node.id) return
    if (!result.success) {
      error.value = result.msg || 'request_failed'
      return
    }
    const clean = resetForm || !dirty.value
    view.value = result.obj
    if (clean) reset(result.obj)
    error.value = ''
  } catch {
    if (current === ticket) error.value = 'request_failed'
  } finally {
    if (current === ticket) busy.value = false
  }
}
function add() {
  if (!editable.value || !canAdd.value || typeof candidate.value !== 'string')
    return
  members.value.push({ ip: candidate.value.trim(), rotate: true })
  candidate.value = null
}
function move(index: number, offset: number) {
  const target = index + offset
  if (!editable.value || target < 0 || target >= members.value.length) return
  const member = members.value.splice(index, 1)[0]!
  members.value.splice(target, 0, member)
}
async function mutate(path: string, data: object) {
  busy.value = true
  const current = ++ticket,
    id = props.node.id
  error.value = ''
  try {
    const result = await Http.post<NodeAddresses>(path, {
      data: JSON.stringify(data),
    })
    if (!props.visible || current !== ticket || id !== props.node.id) return
    if (result.success) {
      view.value = result.obj
      reset(result.obj)
      emit('saved')
    } else error.value = result.msg || 'request_failed'
  } catch {
    if (current === ticket) error.value = 'request_failed'
  } finally {
    if (current === ticket) busy.value = false
  }
}
async function save() {
  if (!editable.value || !valid.value) return
  await mutate('api/node-addresses', {
    node_id: props.node.id,
    expected_version: version.value,
    members: members.value,
    automatic: automatic.value,
    method: method.value,
    interval_seconds: minutes.value * 60,
  })
}
async function toggleAutomatic(value: boolean | null) {
  if (value !== false || !view.value?.pool?.pending_id) return
  await mutate('api/node-addresses', {
    action: 'pause', node_id: props.node.id, expected_version: view.value.pool.version,
  })
  automatic.value = view.value?.pool?.automatic ?? false
}
async function publish(ip: string) {
  if (!editable.value || dirty.value || !view.value?.pool) return
  await mutate('api/node-address-switch', {
    node_id: props.node.id,
    expected_version: view.value.pool.version,
    request_key: crypto.randomUUID(),
    ip,
  })
}
watch(
  [() => props.visible, () => props.node.id],
  () => {
    ticket++
    if (timer) clearInterval(timer)
    if (!props.visible) return
    view.value = undefined
    candidate.value = null
    baseline.value = snapshot()
    error.value = ''
    busy.value = false
    void load(true)
    timer = setInterval(() => {
      void load()
    }, 5000)
  },
  { immediate: true },
)
onUnmounted(() => {
  ticket++
  if (timer) clearInterval(timer)
})
</script>
