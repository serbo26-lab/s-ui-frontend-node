<template>
  <ConfigConflict
    v-if="stale"
    @reload="reload"
  />
  <DnsVue
    v-model="dnsModal.visible"
    :visible="dnsModal.visible"
    :saving="saving"
    :index="dnsModal.index"
    :data="dnsModal.data"
    :ts-tags="tsTags"
    :oc-tags="ocTags"
    :ovpn-tags="ovpnTags"
    :rslvd-tags="rslvdTags"
    @close="closeDnsModal"
    @save="saveDnsModal"
  />
  <DnsRuleVue
    v-model="dnsRuleModal.visible"
    :visible="dnsRuleModal.visible"
    :saving="saving"
    :index="dnsRuleModal.index"
    :data="dnsRuleModal.data"
    :name="dnsRuleModal.name"
    :clients="clients"
    :in-tags="inboundTags"
    :server-tags="dnsServerTags"
    :rule-sets="ruleSets"
    @close="closeDnsRuleModal"
    @save="saveDnsRuleModal"
  />
  <v-row
    class="nodes-page-toolbar"
    :inert="loading || saving"
  >
    <v-col
      class="nodes-toolbar-actions"
      cols="12"
      justify="center"
      align="center"
    >
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showDnsModal()"
      >
        {{ $t('dns.add') }}
      </v-btn>
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showDnsRuleModal()"
      >
        {{ $t('dns.rule.add') }}
      </v-btn>
    </v-col>
  </v-row>
  <PolicyWorkspace
    v-if="ready"
    :enabled="isNodes"
    class="nodes-policy-workspace"
  >
    <template #config>
      <v-row
        class="nodes-object-grid nodes-config"
        :inert="loading || saving"
      >
        <v-col
          class="v-card-subtitle nodes-section-heading"
          cols="12"
        >
          {{ $t('pages.basics') }}
        </v-col>
        <v-col cols="12">
          <v-row>
            <PresentationGroup
              :enabled="isNodes"
              class="nodes-policy-fields"
            >
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-select
                  v-model="finalDns"
                  hide-details
                  :label="$t('dns.final')"
                  :items="[ {title: $t('dns.firstServer'), value: ''}, ...dnsServerTags]"
                />
              </v-col>
              <v-col
                v-if="shown(dns, 'strategy')"
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-select
                  v-model="dns.strategy"
                  hide-details
                  :label="$t('dns.domainStrategy')"
                  clearable
                  :items="['prefer_ipv4','prefer_ipv6','ipv4_only','ipv6_only']"
                  @click:clear="dns.strategy = undefined"
                />
              </v-col>
              <v-col
                v-if="shown(dns, 'client_subnet')"
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-text-field
                  v-model="dns.client_subnet"
                  hide-details
                  clearable
                  :label="$t('dns.rule.action.clientSubnet')"
                  @click:clear="dns.client_subnet = undefined"
                />
              </v-col>
              <v-col
                v-if="shown(dns, 'cache_capacity')"
                cols="auto"
              >
                <v-text-field
                  v-model.number="dns.cache_capacity"
                  type="number"
                  min="1024"
                  hide-details
                  clearable
                  :label="$t('dns.cacheCapacity')"
                  @click:clear="dns.cache_capacity = undefined"
                />
              </v-col>
              <v-col
                v-if="optimistic"
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-text-field
                  v-model="optimisticTimeout"
                  hide-details
                  placeholder="3d"
                  persistent-placeholder
                  :label="$t('dns.optimisticTimeout')"
                />
              </v-col>
              <v-col
                v-if="dns.timeout != undefined"
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-text-field
                  v-model="dns.timeout"
                  hide-details
                  :label="$t('dns.queryTimeout')"
                />
              </v-col>
            </PresentationGroup>
            <PresentationGroup
              :enabled="isNodes"
              class="nodes-policy-options"
            >
              <v-col
                v-if="shown(dns, 'disable_cache')"
                cols="auto"
              >
                <v-checkbox
                  v-model="dns.disable_cache"
                  hide-details
                  :label="$t('dns.disableCache')"
                />
              </v-col>
              <v-col
                v-if="shown(dns, 'disable_expire')"
                cols="auto"
              >
                <v-checkbox
                  v-model="dns.disable_expire"
                  hide-details
                  :label="$t('dns.disableExpire')"
                />
              </v-col>
              <v-col
                v-if="shown(dns, 'reverse_mapping')"
                cols="auto"
              >
                <v-checkbox
                  v-model="dns.reverse_mapping"
                  hide-details
                  :label="$t('dns.reverseMapping')"
                />
              </v-col>
              <v-col
                v-if="dns.optimistic != undefined"
                cols="auto"
              >
                <v-checkbox
                  v-model="optimistic"
                  hide-details
                  :label="$t('dns.optimistic')"
                />
              </v-col>
              <v-col
                cols="auto"
                align-self="center"
              >
                <OptionsMenu
                  :label="$t('dns.options')"
                  :options="dnsOptions"
                />
              </v-col>
            </PresentationGroup>
          </v-row>
          <v-alert
            v-if="optimisticConflict"
            type="warning"
            variant="tonal"
            density="compact"
            class="my-2"
          >
            {{ $t('dns.optimisticConflict') }}
          </v-alert>
        </v-col>
        <v-col cols="12">
          <v-btn
            variant="outlined"
            color="warning"
            :loading="loading"
            :disabled="stateChange || saving || optimisticConflict"
            @click="saveConfig"
          >
            {{ $t('actions.save') }}
          </v-btn>
        </v-col>
      </v-row>
    </template>
    <template #library>
      <v-row
        class="nodes-objects nodes-resolver"
        :inert="loading || saving"
      >
        <v-col
          class="v-card-subtitle nodes-section-heading"
          cols="12"
        >
          {{ $t('dns.title') }}
        </v-col>
        <v-col
          v-for="item in dnsServers"
          :key="serverCards.key(item)"
          cols="12"
          sm="4"
          md="3"
          lg="2"
        >
          <v-card
            rounded="xl"
            elevation="5"
            min-width="200"
            :title="item.tag"
          >
            <v-card-subtitle style="margin-top: -15px;">
              <v-row>
                <v-col>{{ item.type }}</v-col>
              </v-row>
            </v-card-subtitle>
            <v-card-text>
              <v-row v-if="!isNodes || ['tcp', 'udp', 'tls', 'quic', 'https', 'h3'].includes(item.type)">
                <v-col>{{ $t('dns.server') }}</v-col>
                <v-col>
                  {{ item.server?? '-' }}
                </v-col>
              </v-row>
              <v-row v-if="!isNodes || ['tcp', 'udp', 'tls', 'quic', 'https', 'h3'].includes(item.type)">
                <v-col>{{ $t('in.port') }}</v-col>
                <v-col>
                  {{ item.server_port?? '-' }}
                </v-col>
              </v-row>
              <v-row v-if="!isNodes || ['tls', 'quic', 'https', 'h3'].includes(item.type)">
                <v-col>{{ $t('objects.tls') }}</v-col>
                <v-col>
                  {{ Object.hasOwn(item,'tls') ? $t(item.tls?.enabled ? 'enable' : 'disable') : '-' }}
                </v-col>
              </v-row>
            
              <v-row v-if="isNodes && item.type === 'local'">
                <v-col>{{ $t('dns.local.preferGo') }}</v-col><v-col>{{ $t(item.prefer_go ? 'yes' : 'no') }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'hosts'">
                <v-col>{{ $t('transport.path') }}</v-col><v-col>{{ item.path != null ? factValue(item.path) : '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'dhcp'">
                <v-col>{{ $t('types.tun.ifName') }}</v-col><v-col>{{ item.interface != null ? factValue(item.interface) : '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'fakeip'">
                <v-col>{{ $t('dns.rule.inet4Range') }}</v-col><v-col>{{ item.inet4_range != null ? factValue(item.inet4_range) : '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'fakeip'">
                <v-col>{{ $t('dns.rule.inet6Range') }}</v-col><v-col>{{ item.inet6_range != null ? factValue(item.inet6_range) : '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'tailscale'">
                <v-col>{{ $t('objects.endpoint') }}</v-col><v-col>{{ item.endpoint != null ? factValue(item.endpoint) : '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'resolved'">
                <v-col>{{ $t('objects.service') }}</v-col><v-col>{{ item.service != null ? factValue(item.service) : '-' }}</v-col>
              </v-row>
            </v-card-text>
            <v-divider />
            <v-card-actions style="padding: 0;">
              <v-btn
                :aria-label="$t('actions.edit')"
                icon="mdi-file-edit"
                @click="showDnsModal(item)"
              >
                <v-icon />
                <v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.edit')"
                />
              </v-btn>
              <v-btn
                :aria-label="$t('actions.del')"
                icon="mdi-file-remove"
                style="margin-inline-start:0;"
                color="warning"
                @click="serverCards.requestRemoval(item)"
              >
                <v-icon />
                <v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.del')"
                />
              </v-btn>
              <v-overlay
                :model-value="serverCards.confirming(item)"
                contained
                class="align-center justify-center"
                @update:model-value="!$event && serverCards.cancelRemoval(item)"
              >
                <ConfirmDelete
                  @confirm="serverCards.remove(item)"
                  @cancel="serverCards.cancelRemoval(item)"
                />
              </v-overlay>
            </v-card-actions>
          </v-card>
        </v-col>
      </v-row>
    </template>
    <template #sequence>
      <v-row
        class="nodes-object-grid nodes-objects nodes-sequence"
        :inert="loading || saving"
      >
        <v-col
          class="v-card-subtitle nodes-section-heading"
          cols="12"
        >
          {{ $t('dns.rule.title') }}
        </v-col>
        <v-col cols="12">
          <RuleTable
            object="dnsrules"
            :rows="dnsRules"
            :action-keys="actionDnsRuleKeys"
            :saving="saving"
            :once="once"
            @edit="editDnsRule"
          />
        </v-col>
      </v-row>
    </template>
  </PolicyWorkspace>
</template>

<script lang="ts" setup>
import OptionsMenu from '@/components/OptionsMenu.vue'
import { FormOption, fieldOption, shown } from '@/plugins/formOptions'
import { i18n } from '@/locales'
import ConfirmDelete from '@/components/ConfirmDelete.vue'
import RuleTable from '@/components/RuleTable.vue'
import { factValue } from '@/themes/nodes/ruleFacts'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import PresentationGroup from '@/themes/nodes/components/PresentationGroup'
import PolicyWorkspace from '@/themes/nodes/components/PolicyWorkspace'
import ConfigConflict from '@/components/ConfigConflict.vue'
import { useConfigDraft } from '@/composables/useConfigDraft'
import { useSaving } from '@/plugins/saving'
import { useRuleRows, rowIdentity } from '@/composables/useRuleRows'
import { usePolicyCards } from '@/composables/usePolicyCards'
import Data, { type DnsRuleRow, type DnsServerRow } from '@/store/modules/data'
import { computed, ref } from 'vue'
import DnsVue from '@/layouts/modals/Dns.vue'
import DnsRuleVue from '@/layouts/modals/DnsRule.vue'
import { actionDnsRuleKeys, Dns, DnsServer } from '@/types/dns'

const { isNodes } = useThemeSwitcher()
const { saving, once } = useSaving()

const { appConfig, stale, ready, reload, loading, stateChange, saveConfig: saveDraft } = useConfigDraft(config => {
  config.dns ??= {}
})

const tsTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "tailscale").map(e => e.tag)
})

const ocTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "openconnect").map(e => e.tag)
})

// Only a client is pushed DNS servers.
const ovpnTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "openvpn-client").map(e => e.tag)
})

const rslvdTags = computed((): string[] => {
  return Data().services?.filter(e => e.type == "resolved").map(e => e.tag)
})

const clients = computed((): string[] => {
  return Data().clients.map(c => c.name)
})

const inboundTags = computed((): string[] => {
  return [...(Data().inbounds?.map(o => o.tag) ?? []), ...(Data().endpoints?.filter(e => e.listen_port > 0).map(e => e.tag) ?? [])]
})

const dns = computed((): Dns => {
  return appConfig.value.dns ?? {}
})

const dnsServers = computed((): DnsServerRow[] => Data().dnsServers)

const dnsServerTags = computed((): string[] => {
  return dnsServers.value.filter(s => s.tag && s.tag != "").map(s => s.tag)
})

const finalDns = computed({
  get() { return dns.value?.final?? '' },
  set(v:string) { dns.value.final = v.length>0 ? v : undefined }
})

// sing-box takes a bare boolean, or an object when a timeout goes with it.
const optimistic = computed({
  get(): boolean {
    const v = dns.value.optimistic
    return typeof v == 'object' ? v?.enabled === true : v === true
  },
  set(v: boolean) { dns.value.optimistic = v }
})

const optimisticTimeout = computed({
  get(): string {
    const v = dns.value.optimistic
    return typeof v == 'object' ? v?.timeout ?? '' : ''
  },
  set(v: string) { dns.value.optimistic = v ? { enabled: true, timeout: v } : true }
})

// sing-box does not start with the two together.
const optimisticConflict = computed(() => optimistic.value && !!(dns.value.disable_cache || dns.value.disable_expire))

const dnsOptions = computed((): FormOption[] => [
  fieldOption(dns.value, i18n.global.t('dns.domainStrategy'), 'strategy'),
  fieldOption(dns.value, i18n.global.t('dns.rule.action.clientSubnet'), 'client_subnet'),
  fieldOption(dns.value, i18n.global.t('dns.cacheCapacity'), 'cache_capacity'),
  fieldOption(dns.value, i18n.global.t('dns.disableCache'), 'disable_cache', true),
  fieldOption(dns.value, i18n.global.t('dns.disableExpire'), 'disable_expire', true),
  fieldOption(dns.value, i18n.global.t('dns.reverseMapping'), 'reverse_mapping', true),
  fieldOption(dns.value, i18n.global.t('dns.optimistic'), 'optimistic', true),
  fieldOption(dns.value, i18n.global.t('dns.queryTimeout'), 'timeout', '10s'),
])

function saveConfig() {
  if (optimisticConflict.value) return
  if (!dns.value.timeout) delete dns.value.timeout
  if (!dns.value.client_subnet) delete dns.value.client_subnet
  if (!dns.value.cache_capacity) delete dns.value.cache_capacity
  return saveDraft()
}

const dnsRules = computed((): DnsRuleRow[] => Data().dnsRules)

const ruleSets = computed((): string[] => {
  return appConfig.value?.route?.rule_set?.map(r => r.tag) ?? []
})

const {
  modal: dnsRuleModal, show: showDnsRuleModal, close: closeDnsRuleModal,
  save: saveDnsRuleModal, edit: editDnsRule,
} = useRuleRows('dnsrules', dnsRules, once)

const serverCards = usePolicyCards<DnsServerRow>(dnsServers, {
  identity: rowIdentity,
  remove: ({ id, tag, stamp }) => once(() => Data().save('dnsservers', 'del', { id, tag, stamp })),
})

const dnsModal = ref({
  visible: false,
  index: -1,
  id: 0,
  stamp: "",
  data: "",
})

const showDnsModal = (server?: DnsServerRow) => {
  const index = server ? dnsServers.value.indexOf(server) : -1
  if (server && index < 0) return
  dnsModal.value = {
    visible: true, index, id: server?.id ?? 0, stamp: server?.stamp ?? '',
    data: server ? JSON.stringify(server) : '',
  }
}

const closeDnsModal = () => {
  dnsModal.value.visible = false
}

const saveDnsModal = async (data: DnsServer) => {
  const current = dnsModal.value
  const { id, stamp } = current
  if (!current.visible || Data().checkTag('dnsserver', id, data.tag)) return
  const success = await once(() => Data().save('dnsservers', id === 0 ? 'new' : 'edit', { ...data, id, stamp }))
  if (success) current.visible = false
}

</script>
