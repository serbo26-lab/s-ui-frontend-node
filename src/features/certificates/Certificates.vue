<template>
  <NodeDNSProfile
    :visible="adding"
    :busy="busy"
    :error="store.lastSaveError"
    @close="adding = false"
    @save="addProfile"
  />
  <v-divider class="mb-3">
    DNS
  </v-divider>
  <v-row
    v-if="profiles.length"
    align="center"
  >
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
      />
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
  <v-btn
    prepend-icon="mdi-plus"
    class="mt-3 mb-3"
    :disabled="busy"
    @click="adding = true"
  >
    {{ t('nodeUI.addProfile') }}
  </v-btn>
  <v-alert
    v-if="failed"
    type="error"
    variant="tonal"
    class="mt-4"
  >
    {{ t('certs.failed') }}
  </v-alert>
  <template v-else-if="domain && loaded">
    <v-alert
      v-if="problem"
      type="error"
      variant="tonal"
      class="mt-3"
    >
      {{ t('certs.' + problem) }}
    </v-alert>
    <template v-if="!item?.Cert && !item?.Pending">
      <v-row class="mt-2">
        <v-col
          v-for="key in targets"
          :key="key"
          cols="12"
          md="4"
        >
          <v-text-field
            v-model.trim="prefix[key]"
            :label="t('setting.' + key) + ' — ' + t('nodeUI.prefix')"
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
    <v-row>
      <v-col
        cols="12"
        :md="item?.Cert ? 6 : 12"
      >
        <v-divider class="mb-3">
          {{ t('certs.certificate') }}
        </v-divider>
        <div class="d-flex flex-wrap align-center ga-2 mb-3">
          <span class="text-break">{{ domain }}, *.{{ domain }}</span>
          <v-chip
            size="small"
            :color="status.color"
            role="status"
          >
            {{ status.text }}
          </v-chip>
        </div>
        <v-alert
          v-if="item?.Failure"
          type="warning"
          variant="tonal"
          class="mb-3"
        >
          {{ t('certs.' + item.Failure) }}
        </v-alert>
        <template v-if="item?.Cert">
          <dl class="certificate-details text-body-2">
            <template v-if="item.Issuer">
              <dt>{{ t('certs.issuer') }}</dt><dd>{{ item.Issuer }}</dd>
            </template>
            <template v-if="item.Issued">
              <dt>{{ t('certs.issued') }}</dt><dd>{{ date(item.Issued) }}</dd>
            </template>
            <dt>{{ t('nodeUI.expires') }}</dt><dd>{{ date(item.Expires) }}</dd>
            <template v-if="item.Expires > now">
              <dt>{{ t('certs.remaining') }}</dt><dd>{{ remaining(item.Expires - now) }}</dd>
            </template>
          </dl>
          <v-switch
            :label="t('certs.auto')"
            :model-value="item.Auto"
            :disabled="busy || item.Pending"
            color="primary"
            hide-details
            @update:model-value="run($event ? 'enable' : 'disable')"
          />
          <p
            v-if="item.Auto && !item.Pending && item.Next"
            class="text-body-2"
          >
            {{ t('certs.next') }} {{ date(item.Next) }}
          </p>
        </template>
        <v-btn
          class="mt-3"
          color="primary"
          :loading="item?.Pending"
          :disabled="busy || item?.Pending || cooling || (!item?.Cert && needsIP && !ip)"
          @click="run(item?.Cert ? 'renew' : 'issue')"
        >
          {{ item?.Cert ? t('nodeUI.renew') : t('certs.issue') }}
        </v-btn>
        <p
          v-if="item?.Cert && cooling && !item.Pending"
          class="mt-2 text-body-2"
        >
          {{ t('certs.cooldown') }} {{ date(item.Attempt + 300) }}
        </p>
      </v-col>
      <v-col
        v-if="item?.Cert"
        cols="12"
        md="6"
      >
        <CertificateUsage
          :item="item"
          :settings="settings"
          :saved="saved"
          :disabled="busy || item.Pending || item.Expires <= now"
          @apply="emit('apply', $event)"
        />
      </v-col>
    </v-row>
  </template>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, reactive, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Http from '@/plugins/httputil'
import Nodes from '@/features/nodes/state/nodes'
import NodeDNSProfile from '@/features/nodes/dialogs/NodeDNSProfile.vue'
import CertificateUsage from './CertificateUsage.vue'
import type { Certificate, Target } from './paths'

defineProps<{ saved: Record<string, string>; settings: Record<string, string> }>()
const emit = defineEmits<{ apply: [Record<string, string>] }>()
const { t, locale } = useI18n()
const store = Nodes()
const profiles = computed(() => store.resources.dnsprofiles)
const profile = ref<number>()
const zones = computed(() => profiles.value.find((x) => x.id === profile.value)?.zones ?? [])
const zone = ref('')
const domain = computed(() => zones.value.find((x) => x.id === zone.value)?.name)
const rows = ref<Certificate[]>([])
const item = computed(() => rows.value.find((x) => x.Domain === domain.value))
const targets: Target[] = ['interface', 'sub']
const loaded = ref(false)
const prefix = reactive({ interface: '', sub: '' })
const ip = ref('')
const needsIP = computed(() => !!(prefix.interface || prefix.sub))
const adding = ref(false)
const failed = ref(false)
const problem = ref('')
const busy = ref(false)
const now = ref(Date.now() / 1000)
const cooling = computed(() => !!item.value && item.value.Attempt + 300 > now.value)
const language = computed(() => locale.value.replace(/^zh(Hans|Hant)$/, 'zh-$1'))
const date = (v: number) => new Date(v * 1000).toLocaleString(language.value, { dateStyle: 'medium', timeStyle: 'short' })
function remaining(seconds: number) {
  const days = seconds >= 86400
  return new Intl.NumberFormat(language.value, { style: 'unit', unit: days ? 'day' : 'hour', unitDisplay: 'long' })
    .format(days ? Math.floor(seconds / 86400) : Math.ceil(seconds / 3600))
}
const status = computed(() => {
  const c = item.value
  if (c?.Pending) return { color: 'info', text: t(c.Cert ? 'certs.renewing' : 'certs.issuing') }
  if (!c?.Cert) return { color: 'default', text: t('nodes.certificateStates.missing') }
  if (c.Expires <= now.value) return { color: 'error', text: t('date.expired') }
  return c.Expires - now.value < 604800
    ? { color: 'warning', text: t('certs.expiring') }
    : { color: 'success', text: t('certs.valid') }
})
watch(profile, () => {
  zone.value = zones.value[0]?.id ?? ''
})
watch(domain, () => {
  problem.value = ''
  prefix.interface = ''
  prefix.sub = ''
  ip.value = ''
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
  loaded.value = true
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
</script>

<style scoped>
.certificate-details {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 16px;
  overflow-wrap: anywhere;
}
</style>
