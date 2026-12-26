<template>
  <div data-testid="sr-links">
    <v-progress-linear
      v-if="!info"
      indeterminate
    />
    <v-alert
      v-else-if="info.problem"
      variant="tonal"
      type="warning"
      :text="t('sr.' + info.problem)"
    />
    <template v-else>
      <v-alert
        v-if="info.experimentalAWG"
        variant="tonal"
        type="info"
        class="my-2"
        density="compact"
        :text="t('sr.awgCompatibility')"
      />
      <v-alert
        v-if="info.servers?.startsWith('http:')"
        type="warning"
        variant="tonal"
        :text="t('sr.http')"
      />
      <v-alert
        v-if="issues.length"
        data-testid="sr-link-issues"
        class="my-2"
        variant="tonal"
        type="warning"
      >
        <div
          v-for="(issue, i) of issues"
          :key="i"
          :title="issue"
          class="text-body-2"
        >
          {{ describe(issue) }}
        </div>
      </v-alert>
      <template v-if="mode === 'links'">
        <v-row
          v-for="kind in visibleKinds"
          :key="kind"
        >
          <v-col>
            <v-text-field
              v-if="info[kind]"
              :model-value="info[kind]"
              :label="t('sr.' + kind)"
              :data-testid="'sr-url-' + kind"
              readonly
              hide-details
              dir="ltr"
              @focus="selectText"
            >
              <template #append-inner>
                <v-btn
                  icon="mdi-content-copy"
                  variant="text"
                  size="x-small"
                  :title="t('sr.copy')"
                  :aria-label="t('sr.copy') + ' · ' + t('sr.' + kind)"
                  :data-testid="'sr-copy-' + kind"
                  @click.stop="copy(kind, info[kind]!)"
                />
                <v-btn
                  v-if="fitsQR(info[kind]!)"
                  icon="mdi-qrcode"
                  variant="text"
                  size="x-small"
                  :title="t('a11y.qrCode')"
                  :aria-label="t('a11y.qrCode') + ' · ' + t('sr.' + kind)"
                  :data-testid="'sr-show-qr-' + kind"
                  @click.stop="selected = kind"
                />
              </template>
            </v-text-field>
            <p
              v-else
              class="text-body-2"
            >
              {{ t('sr.' + kind) }}: {{ t(kind === 'rules' ? 'sr.missing' : 'sr.unavailable') }}
            </p>
            <output
              class="sr-feedback text-body-2"
              aria-live="polite"
              :data-testid="'sr-feedback-' + kind"
            >
              {{ feedbackText(kind) }}
            </output>
          </v-col>
        </v-row>
      </template>
      <template v-else>
        <v-row
          v-for="kind in visibleKinds"
          :key="kind"
        >
          <ShadowrocketQR
            v-if="info[kind]"
            :address="info[kind]!"
            :label="t('sr.' + kind)"
            :kind="kind"
            :size="renderSize"
            :manual="feedback?.kind === kind && feedback.state === 'manual'"
            :feedback="feedbackText(kind)"
            @copy="copy(kind, info[kind]!)"
          />
          <v-col
            v-else
            class="text-center text-body-2"
          >
            {{ t('sr.' + kind) }}: {{ t(kind === 'rules' ? 'sr.missing' : 'sr.unavailable') }}
          </v-col>
        </v-row>
      </template>
      <v-dialog
        :model-value="!!selected"
        transition="dialog-bottom-transition"
        width="400"
        @update:model-value="selected = undefined"
      >
        <v-card
          v-if="selected && info[selected]"
          class="rounded-lg"
        >
          <v-card-title>
            <v-row>
              <v-col>{{ t('a11y.qrCode') }}</v-col>
              <v-spacer />
              <v-col cols="auto">
                <v-icon
                  icon="mdi-close-box"
                  :aria-label="t('actions.close')"
                  @click="selected = undefined"
                />
              </v-col>
            </v-row>
          </v-card-title>
          <v-divider />
          <v-card-text>
            <v-row>
              <ShadowrocketQR
                :address="info[selected]!"
                :label="t('sr.' + selected)"
                :kind="selected"
                :size="renderSize"
                :manual="feedback?.kind === selected && feedback.state === 'manual'"
                :feedback="feedbackText(selected)"
                @copy="copy(selected!, info[selected!]!)"
              />
            </v-row>
          </v-card-text>
        </v-card>
      </v-dialog>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDisplay } from 'vuetify'
