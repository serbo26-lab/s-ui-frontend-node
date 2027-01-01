<template>
  <v-dialog
    :model-value="true"
    scrollable
    width="800"
    transition="dialog-bottom-transition"
    :persistent="saving"
    @update:model-value="emit('close')"
  >
    <v-card rounded="lg">
      <v-card-title>{{ $t(profile.id ? 'actions.edit' : 'actions.add') }} AWG</v-card-title>
      <v-divider class="flex-0-0-auto" />
      <v-card-text class="pa-4">
        <v-form
          ref="form"
          :disabled="saving"
          @submit.prevent="save"
        >
          <v-row>
            <v-col
              cols="12"
              sm="4"
            >
              <v-text-field
                v-model.trim="profile.tag"
                :label="$t('objects.tag')"
                :rules="[v => !!v?.trim() || problem('tag')]"
                hide-details="auto"
              />
            </v-col>
            <v-col
              cols="12"
              sm="5"
            >
              <v-combobox
                v-model="o.server"
                :items="servers"
                :label="$t('out.addr')"
                :rules="[v => servers.includes(v?.trim().toLowerCase()) || problem('endpoint')]"
                hide-details="auto"
              />
            </v-col>
            <v-col
              cols="12"
              sm="3"
            >
              <v-select
                v-model="o.port"
                :items="[2408, 500, 1701, 4500]"
                :label="$t('out.port')"
                hide-details="auto"
              />
            </v-col>
            <v-col
              cols="12"
              sm="4"
            >
              <v-select
                :model-value="preset"
                :items="awgPresets"
                :label="$t('warp.preset.label')"
                hide-details="auto"
                @update:model-value="choosePreset"
              />
            </v-col>
            <v-col
              cols="6"
              sm="2"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.ipv6"
                label="IPv6"
                hide-details
              />
            </v-col>
            <v-col
              cols="6"
              sm="2"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.udp"
                label="UDP"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="4"
            >
              <v-text-field
                v-model.number="o.mtu"
                type="number"
                label="MTU"
                :min="o.ipv6 ? 1280 : 576"
                max="9000"
                :rules="[v => numeric(v, o.ipv6 ? 1280 : 576, 9000) || problem('mtu')]"
                hide-details="auto"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.remote_dns"
                :label="$t('warp.remoteDns')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
            >
              <v-select
                v-model="o.dns_mode"
                :items="dnsPresets"
                label="DNS"
                hide-details
              />
            </v-col>
            <v-col
              v-if="o.dns_mode === 'custom'"
              cols="12"
            >
              <v-text-field
                v-model="dns"
                label="DNS"
                :hint="$t('warp.addresses')"
                persistent-hint
                placeholder="192.0.2.1, 2001:db8::1"
                dir="ltr"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.persistent"
                :label="$t('warp.keepalive')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="o.persistent"
              cols="12"
              sm="6"
            >
              <v-combobox
                v-model="o.keepalive"
                :items="intervals"
                :label="$t('warp.seconds')"
                :rules="[v => numeric(v, 1, 65535) || problem('keepalive')]"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-row
            v-if="supportsRefresh && hasServerName()"
            align="center"
          >
            <v-col
              cols="12"
              sm="6"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="refreshEnabled"
                :label="$t('warp.refreshServerIP')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="refreshEnabled"
              cols="12"
              sm="6"
            >
              <v-combobox
                v-model="refreshSeconds"
                :items="intervals"
                :label="$t('warp.seconds')"
                :rules="[v => numeric(v, 1, 65535) || problem('keepalive')]"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-row
            v-if="supportsRecovery"
            align="center"
          >
            <v-col
              cols="12"
              sm="6"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.clash_recovery"
                :label="$t('warp.recovery')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              class="text-body-2 text-medium-emphasis"
            >
              {{ $t('warp.recoveryHint') }}
            </v-col>
          </v-row>
          <v-divider class="my-4" />
          <v-row align="center">
            <v-col
              cols="12"
              sm="4"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.noise"
                label="AWG 1.0"
                hide-details
              />
            </v-col>
            <v-col
              v-if="o.noise"
              class="d-flex flex-wrap ga-2"
            >
              <v-btn
                v-for="values in noisePresets"
                :key="values.join('/')"
                type="button"
                size="small"
                :aria-pressed="matchesNoise(values)"
                :color="matchesNoise(values) ? 'primary' : undefined"
                variant="tonal"
                @click="setNoise(values)"
              >
                <bdi dir="ltr">{{ values.join(' / ') }}</bdi>
              </v-btn>
            </v-col>
          </v-row>
          <v-row v-if="o.noise">
            <v-col
              v-for="(label, key) in junk"
              :key="key"
              cols="12"
              sm="4"
            >
              <v-text-field
                v-model.number="o[key]"
                :label="label"
                type="number"
                min="0"
                :rules="[v => numeric(v, 0, key === 'jc' ? 2147483647 : 65507) && o.jmin <= o.jmax || problem('noise')]"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-divider class="my-4" />
          <v-row>
            <v-col
              cols="12"
              sm="4"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.initial"
                label="AWG 2.0"
                hide-details
              />
            </v-col>
            <InitialPacket
              v-if="o.initial && supportsI1Modes"
              :state="initial"
              :options="o"
              :generators="generators"
            />
            <v-col v-else-if="o.initial">
              <v-switch
                v-bind="switchAppearance"
                v-model="o.custom_initial"
                :label="$t('warp.customI1')"
                hide-details
              />
              <v-text-field
                v-if="o.custom_initial"
                v-model="o.domain"
                :label="$t('warp.domain')"
                placeholder="example.test"
                :rules="[v => !!v && !/[\s/:]/.test(v) || problem('domain')]"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-alert
            v-if="unsupported"
            type="warning"
            variant="tonal"
            density="compact"
          >
            {{ $t('warp.errors.generator_unsupported') }}
          </v-alert>
          <v-row
            v-if="supportsInitialPackets"
            v-show="o.initial"
          >
            <PacketBuilder
              ref="builder"
              :key="builderKey"
              :defaults="defaults"
              :options="o"
              @apply="applyPackets"
            />
            <v-col
              v-for="key in packetKeys"
              v-show="!builder?.pending"
              :key="key"
              cols="12"
              sm="6"
            >
              <v-text-field
                v-if="o.initial"
                :model-value="o[key] ?? ''"
                :label="key.toUpperCase()"
                :suffix="packetSize(o[key] ?? '') ? packetSize(o[key] ?? '') + ' B' : undefined"
                :error-messages="packetError(key)"
                clearable
                dir="ltr"
                spellcheck="false"
                autocomplete="off"
                hide-details="auto"
                @update:model-value="setPacket(key, $event)"
                @paste="checkPaste(key, $event)"
              />
            </v-col>
            <v-col
              v-show="!builder?.pending"
              cols="12"
              class="text-caption text-medium-emphasis"
            >
              {{ $t('warp.packetHint', { fixed: '<b 0x00ff>', random: '<r 8>' }) }}
            </v-col>
          </v-row>
          <v-divider class="my-4" />
          <div class="d-flex align-center ga-2">
            <v-switch
              v-bind="switchAppearance"
              v-model="o.timings"
              class="flex-grow-0"
              label="AWG 3.0"
              hide-details
            />
            <v-btn
              v-if="o.timings && !defaultsMatchRanges"
              v-tooltip:top="restoreRangesLabel"
              :aria-label="restoreRangesLabel"
              type="button"
              icon="mdi-restore"
              variant="text"
              size="small"
              @click="o.ranges = { ...defaults.ranges }"
            />
          </div>
          <v-row v-if="o.timings">
            <v-col
              v-for="key in Object.keys(defaults.ranges)"
              :key="key"
              cols="12"
              sm="6"
            >
              <v-text-field
                v-model="o.ranges[key]"
                :label="key"
                dir="ltr"
                :rules="[v => rangeValid(v) || problem('range')]"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-divider class="my-4" />
          <v-row>
            <v-col
              cols="12"
              sm="4"
              class="d-flex align-center ga-2"
            >
              <v-switch
                v-bind="switchAppearance"
                v-model="o.extensions"
                class="flex-grow-0"
                label="AWG 3.1"
                hide-details
              />
              <v-btn
                v-if="o.extensions && (o.random_trailers !== defaults.random_trailers || o.disable_cookies !== defaults.disable_cookies)"
                v-tooltip:top="restoreExtensionsLabel"
                :aria-label="restoreExtensionsLabel"
                type="button"
                icon="mdi-restore"
                variant="text"
                size="small"
                @click="restoreExtensions"
              />
            </v-col>
            <template v-if="o.extensions">
              <v-col
                cols="12"
                sm="4"
              >
                <v-switch
                  v-bind="switchAppearance"
                  v-model="o.random_trailers"
                  label="random-trailers"
                  hide-details
                />
              </v-col>
              <v-col
                cols="12"
                sm="4"
              >
                <v-switch
                  v-bind="switchAppearance"
                  v-model="o.disable_cookies"
                  label="disable-cookies"
                  hide-details
                />
              </v-col>
            </template>
          </v-row>
        </v-form>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          :disabled="saving"
          @click="emit('close')"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          :loading="saving"
          :disabled="unsupported || building"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { post } from './api'
