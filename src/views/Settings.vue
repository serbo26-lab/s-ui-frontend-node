<template>
  <v-card
    :loading="loading"
    :class="{ 'nodes-settings': isNodes }"
  >
    <v-tabs
      v-model="tab"
      class="nodes-page-tabs"
      color="primary"
      :direction="isNodes && $vuetify.display.mdAndUp ? 'vertical' : 'horizontal'"
      :align-tabs="isNodes ? 'start' : 'center'"
      show-arrows
    >
      <v-tab value="certificates">
        {{ $t('certs.title') }}
      </v-tab>
      <v-tab value="t1">
        {{ $t('setting.interface') }}
      </v-tab>
      <v-tab value="t2">
        {{ $t('setting.sub') }}
      </v-tab>
      <v-tab value="t3">
        {{ $t('setting.jsonSub') }}
      </v-tab>
      <v-tab value="t4">
        {{ $t('setting.clashSub') }}
      </v-tab>
      <v-tab
        v-if="settings.subShadowrocket !== undefined"
        value="shadowrocket"
        data-testid="sr-tab"
      >
        {{ $t('sr.tab') }}
      </v-tab>
      <v-tab
        v-if="settings.subHappRouting !== undefined"
        value="happ"
      >
        {{ $t('happ.tab') }}
      </v-tab>
    </v-tabs>
    <v-card-text>
      <ConfigConflict
        v-if="stale"
        @reload="loadData"
      />
      <v-alert
        v-if="refreshPending"
        class="mb-4"
        type="warning"
        variant="tonal"
        :text="$t('savedRefresh.notice')"
      />
      <v-row
        class="nodes-page-toolbar"
        align="center"
        justify="center"
        style="margin-bottom: 10px;"
      >
        <v-col
          v-if="!ready"
          cols="auto"
        >
          <v-btn
            color="primary"
            :loading="loading"
            @click="loadData"
          >
            {{ $t('savedRefresh.refresh') }}
          </v-btn>
        </v-col>
        <v-col
          v-else
          cols="auto"
        >
          <v-btn
            color="primary"
            :loading="loading"
            :disabled="stale || !stateChange || !validSettings"
            @click="save"
          >
            {{ $t('actions.save') }}
          </v-btn>
        </v-col>
        <v-col cols="auto">
          <v-btn
            variant="outlined"
            color="warning"
            :loading="loading"
            :disabled="!ready || stale || stateChange"
            @click="restartApp"
          >
            {{ $t('actions.restartApp') }}
          </v-btn>
        </v-col>
        <!-- The core cannot be held down any other way: a plain stop is undone by
           the watchdog within five seconds. -->
        <v-col cols="auto">
          <v-btn
            variant="outlined"
            :color="maintenance ? 'success' : 'error'"
            :loading="loading"
            :disabled="!ready || stale || stateChange"
            @click="toggleMaintenance"
          >
            {{ maintenance ? $t('actions.startCore') : $t('actions.stopCore') }}
          </v-btn>
        </v-col>
      </v-row>
      <ClashVisualDialog
        v-model="visualOpen"
        v-model:source="settings.subClashExt"
        v-model:chains="settings.warpChains"
        :no-default="settings.subClashNoDefGrp==='true'"
        :support-all="settings.subClashSprtAll==='true'"
      />
      <v-alert
        v-if="maintenance"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-4"
        :text="$t('setting.maintenanceOnHint')"
      />
      <v-window
        v-model="tab"
        :inert="!ready || loading"
      >
        <v-window-item value="certificates">
          <Certificates
            v-if="ready && tab === 'certificates'"
            :settings="settings"
            :saved="oldSettings"
            @apply="patch => Object.assign(settings, patch)"
          />
        </v-window-item>
        <v-window-item value="t1">
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.webListen"
                :label="$t('setting.addr')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="webPort"
                min="1"
                type="number"
                :label="$t('setting.port')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.webPath"
                :label="$t('setting.webPath')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.webDomain"
                :label="$t('setting.domain')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.webKeyFile"
                :label="$t('setting.sslKey')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.webCertFile"
                :label="$t('setting.sslCert')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.webURI"
                :label="$t('setting.webUri')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.trustedProxies"
                v-tooltip:top="$t('setting.trustedProxiesHint')"
                :label="$t('setting.trustedProxies')"
                hide-details
                placeholder="127.0.0.0/8,::1/128"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="sessionMaxAge"
                type="number"
                min="0"
                :label="$t('setting.sessionAge')"
                :suffix="$t('date.m')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.trafficAge"
                inputmode="numeric"
                :label="$t('setting.trafficAge')"
                :suffix="$t('date.d')"
                :error-messages="validTrafficAge ? [] : [$t('trafficActions.ageInvalid')]"
                hide-details="auto"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="statsBucketSeconds"
                v-tooltip:top="$t('setting.statsBucketSecondsHint')"
                type="number"
                min="1"
                :label="$t('setting.statsBucketSeconds')"
                :suffix="$t('date.s')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="settings.nodeStatsBucketSeconds !== undefined"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.nodeStatsBucketSeconds"
                v-tooltip:top="$t('trafficActions.nodeStatsBucketSecondsHint')"
                inputmode="numeric"
                :label="$t('trafficActions.nodeStatsBucketSeconds')"
                :suffix="$t('date.s')"
                :error-messages="validNodeInterval ? [] : [$t('trafficActions.nodeStatsBucketSecondsError')]"
                hide-details="auto"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.timeLocation"
                :label="$t('setting.timeLoc')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.globalReset"
                v-tooltip:top="$t('setting.globalResetHint')"
                :label="$t('setting.globalReset')"
                hide-details
                placeholder="0 0 1 * *"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="changesLog"
                v-tooltip:top="$t('setting.changesLogHint')"
                color="primary"
                :label="$t('setting.changesLog')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="changesAge"
                v-tooltip:top="$t('setting.changesAgeHint')"
                type="number"
                min="0"
                :disabled="!changesLog"
                :label="$t('setting.changesAge')"
                :suffix="$t('date.d')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-window-item>

        <v-window-item value="t2">
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="subEncode"
                color="primary"
                :label="$t('setting.subEncode')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="subShowInfo"
                color="primary"
                :label="$t('setting.subInfo')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="subRemarkPrefix"
                color="primary"
                :label="$t('setting.subRemarkPrefix')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.subListen"
                :label="$t('setting.addr')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="subPort"
                type="number"
                min="1"
                :label="$t('setting.port')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.subKeyFile"
                :label="$t('setting.sslKey')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.subCertFile"
                :label="$t('setting.sslCert')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.subDomain"
                :label="$t('setting.domain')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.subPath"
                :label="$t('setting.path')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="subUpdates"
                type="number"
                min="0"
                :label="$t('setting.update')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="settings.subURI"
                :label="$t('setting.subUri')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              cols="12"
              md="8"
            >
              <v-textarea
                v-model="settings.subCustomHeaders"
                v-tooltip:top="$t('setting.subCustomHeadersHint')"
                :label="$t('setting.subCustomHeaders')"
                :placeholder="'announce: Hello!\nannounce-url: https://example.com/'"
                auto-grow
                rows="3"
                hide-details
              />
            </v-col>
          </v-row>
          <SubImportSettings
            v-if="settings.subImportEnabled && typeof settings.subImportApps === 'string'"
            v-model="settings.subImportApps"
            v-model:enabled="settings.subImportEnabled"
            :defaults="importDefaults"
            :invalid="importErrors"
            :disabled="loading"
          />
        </v-window-item>

        <v-window-item value="t3">
          <SubJsonExtVue :settings="settings" />
        </v-window-item>

        <v-window-item value="t4">
          <SubClashExtVue
            :settings="settings"
            :constructor-disabled="loading"
            :unsaved="!ready || loading || stale || stateChange"
            @open-constructor="visualOpen=true"
          />
        </v-window-item>
        <v-window-item
          v-if="settings.subShadowrocket !== undefined"
          value="shadowrocket"
        >
          <v-card>
            <v-row align="center">
              <v-col
                cols="12"
                md="4"
              >
                <v-switch
                  v-model="settings.subShadowrocket"
                  data-testid="sr-enable"
                  color="primary"
                  true-value="true"
                  false-value="false"
                  hide-details
                  :label="$t('sr.enable')"
                />
              </v-col>
              <v-col
                cols="12"
                md="4"
              >
                <v-text-field
                  v-model="settings.subShadowrocketIP"
                  v-tooltip:top="$t('sr.hint')"
                  :label="$t('sr.ip')"
                  :error-messages="srInvalidIP ? $t('sr.invalidIP') : []"
                  hide-details="auto"
                  dir="ltr"
                />
              </v-col>
            </v-row>
            <v-alert
              v-if="settings.subShadowrocket === 'true' && (!srBase || srBase.startsWith('http:'))"
              class="my-4"
              variant="tonal"
              type="warning"
              :text="$t(srBase ? 'sr.http' : 'sr.base')"
            />
            <v-progress-linear
              v-if="checkingTemplate"
              indeterminate
            />
            <v-alert
              v-else-if="filterLine || checkFailed"
              type="warning"
              variant="tonal"
              density="compact"
              class="ma-2"
              data-testid="sr-template-warning"
            >
              <template v-if="filterLine">
                {{ $t('srFilter.line', { line: filterLine }) }}
                <bdi v-if="filterGroup"> · {{ filterGroup }}</bdi>
              </template>
              <template v-else>
                {{ $t('srFilter.checkFailed') }}
                <v-btn
                  variant="text"
                  @click="retryCheck"
                >
                  {{ $t('actions.update') }}
                </v-btn>
              </template>
            </v-alert>
            <ShadowrocketEditor
              v-model="settings.subShadowrocketConf"
              :chains="ready ? settings.subShadowrocketChains : undefined"
              :warp-only="ready ? settings.subShadowrocketWarpOnlyChains : undefined"
              :disabled="loading || stale"
              :update-u-r-l="(srBase || 'https://subscription.invalid/') + '{client-token}/shadowrocket.conf'"
              @validity="srValid = $event"
              @update:chains="settings.subShadowrocketChains = $event"
              @update:warp-only="settings.subShadowrocketWarpOnlyChains = $event"
            >
              <ShadowrocketFilter
                v-if="ready && typeof settings.subShadowrocketFilter === 'string' && stamps?.subShadowrocketFilter"
                v-model="settings.subShadowrocketFilter"
                :routes="srRoutes"
                :disabled="loading || stale"
              />
            </ShadowrocketEditor>
          </v-card>
        </v-window-item>
        <v-window-item
          v-if="settings.subHappRouting !== undefined"
          value="happ"
        >
          <HappEditor
            v-model="settings.subHappRouting"
            :disabled="loading || stale"
            :available="happAvailable"
          />
        </v-window-item>
      </v-window>
    </v-card-text>
  </v-card>
