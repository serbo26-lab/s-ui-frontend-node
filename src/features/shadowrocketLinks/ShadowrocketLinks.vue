<template>
  <div
    class="pa-3"
    data-testid="sr-links"
  >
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
        v-if="info.servers?.startsWith('http:')"
        type="warning"
        variant="tonal"
        :text="t('sr.http')"
      />
      <p class="text-body-2 my-3">
        {{ t('sr.count') }} · {{ info.count }}
      </p>
      <v-alert
        v-if="info.issues?.length"
        class="my-2"
        variant="tonal"
        type="warning"
      >
        <div
          v-for="(issue, i) of info.issues"
          :key="i"
          class="text-body-2"
        >
          {{ describe(issue) }}
        </div>
      </v-alert>
      <v-alert
        v-if="!info.install"
        data-testid="sr-install-unavailable"
        type="info"
        variant="tonal"
        :text="t('sr.noInstall')"
      />
      <div
        v-for="kind in visibleKinds"
        :key="kind"
        class="text-center my-3"
      >
        <v-divider class="mb-3" />
        <h3 class="text-subtitle-1 font-weight-medium mb-2">
          {{ t('sr.' + kind) }}
        </h3>
        <template v-if="info[kind]">
          <QrcodeVue
            v-if="fitsQR(info[kind]!)"
            render-as="canvas"
            :value="info[kind]!"
            :margin="4"
            :size="250"
            level="M"
            class="sr-qr"
            :data-testid="'sr-qr-' + kind"
          />
          <p v-else>
            {{ t('sr.qrSize') }}
          </p>
          <v-text-field
            class="mt-2"
            :model-value="info[kind]"
            :aria-label="t('sr.' + kind)"
            :data-testid="'sr-url-' + kind"
            readonly
            hide-details
            dir="ltr"
            density="compact"
            @focus="selectText"
          />
          <v-btn
            class="mt-2"
            variant="tonal"
            prepend-icon="mdi-content-copy"
            :data-testid="'sr-copy-' + kind"
            @click="copy(kind, info[kind]!)"
          >
            {{ t('sr.copy') }}
          </v-btn>
          <output
            class="sr-feedback text-body-2 mt-1"
            aria-live="polite"
            :data-testid="'sr-feedback-' + kind"
          >
            {{ feedback?.kind === kind ? t('sr.' + feedback.state) : '' }}
          </output>
        </template>
        <p v-else>
          {{ t('sr.missing') }}
        </p>
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import QrcodeVue from 'qrcode.vue'
import HttpUtils from '@/plugins/httputil'
import { fitsQR } from './urls'

const kinds = ['install', 'servers', 'rules'] as const
type LinkInfo = Partial<Record<typeof kinds[number], string>> & { problem?: string; issues?: string[]; count?: number }
const props = defineProps<{ clientId: number }>()
const { t, te } = useI18n()
type LinkKind = typeof kinds[number]
const feedback = ref<{ kind: LinkKind; state: 'copied' | 'manual' }>()
const info = ref<LinkInfo>()
const visibleKinds = computed(() => kinds.filter(kind => kind !== 'install' || info.value?.install))
watch(() => props.clientId, async (id, _, invalidate) => {
  let active = true
  invalidate(() => { active = false })
  feedback.value = undefined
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
  const [origin, reason] = issue.split(':')
  const [key, detail] = reason.split('.')
  const message = key === 'chain' && detail ? chainMessage(detail) : key
  const label = te('sr.' + message) ? t('sr.' + message) : t('sr.invalid') + ' · ' + key
  const [scope, id] = origin.split('.')
  const source = scope === 'warp' ? 'WARP' : t('sr.' + scope)
  return [source, id, label, detail].filter(Boolean).join(' · ')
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
.sr-feedback {display:block;min-height:1.5rem}
.sr-qr {max-width:100%;height:auto!important;display:block;margin:auto}
</style>
