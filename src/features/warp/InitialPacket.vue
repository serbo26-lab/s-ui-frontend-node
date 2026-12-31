<template>
  <v-col
    cols="12"
    sm="8"
  >
    <v-select
      v-model="draft.mode"
      label="I1"
      :items="items"
      hide-details
      @update:model-value="draft.regenerate = false"
    />
  </v-col>
  <GeneratorFields
    :state="draft"
    :options="options"
    :generators="generators"
  />
  <template v-if="draft.mode === 'dns' || draft.mode === 'quic'">
    <v-col
      cols="12"
      :sm="draft.mode === 'dns' || canRenew ? 8 : 12"
    >
      <v-text-field
        :key="draft.mode"
        v-model="draft[draft.mode]"
        :label="$t('warp.domain')"
        placeholder="example.test"
        dir="ltr"
        autocomplete="off"
        spellcheck="false"
        :rules="[value => !!asciiName(value) || $t('warp.errors.domain')]"
        hide-details="auto"
        @update:model-value="draft.regenerate = false"
      />
    </v-col>
    <v-col
      v-if="draft.mode === 'dns'"
      cols="12"
      sm="4"
    >
      <v-select
        v-model="draft.query"
        label="QTYPE"
        :items="['A', 'AAAA']"
        hide-details
      />
    </v-col>
    <v-col
      v-else-if="canRenew"
      cols="12"
      sm="4"
    >
      <v-btn
        variant="tonal"
        type="button"
        :aria-pressed="draft.regenerate"
        :prepend-icon="draft.regenerate ? 'mdi-undo' : 'mdi-refresh'"
        @click="draft.regenerate = !draft.regenerate"
      >
        {{ $t(draft.regenerate ? 'warp.i1.undo' : 'warp.i1.renew') }}
      </v-btn>
    </v-col>
  </template>
  <v-col
    v-else-if="draft.mode === 'stun' && (!advancedStun || draft.attribute === 'software')"
    cols="12"
    :sm="advancedStun ? 6 : 12"
  >
    <v-text-field
      v-model="draft.software"
      label="SOFTWARE"
      autocomplete="off"
      spellcheck="false"
      :rules="[validate]"
      hide-details="auto"
    />
  </v-col>
  <v-col
    v-else-if="draft.mode === 'random'"
    cols="12"
  >
    <v-text-field
      v-model.number="draft.size"
      :label="$t('warp.i1.size')"
      type="number"
      min="1"
      :max="limit"
      :error-messages="error"
      hide-details="auto"
    />
  </v-col>
  <v-col
    v-else-if="draft.mode === 'manual'"
    cols="12"
  >
    <v-textarea
      v-model="draft.manual"
      :label="$t('warp.i1.expression')"
      :placeholder="example"
      dir="ltr"
      rows="2"
      auto-grow
      max-rows="5"
      autocomplete="off"
      spellcheck="false"
      :rules="[validate]"
      :error-messages="draft.manual ? error : ''"
      hide-details="auto"
    />
  </v-col>
  <v-col
    cols="12"
    class="text-caption text-medium-emphasis"
  >
    {{ hint }}
    <strong v-if="size"> · {{ size }} B</strong>
  </v-col>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { initialProblem, modes, savedQuicDomain, type InitialDraft } from './initial'
import { randomLimit } from './packets'
import { asciiName, generatorFor, renewGenerator } from './generators'
import { packetLength } from './packetLength'
import GeneratorFields from './GeneratorFields.vue'
import type { Options } from './types'

const props = withDefaults(defineProps<{ state: InitialDraft; options: Options; generators?: string[] }>(), { generators: () => [] })
const draft = props.state
const { t } = useI18n()
const example = '<b 0x00ff><r 8>'
const items = computed(() => {
  const result: { value: string; title: string }[] = modes.map(value => ({ value, title: t('warp.i1.modes.' + value) }))
  if (props.generators.includes('sip_options')) result.splice(5, 0, { value: 'sip', title: 'SIP OPTIONS' })
  return result
})
const advancedStun = computed(() => props.generators.some(key => key.startsWith('stun_')))
const canRenew = computed(() => {
  const domain = savedQuicDomain(props.options)
  const packet = props.options.custom_initial ? props.options.i1 : props.options.saved_quic
  return !!domain && !!packet && draft.quic.trim().toLowerCase() === domain
})
const limit = computed(() => randomLimit(props.options))
const error = computed(() => {
  const code = initialProblem(draft, props.options)
  return code ? t('warp.errors.' + code, { limit: limit.value }) : ''
})
const validate = () => error.value || true
const size = computed(() => error.value ? 0 : packetLength(draft, props.options))
const hint = computed(() => {
  if (draft.regenerate && renewGenerator(draft, props.options)) return t('warp.builder.pending')
  const g = generatorFor(draft)
  if (g) return t('warp.builder.' + g.kind)
  if (draft.mode === 'stun' && draft.attribute === 'none') return t('warp.builder.stunPlain')
  return t('warp.i1.hints.' + (draft.regenerate && canRenew.value ? 'pending' : draft.mode), { limit: limit.value, example })
})
</script>