</template>

<script lang="ts" setup>
import { useTemplateCheck } from '@/features/shadowrocketFilter/useTemplateCheck'
import { readPolicy } from '@/features/shadowrocketFilter/policy'
import ShadowrocketFilter from '@/features/shadowrocketFilter/ShadowrocketFilter.vue'
import ShadowrocketEditor from '@/features/shadowrocket/ShadowrocketEditor.vue'
import { previewBase, publicShadowrocketIP, trimSubscriptionIP } from '@/features/shadowrocketLinks/urls'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import { i18n } from '@/locales'
import { Ref, computed, inject, onMounted, ref } from 'vue'
import HttpUtils from '@/plugins/httputil'
import Certificates from '@/features/certificates/Certificates.vue'
import ConfigConflict from '@/components/ConfigConflict.vue'
import { settingsRestartURL } from '@/plugins/panelRestart'
import { savedData, settingsConflict, type SaveResult } from '@/plugins/saveResponse'
import { FindDiff } from '@/plugins/utils'
import HappEditor from '@/features/happ/HappEditor.vue'
import { invalidApps, readImports } from '@/components/subImport'
import SubImportSettings from '@/components/SubImportSettings.vue'
import SubJsonExtVue from '@/components/SubJsonExt.vue'
import SubClashExtVue from '@/components/SubClashExt.vue'
import { validSharedChecks } from '@/features/clashVisual/sharedChecks'
import ClashVisualDialog from '@/features/clashVisual/ClashVisualDialog.vue'
const visualOpen=ref(false)
import { push } from 'notivue'
import Data from '@/store/modules/data'

