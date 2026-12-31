<template>
  <template v-if="draft.mode === 'dns' && generators.includes('dns_edns0')">
    <v-col
      cols="12"
      :sm="draft.edns ? 6 : 12"
    >
      <v-select
        v-model="draft.edns"
        :label="$t('warp.builder.format')"
        :items="[{ title: 'DNS', value: false }, { title: 'EDNS0', value: true }]"
        hide-details
        @update:model-value="prefillDomain"
      />
    </v-col>
    <v-col
      v-if="draft.edns"
      cols="12"
      sm="6"
    >
      <v-text-field
        v-model.number="draft.udpSize"
        :label="$t('warp.builder.udp')"
        type="number"
        min="512"
        max="65535"
        :error-messages="fieldError('edns_size')"
        hide-details="auto"
      />
    </v-col>
  </template>
  <template v-if="draft.mode === 'stun' && generators.some(key => key.startsWith('stun_'))">
    <v-col
      cols="12"
      :sm="hasAttributeField || canRenew ? 6 : 12"
    >
      <v-select
        v-model="draft.attribute"
        :items="attributes"
        :label="$t('warp.builder.attribute')"
        hide-details
        @update:model-value="draft.regenerate = false"
      />
    </v-col>
    <v-col
      v-if="draft.attribute === 'priority'"
      cols="12"
      sm="6"
    >
      <v-text-field
        v-model.number="draft.priority"
        :label="$t('warp.builder.priority')"
        type="number"
        min="1"
        max="2147483647"
        :error-messages="fieldError('stun_priority')"
        hide-details="auto"
      />
    </v-col>
  </template>
  <template v-if="draft.mode === 'sip'">
    <v-col
      v-for="field in fields"
      :key="field.key"
      cols="12"
      :sm="field.width"
    >
      <v-text-field
        v-model="draft[field.key]"
        :type="field.key === 'port' ? 'number' : 'text'"
        :min="field.key === 'port' ? 1 : undefined"
        :max="field.key === 'port' ? 65535 : undefined"
        :label="$t('warp.builder.' + field.key)"
        dir="ltr"
        spellcheck="false"
        autocomplete="off"
        hide-details="auto"
        :error-messages="fieldError(field.code)"
        @paste="rejectLines"
        @update:model-value="draft.regenerate = false"
      />
    </v-col>
    <v-col
      cols="12"
      :sm="canRenew ? 8 : 12"
    >
      <v-switch
        v-model="draft.auto"
        color="primary"
        base-color="rgb(var(--v-theme-on-surface))"
        :label="$t('warp.builder.auto')"
        hide-details
        @update:model-value="toggleIds"
      />
    </v-col>
    <template v-if="!draft.auto">
      <v-col
        v-for="key in idFields"
        :key="key"
        cols="12"
        sm="4"
      >
        <v-text-field
          v-model="draft[key]"
          :label="labels[key]"
          dir="ltr"
          autocomplete="off"
          spellcheck="false"
          hide-details="auto"
          :error-messages="/^[a-f0-9]{16}$/i.test(draft[key]) ? undefined : $t('warp.errors.sip_ids')"
          @paste="rejectLines"
        />
      </v-col>
    </template>
    <v-col
      v-if="code === 'initial_too_large'"
      cols="12"
      class="text-error text-caption"
      role="alert"
    >
      {{ $t('warp.errors.initial_too_large') }}
    </v-col>
  </template>
  <v-col
    v-if="canRenew"
    cols="12"
    :sm="draft.mode === 'sip' ? 4 : 6"
    class="d-flex align-center"
  >
    <v-btn
      type="button"
      variant="tonal"
      :aria-pressed="draft.regenerate"
      :prepend-icon="draft.regenerate ? 'mdi-undo' : 'mdi-refresh'"
      @click="draft.regenerate = !draft.regenerate"
    >
      {{ $t(draft.regenerate ? 'warp.i1.undo' : 'warp.i1.renew') }}
    </v-btn>
  </v-col>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { initialProblem, type InitialDraft } from './initial'
import { idFields, renewGenerator } from './generators'
import { singleLine } from './packets'
import { randomHex } from './packetBuilder'
import type { Options } from './types'

const props = defineProps<{state: InitialDraft; options: Options; generators: string[]}>()
const draft = props.state
const { t } = useI18n()
const code = computed(() => initialProblem(draft, props.options))
const fieldError = (key: string) => code.value === key ? t('warp.errors.' + key) : ''
const canRenew = computed(() => renewGenerator(draft, props.options))
const hasAttributeField = computed(() => draft.attribute === 'priority' || draft.attribute === 'software')
const attributes = computed(() => [
  { title: t('warp.builder.none'), value: 'none' },
  { title: 'SOFTWARE', value: 'software' },
  ...['priority', 'fingerprint'].filter(key => props.generators.includes('stun_' + key))
    .map(value => ({ title: value.toUpperCase(), value })),
])
const fields = [
  { key: 'sipDomain', width: 5, code: 'sip_domain' },
  { key: 'host', width: 4, code: 'sip_host' },
  { key: 'port', width: 3, code: 'sip_port' },
] as const
const labels = { branch: 'Branch ID', tag: 'From tag', call_id: 'Call-ID' }
function toggleIds(automatic: boolean | null) {
  draft.regenerate = false
  if (automatic || idFields.some(key => draft[key])) return
  try {
    const [branch, tag, call_id] = idFields.map(() => randomHex(8))
    Object.assign(draft, { branch, tag, call_id })
  } catch {
    // Keep manual entry available even when the browser lacks a random source.
    draft.auto = false
  }
}
function rejectLines(event: ClipboardEvent) {
  if (!singleLine(event.clipboardData?.getData('text/plain') ?? '')) event.preventDefault()
}
function prefillDomain(enabled: boolean) {
  if (enabled && !draft.dns.trim()) draft.dns = 'example.com'
}
</script>
