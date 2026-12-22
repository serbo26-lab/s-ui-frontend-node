<template>
  <NodeDNSProfile
    :visible="adding"
    :busy="busy"
    :error="store.lastSaveError"
    @close="adding = false"
    @save="addProfile"
  />
  <v-row align="center">
    <v-col
      cols="12"
      sm="6"
    >
      <v-select
        v-model="profile"
        :label="t('nodeUI.dnsProfile')"
        :items="profiles"
        item-title="name"
        item-value="id"
        hide-details
      >
        <template #append>
          <v-btn
            v-tooltip:top="t('nodeUI.addProfile')"
            :aria-label="t('nodeUI.addProfile')"
            icon="mdi-plus"
            variant="text"
            @click="adding = true"
          />
        </template>
      </v-select>
    </v-col>
    <v-col
      cols="12"
      sm="6"
    >
      <v-select
        v-model="zone"
        :label="t('setting.domain')"
        :items="zones"
        item-title="name"
        item-value="id"
        hide-details
      />
    </v-col>
  </v-row>
  <v-alert
    v-if="failed"
    type="error"
    variant="tonal"
    class="mt-4"
  >
    {{ t('certs.failed') }}
  </v-alert>
  <template v-else-if="domain">
    <v-alert
      v-if="problem"
      type="error"
      variant="tonal"
      class="mt-3"
    >
      {{ t('certs.' + problem) }}
    </v-alert>
    <template v-if="!item?.Cert && !item?.Pending">
      <v-row>
        <v-col
          v-for="key in targets"
          :key="key"
          cols="12"
          md="4"
        >
          <v-text-field
            v-model.trim="prefix[key]"
            :label="t('setting.' + key) + ' вЂ” ' + t('nodeUI.prefix')"
            :suffix="'.' + domain"
            hide-details
          />
        </v-col>
        <v-col
          cols="12"
          md="4"
        >
          <v-text-field
            v-model.trim="ip"
            :label="t('certs.ip')"
            :disabled="!needsIP"
            hide-details
          />
        </v-col>
      </v-row>
      <p class="mt-3 text-body-2">
        {{ t('certs.dnsHint') }}
      </p>
    </template>
    <v-divider class="my-4" />
    <v-row align="center">
      <v-col
        cols="12"
        sm="6"
      >
        {{ domain }}, *.{{ domain }}
      </v-col>
      <v-col
        cols="12"
        sm="6"
      >
        <v-progress-circular
          v-if="item?.Pending"
          indeterminate
          size="18"
        />
        {{ status }}
      </v-col>
    </v-row>
    <v-alert
      v-if="item?.Failure"
      type="warning"
      variant="tonal"
      class="mt-3"
    >
      {{ t('certs.' + item.Failure) }}
    </v-alert>
    <template v-if="item">
      <v-row align="center">
        <v-col
          v-if="item.Issued"
          cols="12"
          md="4"
        >
          {{ item.Issuer }} В· {{ t('certs.issued') }} {{ date(item.Issued) }}
        </v-col>
        <v-col
          v-if="item.Expires"
          cols="12"
          md="4"
        >
          {{ t('nodeUI.expires') }} {{ date(item.Expires) }}
        </v-col>
        <v-col
          cols="12"
          md="4"
        >
          <v-switch
            :label="t('certs.auto')"
            :model-value="item.Auto"
            :disabled="busy || item.Pending"
            color="primary"
            hide-details
            @update:model-value="run($event ? 'enable' : 'disable')"
          />
          <small v-if="item.Auto && !item.Pending">{{ t('certs.next') }} {{ date(item.Next) }}</small>
        </v-col>
      </v-row>
    </template>
    <v-row v-if="item?.Cert">
      <v-col
        cols="12"
        md="6"
      >
        <v-text-field
          :label="t('setting.sslKey')"
          :model-value="item.Key"
          readonly
          hide-details
        />
      </v-col>
      <v-col
        cols="12"
        md="6"
      >
        <v-text-field
          :label="t('setting.sslCert')"
          :model-value="item.Cert"
          readonly
          hide-details
        />
      </v-col>
    </v-row>
    <v-row align="center">
      <v-col cols="auto">
        <v-btn
          color="primary"
          :disabled="busy || item?.Pending || cooling || (!item?.Cert && needsIP && !ip)"
          @click="run(item?.Cert ? 'renew' : 'issue')"
        >
          {{ item?.Cert ? t('nodeUI.renew') : t('certs.issue') }}
        </v-btn>
      </v-col>
      <template v-if="item?.Cert">
        <v-col
          v-for="key in targets"
          :key="key"
          cols="auto"
        >
          <v-checkbox
            v-model="selected"
            :value="key"
            :label="t('setting.' + key)"
            hide-details
          />
        </v-col>
        <v-col cols="auto">
          <v-btn
            :disabled="!selected.length || item.Expires <= now || busy"
            @click="apply"
          >
            {{ t('actions.apply') }}
          </v-btn>
        </v-col>
      </template>
    </v-row>
    <p
      v-if="item?.Cert"
      class="mt-3 text-body-2"
    >
      {{ t('certs.hint') }}
    </p>
  </template>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Http from '@/plugins/httputil'