const { isNodes } = useThemeSwitcher()
const tab = ref("t1")
const loading:Ref = inject('loading')?? ref(false)
const oldSettings = ref<Record<string, string>>({})

const settings = ref({
	webListen: "",
	webDomain: "",
	webPort: "2095",
	webCertFile: "",
	webKeyFile: "",
  webPath: "/app/",
  webURI: "",
  trustedProxies: "127.0.0.0/8,::1/128",
	sessionMaxAge: "0",
  trafficAge: "30",
  statsBucketSeconds: "60",
  nodeStatsBucketSeconds: "600",
	timeLocation: "Asia/Tehran",
  subListen: "",
	subPort: "2096",
	subPath: "/sub/",
	subDomain: "",
	subCertFile: "",
	subKeyFile: "",
	subUpdates: "12",
	subEncode: "true",
	subShowInfo: "false",
	subRemarkPrefix: "true",
	subURI: "",
	subCustomHeaders: "",
  subHappRouting: "",
  subImportEnabled: "",
  subImportApps: "",
  subJsonExt: "",
  subClashExt: "",
  subShadowrocket: "false",
  subShadowrocketConf: "",
  subShadowrocketChains: "[]",
  subShadowrocketWarpOnlyChains: "[]",
  subShadowrocketFilter: "",
  subShadowrocketIP: "",
  warpChains: "[]",
  subClashNoDefGrp: "false",
  subClashSprtAll: "false",
  subClashUdp: "false",
  subClashSharedChecks: "",
  globalReset: "",
  changesLog: "true",
  changesAge: "30",
})

