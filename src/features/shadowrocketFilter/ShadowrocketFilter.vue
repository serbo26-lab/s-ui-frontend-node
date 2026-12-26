<template>
  <v-expansion-panels
    v-model="expanded"
    variant="accordion"
    class="mt-4"
  >
    <v-expansion-panel
      value="filter"
      data-testid="sr-filter"
    >
      <v-expansion-panel-title data-testid="sr-filter-toggle">
        {{ t('srFilter.title') }}
        <v-spacer />
        <v-chip
          size="small"
          class="me-3"
          :color="statusColor"
        >
          {{ status }}
        </v-chip>
      </v-expansion-panel-title>
      <v-expansion-panel-text eager>
        <div data-testid="sr-filter-content">
          <v-alert
            v-if="!policy"
            type="error"
            variant="tonal"
            :text="t('srFilter.invalid')"
          />
          <template v-else>
            <v-switch
              v-tooltip:top="t('srFilter.explain')"
              data-testid="sr-filter-enable"
              color="primary"
              hide-details
              :model-value="policy.enabled"
              :label="t('srFilter.enable')"
              :disabled="disabled"
              @update:model-value="toggle($event === true)"
            />
            <v-alert
              v-if="policy.enabled && !policy.allow.length"
              data-testid="sr-filter-empty"
              type="warning"
              variant="tonal"
              density="compact"
              :text="t('srFilter.blockAll')"
            />
            <v-alert
              v-if="oversize"
              type="error"
              variant="tonal"
              density="compact"
              :text="t('srFilter.full')"
            />
            <h4
              v-tooltip:top="t('srFilter.dependencies')"
              class="text-subtitle-2 mt-4 mb-2"
            >
              {{ t('srFilter.approvals') }} · {{ policy.allow.length }}
            </h4>
            <PermitRows
              v-if="policy.allow.length"
              data-testid="sr-filter-allow"
              :disabled="disabled"
              :allow="policy.allow"
              @remove="remove"
            />
            <p
              v-else
              class="text-body-2 text-medium-emphasis"
            >
              {{ t('srFilter.start') }}
            </p>
            <v-divider class="my-4" />
            <h4 class="text-subtitle-1 font-weight-medium">
              {{ t('srFilter.preview') }}
            </h4>
            <div class="filter-picker d-flex align-center flex-wrap">
              <v-autocomplete
                v-model="client"
                v-tooltip:top="t('srFilter.snapshot')"
                data-testid="sr-filter-client"
                :label="t('srFilter.client')"
                :items="clients"
                :list-props="{ class: 'client-name-list' }"
                :disabled="disabled"
                clearable
                hide-details
                density="compact"
                variant="solo-filled"
              />
              <v-btn
                data-testid="sr-filter-refresh"
                variant="outlined"
                prepend-icon="mdi-refresh"
                :disabled="disabled || !client || pending"
                @click="refresh()"
              >
                {{ t('actions.update') }}
              </v-btn>
            </div>
            <v-progress-linear
              v-if="pending"
              indeterminate
              class="mt-4"
              :aria-label="t('srFilter.preview')"
            />
            <v-alert
              v-else-if="problem"
              variant="tonal"
              type="warning"
              class="mt-4"
              :text="t(problem)"
            />
            <template v-else-if="preview">
              <div
                class="filter-summary d-flex flex-wrap my-4"
                data-testid="sr-filter-summary"
                aria-live="polite"
              >
                <div
                  v-for="name in metrics"
                  :key="name"
                  class="d-flex align-center"
                >
                  <strong class="text-body-1">{{ preview[name] }}</strong>
                  <span class="ms-2 text-body-2">{{ t('srFilter.' + name) }}</span>
                </div>
              </div>
              <v-alert
                v-if="preview.issues.includes('rules:filter.target')"
                class="mb-3"
                variant="tonal"
                density="compact"
                type="warning"
                data-testid="sr-filter-route-warning"
                :text="t('srFilter.target')"
              />
              <v-alert
                v-if="preview.issues.includes('filter:reapprove')"
                class="mb-3"
                variant="tonal"
                density="compact"
                type="warning"
                :text="t('sr.reapprove')"
              />
              <v-alert
                v-if="preview.issues.includes('personal:experimentalAWG')"
                class="mb-3"
                variant="tonal"
                density="compact"
                type="info"
                data-testid="sr-filter-personal-awg"
                :text="t('personalWG.experimentalAWG')"
              />
              <details
                v-if="issues.length"
                class="mb-3 text-body-2"
                data-testid="sr-filter-issues"
              >
                <summary class="cursor-pointer">
                  {{ t('srFilter.reasons') }} · {{ issues.length }}
                </summary>
                <ul class="ps-5">
                  <li
                    v-for="(note, i) in issues"
                    :key="i"
                  >
                    <bdi>{{ issue(note) }}</bdi>
                  </li>
                </ul>
              </details>
              <div
                v-if="preview.sources.length"
                class="mb-3 text-body-2"
              >
                <v-btn
                  v-for="item in preview.sources"
                  :key="item.index"
                  v-tooltip:top="t('srFilter.remote')"
                  size="small"
                  class="me-2 mb-1"
                  variant="outlined"
                  :data-testid="'sr-filter-inspect-' + item.index"
                  :disabled="disabled"
                  @click="refresh(item.source)"
                >
                  {{ t('srFilter.inspect') }} {{ item.index }}
                </v-btn>
              </div>
              <template v-if="preview.candidates.length">
                <h4 class="text-subtitle-2 mb-2">
                  {{ t('srFilter.candidates') }}
                </h4>
                <CandidatePicker
                  :candidates="preview.candidates"
                  :sources="preview.sources"
                  :allow="policy.allow"
                  :disabled="disabled"
                  @add="add"
                />
              </template>
            </template>
          </template>
        </div>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
  <v-dialog
    v-model="confirmDisable"
    max-width="420"
  >
    <v-card>
      <v-card-text>{{ t('srFilter.confirm') }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          data-testid="sr-filter-cancel-disable"
          @click="confirmDisable = false"
        >
          {{ t('actions.close') }}
        </v-btn>
        <v-btn
          data-testid="sr-filter-confirm-disable"
          color="primary"
          variant="tonal"
          @click="disableFilter"
        >
          {{ t('actions.apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Data from '@/store/modules/data'
import Nodes from '@/features/nodes/state/nodes'
import PermitRows from './PermitRows.vue'
import CandidatePicker from './CandidatePicker.vue'
import { maxBytes, readPolicy, ruleId, type Permit, type Policy } from './policy'
import { useLabels } from './labels'
import { usePreview, type RouteDraft } from './usePreview'

const props = defineProps<{ disabled: boolean; routes?: RouteDraft }>()
const model = defineModel<string>({ required: true })
const { t } = useI18n()
const { issue } = useLabels()
const expanded = ref<string>()
const open = computed(() => expanded.value === 'filter')
const nodes = Nodes()
watch(open, value => {
  if (value && !nodes.loaded && !nodes.loading) void nodes.load()
})
const oversize = ref(false)
const confirmDisable = ref(false)
const policy = computed(() => readPolicy(model.value))
const status = computed(() => {
  if (!policy.value) return t('sr.invalid')
  return policy.value.enabled ? t('srFilter.on') + ' · ' + policy.value.allow.length : t('srFilter.off')
})
const statusColor = computed(() => {
  if (!policy.value) return 'error'
  if (policy.value.enabled) return policy.value.allow.length ? 'primary' : 'warning'
  return undefined
})
const data = Data()
const client = ref<number | null>(null)
const clients = computed(() => data.clients.filter(c => c.id).map(c => ({ title: c.name, value: c.id })))
const metrics = ['count', 'excluded', 'deferred'] as const
const active = computed(() => open.value && !!policy.value && !props.disabled)
const { preview, pending, problem, refresh } = usePreview(client, model, active, computed(() => props.routes))
const issues = computed(() => preview.value?.issues.filter(value => !['rules:filter.target', 'filter:reapprove', 'warp:chain', 'personal:experimentalAWG'].includes(value)) ?? [])

function update(next: Policy) {
  if (props.disabled || !policy.value) return
  const raw = JSON.stringify(next)
  oversize.value = new TextEncoder().encode(raw).length > maxBytes
  if (!oversize.value) model.value = raw
}
function toggle(enabled: boolean) {
  if (!policy.value || props.disabled || policy.value.enabled === enabled) return
  if (!enabled) {
    confirmDisable.value = true
    return
  }
  update({ ...policy.value, enabled })
}
function disableFilter() {
  confirmDisable.value = false
  if (policy.value?.enabled) update({ ...policy.value, enabled: false })
}
function add(rule: Permit) {
  const draft = policy.value
  const selected = preview.value?.candidates.find(c => ruleId(c.rule) === ruleId(rule))
  if (!draft || !selected) return
  if (draft.allow.some(p => ruleId(p) === ruleId(rule))) return
  update({ ...draft, allow: [...draft.allow, selected.rule] })
}
function remove(rule: Permit) {
  const draft = policy.value
  if (draft) update({ ...draft, allow: draft.allow.filter(p => ruleId(p) !== ruleId(rule)) })
}
</script>

<style scoped>
.filter-picker, .filter-summary { gap: 12px; }
.filter-summary > div { flex: 0 1 auto; }
.filter-picker .v-autocomplete { flex: 1 1 18rem; min-width: 0; }
</style>