import { initialDraft, initialProblem, packetDefault, setInitial } from './initial'
import InitialPacket from './InitialPacket.vue'
import PacketBuilder from './PacketBuilder.vue'
import { kinds, type GeneratorAction } from './generators'
import { packets, packetSize, type PacketSet } from './packetBuilder'
import { packetKeys, packetProblem, packetValue, singleLine, type PacketKey } from './packets'
import { applyPreset, detectPreset, matchesRanges, presetNames, type Preset } from './presets'
import { numeric, rangeValid, splitDNS, type Options, type Profile } from './types'

const props = withDefaults(defineProps<{ draft: Profile; servers: string[]; defaults: Options; supportsInitialPackets?: boolean; supportsI1Modes?: boolean; generators?: string[] }>(), { generators: () => [] })
const emit = defineEmits<{ close: []; saved: [] }>()
const { t } = useI18n()
// The NODES surface and Vuetify's default switch thumb otherwise blend together.
const switchAppearance = { color: 'primary', baseColor: 'rgb(var(--v-theme-on-surface))' }
const form = ref<{ validate(): Promise<{ valid: boolean }> }>()
const profile = props.draft
const o = profile.options
// Older disabled sections may lack keys. An explicit empty string keeps the WireGuard default.
watch(() => o.timings, enabled => {
  if (enabled && Object.keys(props.defaults.ranges).some(key => o.ranges?.[key] === undefined)) {
    o.ranges = { ...props.defaults.ranges, ...o.ranges }
  }
}, { immediate: true, flush: 'sync' })
const initial = reactive(initialDraft(o, props.generators))
const unsupported = !!o.i1_generator && (!props.supportsI1Modes || !kinds.includes(o.i1_generator.kind) || !props.generators.includes(o.i1_generator.kind))
if (!props.generators.some(key => key.startsWith('stun_'))) initial.attribute = 'software'
const builder = ref<InstanceType<typeof PacketBuilder>>()
const building = computed(() => o.initial && builder.value?.pending)
const builderKey = ref(0)
const originalPackets = packets(o)
let packetsEdited = false
function applyPackets(values: PacketSet) {
  packetsEdited = true
  pasteErrors.value.clear()
  Object.assign(o, values)
}
const awgPresets = computed(() => presetNames
  .map(value => ({ title: t('warp.preset.' + value), value })))