// The panel settings, exactly as the block above spells them out.
type PanelSettings = typeof settings.value
const srValid = ref(true)
const srBase = computed(() => previewBase(settings.value))

const importDefaults = ref('')
type EditorSettings = { subImportDefaults?: string; settings: PanelSettings; settingsBase?: Record<string, string> }
const stamps = ref<Record<string, string>>()
let initialSettings: PanelSettings | undefined
const stale = ref(false)
const ready = ref(false)
const refreshPending = ref(false)
const srRoutes = computed(() => ({
  template: settings.value.subShadowrocketConf ?? '',
  chains: settings.value.subShadowrocketChains ?? '[]',
  warpOnly: settings.value.subShadowrocketWarpOnlyChains ?? '[]',
}))
const filterEdited = computed(() => settings.value.subShadowrocketConf !== oldSettings.value.subShadowrocketConf ||
  settings.value.subShadowrocketFilter !== oldSettings.value.subShadowrocketFilter)
const restrictedTemplate = computed(() => {
  if (!ready.value || !stamps.value?.subShadowrocketFilter || (!filterEdited.value && tab.value !== 'shadowrocket')) return ''
  return readPolicy(settings.value.subShadowrocketFilter)?.enabled ? srRoutes.value.template : ''
})
const {
  line: filterLine, group: filterGroup, pending: checkingTemplate, failed: checkFailed,
  invalid: invalidTemplate, retry: retryCheck,
} = useTemplateCheck(restrictedTemplate)

// All numeric fields used by the computed inputs are strings on the wire.
const usableSettings = (data?: PanelSettings): data is PanelSettings => {
  const keys = ['webPath', 'webPort', 'subPort', 'subUpdates', 'sessionMaxAge', 'trafficAge', 'statsBucketSeconds'] as const
  return keys.every(key => typeof data?.[key] === 'string')
}

