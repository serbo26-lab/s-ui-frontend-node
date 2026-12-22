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
      <v-btn
        variant="outlined"
        color="warning"
        :loading="loading"
        :disabled="stateChange || saving"
        @click="saveConfig"
      >
        {{ $t('actions.save') }}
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
                  @click:clear="delete dns.strategy"
                />
              </v-col>
              <v-col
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
                  @click:clear="delete dns.client_subnet"
                />
              </v-col>
              <v-col cols="auto">
                <v-text-field
                  v-model.number="dns.cache_capacity"
                  type="number"
                  min="1024"
                  hide-details
                  clearable
                  :label="$t('dns.cacheCapacity')"
                  @click:clear="delete dns.cache_capacity"
                />
              </v-col>
            </PresentationGroup>
            <PresentationGroup
              :enabled="isNodes"
              class="nodes-policy-options"
            >
              <v-col cols="auto">
                <v-checkbox
                  v-model="dns.disable_cache"
                  hide-details
                  :label="$t('dns.disableCache')"
                />
              </v-col>
              <v-col cols="auto">
                <v-checkbox
                  v-model="dns.disable_expire"
                  hide-details
                  :label="$t('dns.disableExpire')"
                />
              </v-col>
              <v-col cols="auto">
                <v-checkbox
                  v-model="dns.reverse_mapping"
                  hide-details
                  :label="$t('dns.reverseMapping')"
                />
              </v-col>
            </PresentationGroup>
          </v-row>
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
                <v-card
                  :title="$t('actions.del')"
                  rounded="lg"
                >
                  <v-divider />
                  <v-card-text>{{ $t('confirm') }}</v-card-text>
                  <v-card-actions>
                    <v-btn
                      color="error"
                      variant="outlined"
                      @click="serverCards.remove(item)"
                    >
                      {{ $t('yes') }}
                    </v-btn>
                    <v-btn
                      color="success"
                      variant="outlined"
                      @click="serverCards.cancelRemoval(item)"
                    >
                      {{ $t('no') }}
                    </v-btn>
                  </v-card-actions>
                </v-card>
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
        <v-col
          v-for="(item, index) in dnsRules"
          :key="ruleCards.key(item)"
          cols="12"
          sm="4"
          md="3"
          lg="2"
          :draggable="true"
          @dragstart="ruleCards.startDrag(item)"
          @dragend="ruleCards.endDrag"
          @dragover.prevent
          @drop.prevent="ruleCards.drop(item)"
        >
          <v-card
            rounded="xl"
            elevation="5"
            min-width="200"
            :title="item.name ? `${index + 1}. ${item.name}` : `${index + 1}`"
          >
            <v-card-subtitle style="margin-top: -15px;">
              <v-row>
                <v-col>{{ item.rule.type === 'logical' ? $t('rule.logical') + ' (' + item.rule.mode + ')' : $t('rule.simple') }}</v-col>
              </v-row>
            </v-card-subtitle>
            <v-card-text>
              <v-row class="nodes-rule-action">
                <v-col>{{ $t('admin.action') }}</v-col>
                <v-col>
                  {{ isNodes ? (item.rule.action || 'route') : item.rule.action }}
                </v-col>
              </v-row>
              <RuleFacts
                v-if="isNodes"
                :rule="item.rule"
                kind="dns"
              />
              <v-row
                v-else
                class="nodes-rule-target"
              >
                <v-col>{{ $t('dns.server') }}</v-col>
                <v-col>
                  {{ item.rule.server?? '-' }}
                </v-col>
              </v-row>
              <v-row class="nodes-rule-condition">
                <v-col>{{ $t('pages.rules') }}</v-col>
                <v-col>
                  {{ isNodes ? ruleConditionCount(item.rule, 'dns') : (item.rule.rules ? item.rule.rules.length : Object.keys(item.rule).filter(r => r !== 'type' && !actionDnsRuleKeys.includes(r)).length) }}
                  <RuleConditions
                    v-if="isNodes"
                    :rule="item.rule"
                    kind="dns"
                  />
                </v-col>
              </v-row>
              <v-row class="nodes-rule-invert">
                <v-col>{{ $t('rule.invert') }}</v-col>
                <v-col>
                  {{ $t( (item.rule.invert?? false)? 'yes' : 'no') }}
                </v-col>
              </v-row>
            </v-card-text>
            <v-divider />
            <v-card-actions style="padding: 0;">
              <v-btn
                :aria-label="$t('actions.edit')"
                icon="mdi-file-edit"
                @click="showDnsRuleModal(item)"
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
                @click="ruleCards.requestRemoval(item)"
              >
                <v-icon />
                <v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.del')"
                />
              </v-btn>
              <v-spacer />
              <v-btn
                :aria-label="$t('actions.moveUp')"
                icon="mdi-arrow-up"
                :disabled="index == 0"
                @click="ruleCards.move(item, -1)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.moveUp')"
                />
              </v-btn>
              <v-btn
                :aria-label="$t('actions.moveDown')"
                icon="mdi-arrow-down"
                style="margin-inline-start:0;"
                :disabled="index == dnsRules.length - 1"
                @click="ruleCards.move(item, 1)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.moveDown')"
                />
              </v-btn>
              <v-overlay
                :model-value="ruleCards.confirming(item)"
                contained
                class="align-center justify-center"
                @update:model-value="!$event && ruleCards.cancelRemoval(item)"
              >
                <v-card
                  :title="$t('actions.del')"
                  rounded="lg"
                >
                  <v-divider />
                  <v-card-text>{{ $t('confirm') }}</v-card-text>
                  <v-card-actions>
                    <v-btn
                      color="error"
                      variant="outlined"
                      @click="ruleCards.remove(item)"
                    >
                      {{ $t('yes') }}
                    </v-btn>
                    <v-btn
                      color="success"
                      variant="outlined"
                      @click="ruleCards.cancelRemoval(item)"
                    >
                      {{ $t('no') }}
                    </v-btn>
                  </v-card-actions>
                </v-card>
              </v-overlay>
            </v-card-actions>
          </v-card>
        </v-col>
      </v-row>
    </template>
  </PolicyWorkspace>
</template>

<script lang="ts" setup>
import RuleFacts from '@/themes/nodes/components/RuleFacts.vue'
import { factValue, ruleConditionCount } from '@/themes/nodes/ruleFacts'
import RuleConditions from '@/themes/nodes/components/RuleConditions.vue'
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

const { appConfig, stale, ready, reload, loading, stateChange, saveConfig } = useConfigDraft(config => {
  config.dns ??= {}
})

const tsTags = computed((): string[] => {
  return Data().endpoints?.filter(e => e.type == "tailscale").map(e => e.tag)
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

const dnsRules = computed((): DnsRuleRow[] => Data().dnsRules)

const ruleSets = computed((): string[] => {
  return appConfig.value?.route?.rule_set?.map(r => r.tag) ?? []
})

const {
  modal: dnsRuleModal, show: showDnsRuleModal, close: closeDnsRuleModal,
  save: saveDnsRuleModal, cards: ruleCards,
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