const detected = computed(() => detectPreset(o, props.defaults, props.supportsI1Modes))
const preset = ref<Preset>(detected.value)
watch(detected, value => { preset.value = value })
function choosePreset(value: Preset) {
  if (value !== 'custom') {
    const changed = packetsEdited && packetKeys.some(key => (o[key] ?? '') !== originalPackets[key])
    if ((builder.value?.pending || changed) && !window.confirm(t('warp.builder.replace'))) return
    packetsEdited = false
    builderKey.value++
    applyPreset(o, props.defaults, value, props.supportsI1Modes)
    pasteErrors.value.clear()
  }
  preset.value = value === 'custom' ? value : detected.value
}
const pasteErrors = ref(new Set<PacketKey>())
watch([() => initial.mode, () => initial.attribute, () => initial.edns], () => {
  const suggested = packetDefault(initial)
  if (suggested && !pasteErrors.value.size) builder.value?.prefill(suggested)
})
function setPacket(key: PacketKey, value: string | null) {
  packetsEdited = true
  builder.value?.edited()
  pasteErrors.value.delete(key)
  o[key] = value ?? ''
}
function checkPaste(key: PacketKey, event: ClipboardEvent) {
  // A single-line input would silently join multiple pasted lines.
  pasteErrors.value.delete(key)
  if (!singleLine(event.clipboardData?.getData('text/plain') ?? '')) {
    event.preventDefault()
    pasteErrors.value.add(key)
  }
}
function packetError(key: PacketKey) {
  const error = pasteErrors.value.has(key) ? 'packet' : packetProblem(o, key)
  return error ? t('warp.errors.' + error, { field: key.toUpperCase() }) : ''
}
const original = { jc: o.jc, jmin: o.jmin, jmax: o.jmax, keepalive: o.keepalive }
const supportsRefresh = props.defaults.refresh_server_ip_interval !== undefined
const supportsRecovery = typeof props.defaults.clash_recovery === 'boolean'
if (supportsRecovery) o.clash_recovery ??= false
else delete o.clash_recovery
const refreshEnabled = ref(!!o.refresh_server_ip_interval)
const refreshSeconds = ref(o.refresh_server_ip_interval || 30)
function hasServerName() {
  return /[a-z]/i.test(o.server ?? '') && !o.server?.includes(':')
}
const dns = ref(o.custom_dns?.join(', ') ?? '')
const saving = ref(false)
const dnsPresets = ['Google', 'Cloudflare', 'Quad9', 'Custom'].map(name => ({
  title: name === 'Custom' ? t('warp.custom') : name, value: name.toLowerCase(),
}))
const intervals = Array.from({ length: 12 }, (_, i) => (i + 1) * 5)
const noisePresets = computed(() => {
  const { jc, jmin, jmax } = props.defaults
  const base = [jc, jmin, jmax]
  return [base, ...[[6, 10, 50], [16, 40, 70]].filter(values => values.some((v, i) => v !== base[i]))]
})
function matchesNoise([jc, jmin, jmax]: number[]) {
  return o.jc === jc && o.jmin === jmin && o.jmax === jmax
}
const restoreRangesLabel = computed(() => t('warp.restoreSection', { section: 'AWG 3.0' }))
const restoreExtensionsLabel = computed(() => t('warp.restoreSection', { section: 'AWG 3.1' }))
const defaultsMatchRanges = computed(() => matchesRanges(o, props.defaults))
function restoreExtensions() {
  o.random_trailers = props.defaults.random_trailers
  o.disable_cookies = props.defaults.disable_cookies
}
const junk = { jc: 'Jc', jmin: 'Jmin', jmax: 'Jmax' }
const problem = (key: string) => t('warp.errors.' + key)
function setNoise([jc, jmin, jmax]: readonly number[]) {
  Object.assign(o, { jc, jmin, jmax })
}
function applyPacketFields(options: Options): GeneratorAction | undefined {
  for (const key of packetKeys) {
    if (props.supportsInitialPackets) options[key] = packetValue(o[key])
    else delete options[key]
  }
  if (props.supportsI1Modes) return setInitial(options, initial)
}
function profileOptions() {
  const options = { ...o, port: Number(o.port), keepalive: Number(o.keepalive), custom_dns: splitDNS(dns.value) }
  if (supportsRefresh) {
    options.refresh_server_ip_interval = hasServerName() && refreshEnabled.value ? Number(refreshSeconds.value) : 0
  }
  // A number field can be empty or fractional while editing. If its section
  // was disabled, keep valid preferences but never send an undecodable value.
  if (!o.persistent && !numeric(o.keepalive, 1, 65535)) options.keepalive = original.keepalive
  if (!o.noise) {
    for (const key of ['jc', 'jmin', 'jmax'] as const) {
      const max = key === 'jc' ? 2147483647 : 65507
      options[key] = numeric(o[key], 0, max) ? Number(o[key]) : original[key]
    }
  }
  return options
}

async function save() {
  if (saving.value || unsupported || building.value) return
  saving.value = true
  try {
    if (!(await form.value?.validate())?.valid) return
    if (props.supportsInitialPackets && o.initial && packetKeys.some(packetError)) return
    if (props.supportsI1Modes && o.initial && initialProblem(initial, o)) return
    const options = profileOptions()
    const action = applyPacketFields(options)
    const renew = props.supportsI1Modes && o.initial && initial.mode === 'quic' && initial.regenerate
    const command = { ...profile, options, ...(renew && { regenerate_i1: true }), ...(action && { i1_generator_action: action }) }
    if ((await post('save', command)).success) {
      emit('saved')
      emit('close')
    }
  } finally {
    saving.value = false
  }
}
</script>