import Nodes from '@/features/nodes/state/nodes'
import NodeDNSProfile from '@/features/nodes/dialogs/NodeDNSProfile.vue'
import { certificatePaths, type Certificate, type Target } from './paths'

const props = defineProps<{ settings: Record<string, string> }>()
const emit = defineEmits<{ apply: [Record<string, string>] }>()
const { t } = useI18n()
const store = Nodes()
const profiles = computed(() => store.resources.dnsprofiles)
const profile = ref<number>()
const zones = computed(() => profiles.value.find((x) => x.id === profile.value)?.zones ?? [])
const zone = ref('')
const domain = computed(() => zones.value.find((x) => x.id === zone.value)?.name)
const rows = ref<Certificate[]>([])
const item = computed(() => rows.value.find((x) => x.Domain === domain.value))
const targets: Target[] = ['interface', 'sub']
const selected = ref<Target[]>([])
const prefix = reactive({ interface: '', sub: '' })
const ip = ref('')
const needsIP = computed(() => !!(prefix.interface || prefix.sub))
const adding = ref(false)
const failed = ref(false)
const problem = ref('')
const busy = ref(false)
const now = ref(Date.now() / 1000)
const cooling = computed(() => !!item.value && item.value.Attempt + 300 > now.value)
const date = (v: number) => new Date(v * 1000).toLocaleString()
const status = computed(() => {
  const c = item.value
  if (c?.Pending) return t(c.Cert ? 'certs.renewing' : 'certs.issuing')
  if (!c?.Cert) return t('nodes.certificateStates.missing')
  if (c.Expires <= now.value) return t('date.expired')
  return t(c.Expires - now.value < 604800 ? 'certs.expiring' : 'certs.valid')
})
watch(profile, () => {
  zone.value = zones.value[0]?.id ?? ''
})
watch(domain, () => {
  problem.value = ''
  prefix.interface = ''
  prefix.sub = ''
  ip.value = ''
  selected.value = []
})

const endpoint = 'api/panel-certificates'
let timer: ReturnType<typeof setTimeout>
let stopped = false
let epoch = 0
async function refresh() {
  const ticket = ++epoch
  clearTimeout(timer)
  const result = await Http.get<Certificate[]>(endpoint)
  if (stopped || ticket !== epoch) return
  failed.value = !result.success
  if (result.success) rows.value = result.obj ?? []
  now.value = Date.now() / 1000
  timer = setTimeout(refresh, rows.value.some((x) => x.Pending) ? 4000 : 60000)
}
onMounted(async () => {
  await store.loadResources()
  profile.value = profiles.value[0]?.id
  if (!stopped) await refresh()
})
onUnmounted(() => {
  stopped = true
  clearTimeout(timer)
})
async function addProfile(data: unknown) {
  const ids = new Set(profiles.value.map((x) => x.id))
  busy.value = true
  try {
    if (await store.resource('dnsprofiles', 'save', data)) {
      adding.value = false
      profile.value = profiles.value.find((x) => !ids.has(x.id))?.id
    }
  } finally {
    busy.value = false
  }
}
async function run(action: string) {
  if (action === 'renew' && !confirm(t('certs.confirm'))) return
  busy.value = true
  try {
    const request = {
      Action: action,
      Domain: domain.value,
      Zone: zone.value,
      Profile: profile.value,
      Panel: prefix.interface,
      Subscription: prefix.sub,
      IP: ip.value,
    }
    const result = await Http.post<string>(endpoint, { data: JSON.stringify(request) })
    problem.value = result.obj || ''
    await refresh()
  } finally {
    busy.value = false
  }
}
function apply() {
  if (!item.value) return
  const patch = certificatePaths(item.value, selected.value)
  if (
    Object.entries(patch).some(([k, v]) => props.settings[k] && props.settings[k] !== v) &&
    !confirm(t('certs.replace'))
  )
    return
  emit('apply', patch)
}
</script>