const validStamps = (response: EditorSettings) =>
  Object.keys(response.settings).every(key => !!response.settingsBase?.[key])

const setData = (data: PanelSettings, base?: Record<string, string>) => {
  initialSettings ??= { ...data }
  stamps.value = base
  stale.value = false
  settings.value = data
  oldSettings.value = { ...data }
  ready.value = true
  refreshPending.value = false
}

const loadData = async () => {
  loading.value = true
  try {
    const msg = await HttpUtils.get<PanelSettings | EditorSettings>('api/settings', { editor: 1 }, {
      headers: { 'Cache-Control': 'no-cache' },
    })
    if (!msg.success || !msg.obj) return
    if ('settings' in msg.obj) {
      if (usableSettings(msg.obj.settings) && validStamps(msg.obj)) {
        importDefaults.value = msg.obj.subImportDefaults ?? ''
        setData(msg.obj.settings, msg.obj.settingsBase)
      }
    } else if (usableSettings(msg.obj)) {
      // A server predating editor stamps returns the original flat map.
      setData(msg.obj)
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

const save = async () => {
  if (!ready.value || loading.value || stale.value || !stateChange.value || !validSettings.value) return
  if (settings.value.trafficAge === '0' && oldSettings.value.trafficAge !== '0'
      && !confirm(i18n.global.t('trafficActions.ageConfirm'))) return
  loading.value = true
  try {
    // Post only the changed fields so another tab's edits are preserved.
    const changed = FindDiff.changed(settings.value, oldSettings.value)
    const base = stamps.value
    const guard = base ? Object.fromEntries(Object.keys(changed).map(key => [key, base[key]])) : undefined
    const msg = await HttpUtils.post<SaveResult<EditorSettings>>('api/save', {
      object: 'settings', action: 'set', data: JSON.stringify(changed),
      ...(guard && { settingsBase: JSON.stringify(guard) }),
    })
    if (!msg.success) {
      if (msg.msg === settingsConflict) stale.value = true
      return
    }
    const updated = savedData(msg)
    if (!updated || !usableSettings(updated.settings) || (base && !validStamps(updated))) {
      // The settings are already stored. Only allow another GET until the
      // server supplies a fresh baseline for the next field-level diff.
      ready.value = false
      refreshPending.value = true
      Data().invalidateData()
      await loadData().catch(() => undefined)
      return
    }
    importDefaults.value = updated.subImportDefaults ?? importDefaults.value
    setData(updated.settings, updated.settingsBase)
    push.success({
      title: i18n.global.t('success'),
      duration: 5000,
      message: i18n.global.t('actions.set') + " " + i18n.global.t('pages.settings')
    })
  } finally {
    loading.value = false
  }
}

const maintenance = computed((): boolean => Data().maintenance)

// Stopping the core is deliberate downtime for every user, so it is confirmed
// rather than done on a single click.
const toggleMaintenance = async () => {
  const turningOn = !maintenance.value
  if (turningOn && !confirm(i18n.global.t('setting.maintenanceConfirm'))) return

  loading.value = true
  const msg = await HttpUtils.post('api/maintenance', { enable: turningOn })
  if (msg.success) {
    Data().maintenance = turningOn
    push.success({
      title: i18n.global.t('success'),
      duration: 5000,
      message: i18n.global.t(turningOn ? 'setting.maintenanceOn' : 'setting.maintenanceOff')
    })
  }
  loading.value = false
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

const restartApp = async () => {
  if (loading.value || !ready.value || stale.value || stateChange.value) return
  loading.value = true
  try {
    const msg = await HttpUtils.post('api/restartApp', {})
    if (!msg.success) return
    const target = settingsRestartURL(settings.value, window.location, initialSettings)
    // The server schedules the restart three seconds after its response.
    await sleep(4000)
    window.location.replace(target)
  } finally {
    loading.value = false
  }
}

const subEncode = computed({
  get: () => { return settings.value.subEncode == "true" },
  set: (v:boolean) => { settings.value.subEncode = v ? "true" : "false" }
})

const subShowInfo = computed({
  get: () => { return settings.value.subShowInfo == "true" },
  set: (v:boolean) => { settings.value.subShowInfo = v ? "true" : "false" }
})

const subRemarkPrefix = computed({
  get: () => { return settings.value.subRemarkPrefix == "true" },
  set: (v:boolean) => { settings.value.subRemarkPrefix = v ? "true" : "false" }
})

const webPort = computed({
  get: () => { return settings.value.webPort.length>0 ? parseInt(settings.value.webPort) : 2095 },
  set: (v:number) => { settings.value.webPort = v>0 ? v.toString() : "2095" }
})

const sessionMaxAge = computed({
  get: () => { return settings.value.sessionMaxAge.length>0 ? parseInt(settings.value.sessionMaxAge) : 0 },
  set: (v:number) => { settings.value.sessionMaxAge = v>0 ? v.toString() : "0" }
})

// Keep the raw text until validation. Only a literal zero requests deletion.
const validTrafficAge = computed(() => {
  const age = settings.value.trafficAge
  return typeof age === 'string' && /^(0|[1-9]\d*)$/.test(age) && Number(age) <= 2147483647
})

const validNodeInterval = computed(() => {
  const value = settings.value.nodeStatsBucketSeconds
  // A backend without node history does not send this setting.
  return value === undefined || (typeof value === 'string' && /^[1-9]\d*$/.test(value) && Number(value) <= 86400)
})

const changesLog = computed({
  get: () => { return settings.value.changesLog != "false" },
  set: (v:boolean) => { settings.value.changesLog = v ? "true" : "false" }
})

const changesAge = computed({
  get: () => { return settings.value.changesAge?.length>0 ? Number.parseInt(settings.value.changesAge, 10) : 30 },
  set: (v:number) => { settings.value.changesAge = v>0 ? Math.floor(v).toString() : "0" }
})

const statsBucketSeconds = computed({
  get: () => { return settings.value.statsBucketSeconds.length>0 ? parseInt(settings.value.statsBucketSeconds) : 60 },
  set: (v:number) => { settings.value.statsBucketSeconds = v>0 ? v.toString() : "60" }
})

const subPort = computed({
  get: () => { return settings.value.subPort.length>0 ? parseInt(settings.value.subPort) : 2096 },
  set: (v:number) => { settings.value.subPort = v>0 ? v.toString() : "2096" }
})

const subUpdates = computed({
  get: () => { return settings.value.subUpdates.length>0 ? parseInt(settings.value.subUpdates) : 12 },
  set: (v:number) => { settings.value.subUpdates = v>0 ? v.toString() : "12" }
})

const happAvailable = computed(() => {
  const app = readImports(settings.value.subImportApps)?.happ
  return settings.value.subImportEnabled === 'true' && !!app && !app.disabled
})
const importErrors = computed(() => settings.value.subImportApps === oldSettings.value.subImportApps
  ? [] : invalidApps(settings.value.subImportApps, importDefaults.value))
// The backend validates every submitted IP, even when a proxy URI takes
// precedence. Leave unrelated settings editable on older installations.
const srInvalidIP = computed(() => {
  const ip = settings.value.subShadowrocketIP
  const normalized = trimSubscriptionIP(ip ?? '')
  return ip !== oldSettings.value.subShadowrocketIP && !!normalized && !publicShadowrocketIP(normalized)
})
const validSettings = computed(() => validTrafficAge.value && validNodeInterval.value && validSharedChecks(settings.value.subClashSharedChecks) && srValid.value && (!filterEdited.value || !invalidTemplate.value) && !srInvalidIP.value && !importErrors.value.length)
const stateChange = computed(() => {
  return !FindDiff.deepCompare(settings.value,oldSettings.value)
})
</script>
