<template>
  <Editor
    v-model="enableEditor"
    :data="model.subClashExt"
    :visible="enableEditor"
    :saving="validating"
    :title="$t('editor') + ' - ' + $t('setting.clashSub')"
    @close="enableEditor = false"
    @save="saveEditor"
  >
    <WarpChains
      v-if="enableEditor && model.warpChains && model.warpChains !== '[]'"
      :model-value="model.warpChains"
      summary
    />
  </Editor>
  <v-card class="clash-settings">
    <div
      v-if="optionMixed || optionExt || optionLog || optionTun || optionDns"
      class="clash-options"
    >
      <v-text-field
        v-if="optionMixed"
        v-model.number="mixedPort"
        type="number"
        min="1"
        max="65535"
        label="mixed-port"
        hide-details
      />
      <v-text-field
        v-if="optionExt"
        v-model="externalController"
        label="external-controller"
        hide-details
      />
      <v-select
        v-if="optionLog"
        v-model="logLevel"
        :items="['debug', 'info', 'warning', 'error']"
        label="log-level"
        hide-details
      />
      <v-switch
        v-if="optionMixed"
        v-model="allowLan"
        color="primary"
        label="allow-lan"
        hide-details
      />
      <v-switch
        v-if="optionTun"
        v-model="tun"
        color="primary"
        label="TUN"
        hide-details
      />
      <v-switch
        v-if="optionDns"
        v-model="dns"
        color="primary"
        label="DNS"
        hide-details
      />
    </div>
    <v-card
      v-if="optionRules"
      variant="outlined"
      class="clash-rules-summary"
    >
      <v-btn
        block
        variant="text"
        class="clash-rules-toggle"
        :aria-expanded="rulesExpanded"
        @click="rulesExpanded=!rulesExpanded"
      >
        <span>{{ $t('pages.rules') }} <span class="text-medium-emphasis">({{ ruleCount }})</span></span>
        <v-spacer />
        <v-icon
          :icon="rulesExpanded?'mdi-chevron-up':'mdi-chevron-down'"
          size="small"
        />
      </v-btn>
      <div
        v-if="rulesExpanded"
        class="clash-rules-list"
      >
        <v-select
          v-model="rules"
          :items="ruleChoices"
          return-object
          chips
          closable-chips
          multiple
          hide-details
          :label="$t('pages.rules')"
        >
          <template #chip="{ internalItem }">
            <v-chip
              v-if="inRulePage(internalItem.value)"
              :text="internalItem.title"
              :model-value="true"
              closable
              size="small"
              @mousedown.stop.prevent
              @update:model-value="removeQuickRule(internalItem.value)"
            />
          </template>
        </v-select>
      </div>
      <v-pagination
        v-if="rulesExpanded && rulePages > 1"
        v-model="rulePage"
        :length="rulePages"
        :total-visible="5"
        density="compact"
        class="my-2"
      />
    </v-card>
    <div class="clash-options">
      <v-switch
        v-model="subClashNoDefGrp"
        color="primary"
        :label="$t('setting.clashNoDefGrp')"
        hide-details
      />
      <v-switch
        v-model="subClashSprtAll"
        color="primary"
        :label="$t('setting.clashSprtAll')"
        hide-details
      />
      <v-switch
        v-model="subClashUdp"
        color="primary"
        :label="$t('setting.clashUdp')"
        hide-details
      />
    </div>
    <v-divider />
    <v-card-actions class="flex-wrap justify-end ga-3 px-4 py-2">
      <SharedChecks
        v-if="model.subClashSharedChecks !== undefined"
        v-model="model.subClashSharedChecks"
        :unsaved="unsaved"
        :custom-groups="subClashNoDefGrp"
      />
      <div class="clash-tools">
        <v-btn
          variant="outlined"
          prepend-icon="mdi-tune-variant"
          :disabled="constructorDisabled"
          @click="emit('openConstructor')"
        >
          {{ visualText('constructor') }}
        </v-btn>
        <v-btn
          variant="outlined"
          @click="openEditor"
        >
          {{ $t('editor') }}
        </v-btn>
        <v-menu
          v-model="menu"
          :close-on-content-click="false"
          location="bottom end"
        >
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              data-testid="clash-options"
              append-icon="mdi-chevron-down"
              variant="tonal"
            >
              {{ $t('setting.jsonSubOptions') }}
            </v-btn>
          </template>
          <v-card>
            <v-list data-testid="clash-options-list">
              <v-list-item>
                <v-switch
                  v-model="optionMixed"
                  color="primary"
                  label="mixed-port"
                  hide-details
                />
              </v-list-item>
              <v-list-item>
                <v-switch
                  v-model="optionTun"
                  color="primary"
                  label="TUN"
                  hide-details
                />
              </v-list-item>
              <v-list-item>
                <v-switch
                  v-model="optionExt"
                  color="primary"
                  label="external-controller"
                  hide-details
                />
              </v-list-item>
              <v-list-item>
                <v-switch
                  v-model="optionLog"
                  color="primary"
                  label="log-level"
                  hide-details
                />
              </v-list-item>
              <v-list-item>
                <v-switch
                  v-model="optionDns"
                  color="primary"
                  label="DNS"
                  hide-details
                />
              </v-list-item>
              <v-list-item>
                <v-switch
                  v-model="optionRules"
                  color="primary"
                  label="rules"
                  hide-details
                />
              </v-list-item>
            </v-list>
          </v-card>
        </v-menu>
      </div>
    </v-card-actions>
    <v-dialog
      :model-value="!!pendingRemoval"
      max-width="460"
      @update:model-value="pendingRemoval = undefined"
    >
      <v-card>
        <v-card-title>{{ visualText('remove') }} · {{ pendingRemoval }}</v-card-title>
        <v-divider />
        <v-card-text>{{ visualText('removeSection') }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn
            variant="outlined"
            @click="pendingRemoval = undefined"
          >
            {{ visualText('cancel') }}
          </v-btn>
          <v-btn
            variant="tonal"
            color="error"
            data-testid="clash-remove-section"
            @click="removeSection"
          >
            {{ visualText('remove') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRegexValidation } from '@/features/clashVisual/regexValidation'
import { push } from 'notivue'
import Editor from './Editor.vue'
import SharedChecks from '@/features/clashVisual/SharedChecks.vue'
import WarpChains from '@/features/warp/WarpChains.vue'
import yaml from 'yaml'
import { i18n } from '@/locales'
import { useVisualText } from '@/features/clashVisual/text'
import { newGroupCycle } from '@/features/clashVisual/groupCycles'
import { changeQuickRules, quickRules, mergeQuickSelection } from '@/features/clashVisual/quickRules'
import { deleteValue, mapping, setValue, strings, type Mapping } from '@/features/clashVisual/model'
const visualText=useVisualText()
defineProps<{ constructorDisabled?: boolean; unsaved?: boolean }>()
const emit=defineEmits<{openConstructor:[]}>()

// Only the settings rows this form touches. The parent owns the whole
// settings object and keeps the rest of it.
interface ClashSettings {
  subClashExt: string
  warpChains?: string
  subClashNoDefGrp: string
  subClashSprtAll: string
  subClashUdp: string
  subClashSharedChecks?: string
}

// The clash config the editor round-trips, parsed out of the stored YAML.
// Its values are whatever the operator typed, so every read asserts the
// shape it expects.
type MetaJson = Record<string, unknown>

// The parent owns the object and this component edits it in place, so it is a
// model rather than a plain prop.
const model = defineModel<ClashSettings>('settings', { required: true })

const enableEditor = ref(false)
const { validate, validating, cancel } = useRegexValidation()
watch(enableEditor, cancel, {flush: "sync"})
const menu = ref(false)
const rulesExpanded = ref(false)

const defaultConfig = {
  "mixed-port": 7890,
  "allow-lan": false,
  "mode": "rule",
  "log-level": "info",
  "external-controller": "127.0.0.1:9090",
  "tun": {
    "enable": true,
    "stack": "system",
    "auto-route": true,
    "auto-detect-interface": true,
    "dns-hijack": ["any:53"],
  },
  "dns": {
    "enable": true,
    "ipv6": false,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "default-nameserver": ["8.8.8.8","1.1.1.1"],
    "nameserver": [
      "https://doh.pub/dns-query",
      "https://1.0.0.1/dns-query"
    ],
    "fallback": ["tcp://9.9.9.9:53"],
    "fake-ip-filter": ["*.lan", "localhost", "*.local"]
  },
  "rules": [
    "GEOIP,Private,DIRECT",
    "MATCH,Proxy"
  ]
}

const rulesIP = [
  { title: 'Private-Direct', value: 'GEOIP,Private,DIRECT' },
  { title: 'Private-Block', value: 'GEOIP,Private,REJECT' },
  { title: 'LAN-Direct', value: 'GEOIP,LAN,DIRECT' },
  { title: 'LAN-Block', value: 'GEOIP,LAN,REJECT' },
  { title: 'Ads-Direct', value: 'GEOIP,Ads,DIRECT' },
  { title: 'Ads-Block', value: 'GEOIP,Ads,REJECT' },
  { title: '🇨🇳 China-Direct', value: 'GEOIP,CN,DIRECT' },
  { title: '🇨🇳 China-Block', value: 'GEOIP,CN,REJECT' },
  { title: '🇮🇷 Iran-Direct', value: 'GEOIP,CATEGORY-IR,DIRECT' },
  { title: '🇮🇷 Iran-Block', value: 'GEOIP,CATEGORY-IR,REJECT' },
  { title: '🇻🇳 Vietnam-Direct', value: 'GEOIP,CATEGORY-VN,DIRECT' },
  { title: '🇻🇳 Vietnam-Block', value: 'GEOIP,CATEGORY-VN,REJECT' },
  { title: '🇯🇵 Japan-Direct', value: 'GEOIP,JP,DIRECT' },
  { title: '🇯🇵 Japan-Block', value: 'GEOIP,JP,REJECT' },
]

const metaJson = computed((): Mapping => {
  try {
    const parsed = yaml.parse(model.value.subClashExt, {merge: true})
    return mapping(parsed) ? parsed : {}
  } catch {
    return {}
  }
})

const optionMixed = computed({
  get: (): boolean => (metaJson.value['mixed-port'] as number)>0,
  set: (v:boolean) => {
    updateTemplate(source => {
      const change = (text: string, key: 'mixed-port' | 'allow-lan') =>
        v ? setValue(text, [key], defaultConfig[key]) : deleteValue(text, [key])
      return change(change(source, 'mixed-port'), 'allow-lan')
    })
  },
})

type Section = 'tun' | 'dns' | 'rules'
const pendingRemoval = ref<Section>()
function sectionOption(key: Section) {
  return computed({
    get: () => Object.hasOwn(metaJson.value, key),
    set: (enabled: boolean) => {
      if (!enabled) {
        pendingRemoval.value = key
        return
      }
      updateTemplate(source => {
        if (Object.hasOwn(metaJson.value, key)) return source
        const next = setValue(source, [key], defaultConfig[key])
        return key === 'rules' && !Object.hasOwn(metaJson.value, 'mode')
          ? setValue(next, ['mode'], defaultConfig.mode)
          : next
      })
    },
  })
}
function removeSection() {
  const key = pendingRemoval.value
  pendingRemoval.value = undefined
  if (!key) return
  updateTemplate(source => {
    const next = deleteValue(source, [key])
    return key === 'rules' && metaJson.value.mode === defaultConfig.mode
      ? deleteValue(next, ['mode'])
      : next
  })
}
const optionTun = sectionOption('tun')
const optionDns = sectionOption('dns')
const optionRules = sectionOption('rules')

const optionExt = computed({
  get: (): boolean => ((metaJson.value['external-controller'] as string | undefined)?.length?? 0)>0,
  set: (v:boolean) => { updateMetaJson(v ? defaultConfig['external-controller'] : null, 'external-controller') },
})

const optionLog = computed({
  get: (): boolean => ((metaJson.value['log-level'] as string | undefined)?.length?? 0)>0,
  set: (v:boolean) => { updateMetaJson(v ? defaultConfig['log-level'] : null, 'log-level') },
})

const mixedPort = computed({
  get: (): number => metaJson.value['mixed-port'] as number,
  set: (v:number) => { updateMetaJson(v, 'mixed-port') },
})

const allowLan = computed({
  get: (): boolean => metaJson.value['allow-lan'] as boolean,
  set: (v:boolean) => { updateMetaJson(v, 'allow-lan') },
})

const externalController = computed({
  get: (): string => metaJson.value['external-controller'] as string,
  set: (v:string) => { updateMetaJson(v, 'external-controller') },
})

const logLevel = computed({
  get: (): string => metaJson.value['log-level'] as string,
  set: (v:string) => { updateMetaJson(v, 'log-level') },
})

const dns = computed({
  get: (): boolean => !!(metaJson.value.dns as MetaJson | undefined)?.enable,
  set: (v:boolean) => toggleBlock('dns', v),
})

const tun = computed({
  get: (): boolean => (metaJson.value['tun'] as MetaJson | undefined)?.['enable'] as boolean ?? false,
  set: (v:boolean) => toggleBlock('tun', v),
})

const ruleCount = computed(()=>Array.isArray(metaJson.value.rules)?metaJson.value.rules.length:0)

function updateTemplate(operation: (source: string) => string) {
  try {
    const result = operation(model.value.subClashExt)
    model.value.subClashExt = result.trim() === '{}' ? '' : result
  } catch {
    push.error({ message: visualText('unsafe'), duration: 5000 })
  }
}

function toggleBlock(key: 'tun' | 'dns', enable: boolean) {
  const existing = metaJson.value[key]
  updateTemplate(source => {
    if (!mapping(existing)) throw new Error(key)
    return setValue(source, [key, 'enable'], enable)
  })
}

const visibleRules = computed(() => quickRules(strings(metaJson.value.rules as string[])))
const ruleChoices = computed(() => rulesIP.map(({title, value}) => {
  const index = visibleRules.value.indexOf(value)
  return {title, value: index < 0 ? value : index}
}))
const rulesPerPage = 40
const rulePage = ref(1)
const rulePages = computed(() => Math.max(1, Math.ceil(visibleRules.value.length / rulesPerPage)))
watch(rulePages, count => { rulePage.value = Math.min(rulePage.value, count) }, { flush: 'sync' })
const ruleOffset = computed(() => (rulePage.value - 1) * rulesPerPage)
function inRulePage(index: number) {
  return index >= ruleOffset.value && index < ruleOffset.value + rulesPerPage
}

type RuleChip = { title: string; value: number | string }
const rules = computed<RuleChip[]>({
  get: () => {
    const start = ruleOffset.value
    const page = visibleRules.value.slice(start, start + rulesPerPage).map((rule, index) => ({
      title: rulesIP.find(item => item.value === rule)?.title ?? rule,
      value: start + index,
    }))
    // Keep checkmarks for presets on other pages without mounting their chips.
    const presets = ruleChoices.value.filter(item => typeof item.value === 'number' && !inRulePage(item.value))
    return [...page, ...presets]
  },
  set: selected => {
    const next = mergeQuickSelection(visibleRules.value.length, rules.value, selected)
    updateTemplate(source => changeQuickRules(source, next))
  },
})

function removeQuickRule(index: number) {
  rules.value = rules.value.filter(item => item.value !== index)
}

const subClashNoDefGrp = computed({
  get: (): boolean => model.value.subClashNoDefGrp == "true",
  set: (v:boolean) => { model.value.subClashNoDefGrp = v ? "true" : "false" },
})

const subClashSprtAll = computed({
  get: (): boolean => model.value.subClashSprtAll == "true",
  set: (v:boolean) => { model.value.subClashSprtAll = v ? "true" : "false" },
})

const subClashUdp = computed({
  get: (): boolean => model.value.subClashUdp == "true",
  set: (v:boolean) => { model.value.subClashUdp = v ? "true" : "false" },
})

function openEditor() {
  enableEditor.value = true
}

function saveEditor(data:string) {
  try {
    const result = data.trim() ? yaml.parse(data, {merge: true}) : {}
    if (!mapping(result)) throw new Error('Expected a YAML mapping')
    const cycle = newGroupCycle(metaJson.value, result, subClashSprtAll.value)
    if (cycle) {
      push.error({ message: visualText('cycle') + cycle.join(' → '), duration: 5000 })
      return
    }
    const before = model.value.subClashExt
    validate(result, metaJson.value, issues => {
      const issue = issues[0]
      if (issue) {
        push.error({ message: visualText(issue.term) + issue.detail, duration: 5000 })
        return
      }
      if (before !== model.value.subClashExt) return
      model.value.subClashExt = data
      enableEditor.value = false
    })
  } catch {
    push.error({
      message: i18n.global.t('failed') + ": " + i18n.global.t('error.invalidData'),
      duration: 5000,
    })
    return
  }
}

function updateMetaJson(data: string | number | boolean | null, key:string) {
  updateTemplate(source => data === null ? deleteValue(source, [key]) : setValue(source, [key], data))
}
</script>
<style scoped>
.clash-settings { container-type: inline-size; }
.clash-options {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  gap: 8px 16px;
  padding: 8px 16px;
}
.clash-options > * { min-width: 0; }
.clash-tools {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
}
.clash-tools .v-btn { margin: 0; }
.clash-rules-summary { min-width: 0; margin: 8px 16px; }
@container (max-width: 640px) {
  .clash-options { grid-template-columns: 1fr; gap: 4px; }
  .clash-tools { width: 100%; }
  .clash-tools .v-btn { flex: 1 1 auto; }
}
@container (max-width: 360px) {
  .clash-tools .v-btn { min-width: 0; white-space: normal; height: auto; min-height: 36px; }
  .clash-tools .v-btn :deep(.v-btn__content) { white-space: normal; overflow-wrap: anywhere; }
}

.clash-rules-toggle{justify-content:flex-start;letter-spacing:normal;text-transform:none;min-height:44px}
.clash-rules-toggle :deep(.v-btn__content){width:100%;display:flex;gap:8px;align-items:center}
.clash-rules-list{max-height:240px;overflow:auto;padding:8px 10px 10px;border-top:1px solid rgba(var(--v-border-color),var(--v-border-opacity))}
</style>