import ShadowrocketQR from './ShadowrocketQR.vue'
import HttpUtils from '@/plugins/httputil'
import { fitsQR, subscriptionQRSize } from './urls'

const kinds = ['install', 'servers', 'rules'] as const
type LinkInfo = Partial<Record<typeof kinds[number], string>> & { problem?: string; issues?: string[]; count?: number; experimentalAWG?: boolean }
const props = withDefaults(defineProps<{ clientId: number; mode?: 'links' | 'qr' }>(), { mode: 'qr' })
const { t, te } = useI18n()
const display = useDisplay()
const renderSize = computed(() => subscriptionQRSize(display.width.value))
type LinkKind = typeof kinds[number]
const feedback = ref<{ kind: LinkKind; state: 'copied' | 'manual' }>()
const info = ref<LinkInfo>()
const selected = ref<LinkKind>()
// Independent Clash assignments are normal, not a publication failure.
const issues = computed(() => (info.value?.issues ?? []).filter(issue => {
  const reason = issue.split(':')[1] ?? ''
  if (issue === 'personal:experimentalAWG' && info.value?.experimentalAWG) return false
  return issue !== 'warp:chain' && reason !== 'deferred' && reason !== 'warp_only.unbound' && !['filter.denied', 'filter.source', 'filter.unused', 'filter.hop'].includes(reason)
}))
function feedbackText(kind: LinkKind) {
  return feedback.value?.kind === kind ? t('sr.' + feedback.value.state) : ''
}
const visibleKinds = computed(() => kinds.filter(kind => kind !== 'install' || info.value?.install))
watch(() => props.clientId, async (id, _, invalidate) => {
  let active = true
  invalidate(() => { active = false })
  feedback.value = undefined
  selected.value = undefined
  info.value = undefined
  try {
    const msg = await HttpUtils.get<LinkInfo>('api/shadowrocket/links', { id })
    if (active && msg.success && msg.obj) info.value = msg.obj
  } finally {
    if (active && !info.value) info.value = { problem: 'unavailable' }
  }
}, { immediate: true })

function chainMessage(detail: string) {
  return ['hop', 'hop_udp', 'awg', 'unavailable'].includes(detail) ? 'chainRelay' : 'chainTarget'
}

function describe(issue: string) {
  const [origin, reason = 'invalid'] = issue.split(':')
  const [key, detail] = reason.split('.')
  const message = key === 'chain' && detail ? chainMessage(detail) : key
  let label = t('sr.invalid')
  if (reason === 'reapprove') return t('sr.reapprove')
  if (reason === 'filter.target') label = t('srFilter.target')
  else if (te('sr.' + message)) label = t('sr.' + message)
  const [scope, id] = origin.split('.')
  let source = t('sr.unavailable')
  if (scope === 'warp') source = 'WARP'
  else if (scope === 'sub') source = t('sr.external')
  else if (te('sr.' + scope)) source = t('sr.' + scope)
  return [source + (id && /^\d+$/.test(id) ? ' #' + id : ''), label].filter(Boolean).join(': ')
}
function selectText(event: FocusEvent) {
  if (event.target instanceof HTMLInputElement) event.target.select()
}
async function copy(kind: LinkKind, value: string) {
  const recipient = info.value
  let state: 'copied' | 'manual' = 'copied'
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    state = 'manual'
  }
  if (recipient === info.value) feedback.value = { kind, state }
}
</script>

<style scoped>
.sr-feedback {display:block}
.sr-feedback:empty {display:none}
</style>
