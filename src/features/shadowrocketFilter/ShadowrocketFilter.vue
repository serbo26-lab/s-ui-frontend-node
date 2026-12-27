<template>
  <v-btn
    class="filter-button"
    data-testid="sr-filter-toggle"
    variant="outlined"
    prepend-icon="mdi-filter-variant"
    :disabled="disabled"
    :color="statusColor"
    @click="open"
  >
    {{ t('srFilter.title') }} · {{ status }}
  </v-btn>
  <v-dialog
    v-model="visible"
    width="1200"
    :fullscreen="$vuetify.display.xs"
    :aria-label="t('srFilter.title')"
    scrollable
    persistent
  >
    <v-card
      v-if="visible"
      class="rounded-lg"
      data-testid="sr-filter"
      @keydown.esc.stop="requestClose"
    >
      <v-card-title class="d-flex align-center">
        <span class="text-wrap">{{ t('srFilter.title') }} · Shadowrocket</span>
        <v-spacer />
        <v-btn
          icon="mdi-close"
          size="small"
          variant="text"
          :aria-label="t('actions.close')"
          @click="requestClose"
        />
      </v-card-title>
      <v-divider />
      <v-tabs
        v-if="policy"
        v-model="tab"
        class="flex-shrink-0"
        data-testid="sr-filter-tabs"
        show-arrows
      >
        <v-tab value="list">
          {{ t('srFilter.approvals') }} · {{ policy.allow.length }}
        </v-tab>
        <v-tab value="preview">
          {{ t('srFilter.preview') }}
        </v-tab>
      </v-tabs>
      <v-divider />
      <v-card-text
        ref="content"
        data-testid="sr-filter-content"
      >
        <v-alert
          v-if="!policy || stale"
          type="error"
          variant="tonal"
          :text="stale ? tr('settingsChanged') : t('srFilter.invalid')"
        />
        <template v-else>
          <v-switch
            data-testid="sr-filter-enable"
            color="primary"
            hide-details
            :model-value="policy.enabled"
            :label="t('srFilter.enable')"
            :disabled="disabled"
            @update:model-value="toggle($event === true)"
          />
          <p
            v-if="tab === 'list'"
            class="text-body-2 mb-3"
          >
            {{ t(policy.enabled ? 'srFilter.explain' : 'srFilter.inactive') }}
          </p>
          <v-alert
            v-if="policy.enabled && !policy.allow.length"
            data-testid="sr-filter-empty"
            type="warning"
            class="mb-3"
            variant="tonal"
            density="compact"
            :text="t('srFilter.blockAll')"
          />
          <v-alert
            v-if="oversize"
            type="error"
            class="mb-3"
            variant="tonal"
            density="compact"
            :text="t('srFilter.full')"
          />
          <div v-show="tab === 'list'">
            <p
              v-if="!policy.allow.length"
              class="text-body-2 text-medium-emphasis mb-3"
            >
              {{ t('srFilter.empty') }}
            </p>
            <PermitList
              :allow="policy.allow"
              :disabled="disabled"
              @remove="remove"
            >
              <v-btn
                class="filter-button"
                data-testid="sr-filter-start"
                color="primary"
                variant="outlined"
                prepend-icon="mdi-plus"
                :disabled="disabled"
                @click="tab = 'preview'"
              >
                {{ t('srFilter.start') }}
              </v-btn>
            </PermitList>
          </div>
          <div
            v-if="visited"
            v-show="tab === 'preview'"
          >
            <ClientPreview
              :allow="policy.allow"
              :policy="draft"
              :routes="routes"
              :disabled="disabled || tab !== 'preview'"
              @add="add"
            />
          </div>
        </template>
      </v-card-text>
      <v-divider />
      <v-card-actions class="flex-wrap">
        <span
          v-if="changed"
          class="text-caption text-medium-emphasis"
        >{{ tr('changed') }}</span>
        <v-spacer />
        <v-btn
          variant="outlined"
          data-testid="sr-filter-close"
          @click="requestClose"
        >
          {{ t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          data-testid="sr-filter-apply"
          :disabled="!canApply"
          @click="apply"
        >
          {{ t('actions.apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    :model-value="!!confirm"
    width="480"
    @update:model-value="confirm = null"
  >
    <v-card>
      <v-card-text>{{ confirm === 'disable' ? t('srFilter.confirm') : tr('discard') }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          :data-testid="'sr-filter-cancel-' + confirm"
          @click="confirm = null"
        >
          {{ tr('cancel') }}
        </v-btn>
        <v-btn
          :data-testid="'sr-filter-confirm-' + confirm"
          color="primary"
          variant="tonal"
          @click="accept"
        >
          {{ t(confirm === 'disable' ? 'actions.apply' : 'actions.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Nodes from '@/features/nodes/state/nodes'
import { useText } from '@/features/shadowrocket/text'
import ClientPreview from './ClientPreview.vue'
import PermitList from './PermitList.vue'
import { maxBytes, readPolicy, ruleId, type Permit, type Policy } from './policy'
import type { RouteDraft } from './usePreview'

const props = defineProps<{ disabled: boolean; routes?: RouteDraft }>()
const model = defineModel<string>({ required: true })
const { t } = useI18n()
const tr = useText()
const nodes = Nodes()
const saved = computed(() => readPolicy(model.value))
const status = computed(() => {
  if (!saved.value) return t('sr.invalid')
  return saved.value.enabled ? t('srFilter.on') + ' · ' + saved.value.allow.length : t('srFilter.off')
})
const statusColor = computed(() => {
  if (!saved.value) return 'error'
  if (saved.value.enabled) return saved.value.allow.length ? 'primary' : 'warning'
  return undefined
})

const visible = ref(false)
const tab = ref('list')
const visited = ref(false)
const content = ref<{ $el: HTMLElement }>()
const confirm = ref<'disable' | 'discard' | null>(null)
const oversize = ref(false)
const initial = ref('')
const draft = ref('')
const stale = computed(() => initial.value !== model.value)
const policy = computed(() => readPolicy(draft.value))
const changed = computed(() => draft.value !== initial.value && JSON.stringify(policy.value) !== JSON.stringify(saved.value))
const canApply = computed(() => !!policy.value && changed.value && !stale.value && !props.disabled)
watch(tab, value => {
  if (value === 'preview') visited.value = true
  if (content.value) content.value.$el.scrollTop = 0
})

function open() {
  if (props.disabled) return
  initial.value = model.value
  draft.value = model.value
  tab.value = 'list'
  visited.value = false
  oversize.value = false
  visible.value = true
  if (!nodes.loaded && !nodes.loading) void nodes.load()
}
function requestClose() {
  if (changed.value) confirm.value = 'discard'
  else visible.value = false
}
function apply() {
  if (!canApply.value) return
  model.value = draft.value
  visible.value = false
}
function update(next: Policy) {
  if (props.disabled || stale.value) return
  const raw = JSON.stringify(next)
  oversize.value = new TextEncoder().encode(raw).length > maxBytes
  if (!oversize.value) draft.value = raw
}
function toggle(enabled: boolean) {
  if (!policy.value || props.disabled || policy.value.enabled === enabled) return
  if (enabled) update({ ...policy.value, enabled })
  else confirm.value = 'disable'
}
function accept() {
  if (confirm.value === 'discard') visible.value = false
  if (confirm.value === 'disable' && policy.value) update({ ...policy.value, enabled: false })
  confirm.value = null
}
function add(rule: Permit) {
  const current = policy.value
  if (!current || current.allow.some(p => ruleId(p) === ruleId(rule))) return
  update({ ...current, allow: [...current.allow, rule] })
}
function remove(rule: Permit) {
  const current = policy.value
  if (current) update({ ...current, allow: current.allow.filter(p => ruleId(p) !== ruleId(rule)) })
}
</script>

<style scoped>
.filter-button { max-width: 100%; min-height: 36px; height: auto; white-space: normal; }
.filter-button :deep(.v-btn__content) { white-space: normal; overflow-wrap: anywhere; }
</style>
