<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="800"
  >
    <v-card
      class="rounded-lg"
      :loading="loadingRecord || saving"
    >
      <v-card-title>
        {{ $t(id ? 'actions.edit' : 'actions.add') + " " + $t('objects.client') }}
      </v-card-title>
      <v-divider />
      <v-skeleton-loader
        v-if="loadingRecord"
        class="mx-auto border"
        width="95%"
        type="card, text, divider, list-item-two-line"
      />
      <v-card-text v-else-if="loadFailed">
        <v-alert
          type="error"
          variant="tonal"
        >
          {{ $t('client.loadFailed') }}
          <v-btn
            variant="text"
            @click="reload"
          >
            {{ $t('nodes.retry') }}
          </v-btn>
        </v-alert>
      </v-card-text>
      <v-card-text
        v-else-if="record"
        style="padding: 0 16px; overflow-y: scroll;"
      >
        <v-container
          style="padding: 0;"
          :hidden="saving"
        >
          <v-tabs
            v-model="tab"
            show-arrows
            align-tabs="center"
          >
            <v-tab value="t1">
              {{ $t('client.basics') }}
            </v-tab>
            <v-tab value="t2">
              {{ $t('client.config') }}
            </v-tab>
            <v-tab value="warp">
              Warp
            </v-tab>
            <v-tab value="t3">
              {{ $t('client.links') }}
            </v-tab>
            <v-tab
              v-if="id > 0"
              value="shadowrocket"
              data-testid="sr-client-tab"
            >
              Shadowrocket
            </v-tab>
          </v-tabs>
          <v-window v-model="tab">
            <v-window-item value="t1">
              <v-row>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-switch
                    v-model="client.enable"
                    color="primary"
                    :label="$t('enable')"
                    hide-details
                    @update:model-value="enableExplicit = true"
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-combobox
                    v-model="client.group"
                    :items="groups"
                    :list-props="{ class: 'client-name-list' }"
                    :label="$t('client.group')"
                    hide-details
                  >
                    <template #item="{ props: option, item }">
                      <v-list-item
                        v-bind="option"
                        role="option"
                        :aria-selected="item === client.group"
                        :title="groupLabel(item)"
                      />
                    </template>
                  </v-combobox>
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <ClientIPLimit
                    v-model="client.ip_control"
                    :group="client.group"
                    :visible="visible"
                    @update:valid="ipLimitValid = $event"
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
                    v-model="client.name"
                    :label="$t('client.name')"
                    hide-details
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-text-field
                    v-model="client.desc"
                    :label="$t('client.desc')"
                    hide-details
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-text-field
                    v-model="client.remark"
                    :label="$t('client.remark')"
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
                    v-model.number="Volume"
                    type="number"
                    min="0"
                    :label="$t('stats.volume')"
                    suffix="GiB"
                    hide-details
                  />
                </v-col>
                <v-col
                  v-if="!(client.delayStart && !client.autoReset)"
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <DatePick
                    :expiry="expDate"
                    @submit="setDate"
                  />
                </v-col>
                <v-col
                  v-if="client.autoReset || client.delayStart"
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-text-field
                    v-model.number="client.resetDays"
                    type="number"
                    min="1"
                    :label="$t('client.resetDays')"
                    :error-messages="schedule ? [] : [$t('error.invalidData')]"
                    hide-details="auto"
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
                    v-model="client.delayStart"
                    color="primary"
                    :disabled="client.up+client.down>0"
                    :label="$t('client.delayStart')"
                    hide-details
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-switch
                    v-model="client.autoReset"
                    color="primary"
                    :label="$t('client.autoReset')"
                    hide-details
                  />
                </v-col>
              </v-row>
              <v-row v-if="id > 0">
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                  class="d-flex flex-column"
                >
                  <div class="d-flex justify-space-between align-center">
                    <div>
                      {{ $t('stats.usage') }}: {{ total }}<sup
                        v-if="percent>0"
                        dir="ltr"
                      >({{ percent }}%)</sup>
                    </div>
                    <v-btn
                      :aria-label="$t('reset')"
                      density="compact"
                      variant="text"
                      icon="mdi-restore"
                      @click="resetUsage"
                    >
                      <v-tooltip
                        activator="parent"
                        location="top"
                      >
                        {{ $t('reset') }}
                      </v-tooltip>
                      <v-icon />
                    </v-btn>
                  </div>
                  <v-progress-linear
                    v-if="client.volume>0"
                    :model-value="percent"
                    :color="percentColor"
                    bottom
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-icon
                    icon="mdi-upload"
                    color="warning"
                  /><span class="text-warning">{{ up }}</span>
                  / 
                  <v-icon
                    icon="mdi-download"
                    color="success"
                  /><span class="text-success">{{ down }}</span>
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                  class="d-flex align-center"
                >
                  <ClientIPCount
                    :client-id="id"
                    :visible="visible"
                  />
                </v-col>
              </v-row>
              <v-row v-if="id >0 && client.autoReset">
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <div class="text-medium-emphasis">
                    {{ $t('client.nextReset') }}
                  </div>
                  <div dir="ltr">
                    {{ nextResetFormatted }}
                  </div>
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <div class="text-medium-emphasis">
                    {{ $t('main.stats.totalUsage') }}
                  </div>
                  <div>
                    <v-icon
                      icon="mdi-upload"
                      color="warning"
                    /><span class="text-warning">{{ totalUp }}</span>
                    /
                    <v-icon
                      icon="mdi-download"
                      color="success"
                    /><span class="text-success">{{ totalDown }}</span>
                  </div>
                </v-col>
              </v-row>
              <v-row>
                <v-col>
                  <AssignmentSelect
                    v-model="clientInbounds"
                    :items="inboundTags"
                    :label="$t('client.inboundTags')"
                  />
                </v-col>
              </v-row>
              <v-row>
                <v-col>
                  <NodeSelect
                    v-model="clientNodes"
                    :group="client.group"
                    @update:effective="client.nodes = $event"
                  />
                </v-col>
              </v-row>
              <v-row>
                <v-col>
                  <WarpSelect
                    v-if="visible"
                    v-model="client.warp_profiles"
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
                  <v-btn
                    variant="tonal"
                    @click="shuffle()"
                  >
                    {{ $t('reset') + ' - ' + $t('all') }}<v-icon icon="mdi-refresh" />
                  </v-btn>
                </v-col>
              </v-row>
              <v-row
                v-for="key in Object.keys(clientConfig)"
                :key="key"
              >
                <v-col
                  cols="12"
                  md="3"
                  align="end"
                  align-self="center"
                >
                  {{ key }}
                  <v-icon
                    v-tooltip:top="$t('reset')"
                    :aria-label="$t('reset')"
                    icon="mdi-refresh"
                    @click="shuffle(key)"
                  />
                </v-col>
                <v-col>
                  <v-text-field
                    v-if="clientConfig[key].password != undefined"
                    v-model="clientConfig[key].password"
                    label="Password"
                    hide-details
                  />
                  <v-text-field
                    v-if="clientConfig[key].uuid != undefined"
                    v-model="clientConfig[key].uuid"
                    label="UUID"
                    hide-details
                  />
                  <v-text-field
                    v-if="key == 'vless'"
                    v-model="clientConfig[key].flow"
                    label="Flow"
                    hide-details
                  />
                  <v-text-field
                    v-if="key == 'hysteria'"
                    v-model="clientConfig[key].auth_str"
                    label="Auth"
                    hide-details
                  />
                  <v-text-field
                    v-if="key == 'snell'"
                    v-model="clientConfig[key].userkey"
                    label="User Key"
                    hide-details
                  />
                </v-col>
              </v-row>
            </v-window-item>
            <v-window-item value="warp">
              <WarpRegistrations
                v-if="visible && !saving && tab === 'warp'"
                :client="client"
              />
            </v-window-item>
            <v-window-item value="t3">
              <NodeClientLinks
                v-slot="{ links: displayedLinks }"
                :client-id="id"
                :active="visible && tab === 't3' && !!client.nodes?.length"
                :local-links="links"
              >
                <v-row
                  v-for="(lnk, index) in displayedLinks"
                  :key="index"
                >
                  <v-col cols="auto">
                    {{ index + 1 }}
                  </v-col>
                  <v-col
                    dir="ltr"
                    style="overflow-wrap: anywhere;"
                  >
                    <div dir="auto">
                      {{ lnk.remark || $t('client.local') }}
                    </div>
                    {{ lnk.uri }}
                  </v-col>
                </v-row>
              </NodeClientLinks>
              <v-row>
                <v-col>
                  <v-btn
                    color="primary"
                    @click="extLinks.push({ type: 'external', uri: ''})"
                  >
                    {{ $t('actions.add') }} {{ $t('client.external') }}
                  </v-btn>
                </v-col>
              </v-row>
              <v-row
                v-for="(lnk, index) in extLinks"
                :key="index"
              >
                <v-col>
                  <v-text-field
                    v-model="lnk.uri"
                    dir="ltr"
                    :label="$t('client.external') + ' ' + (index+1)"
                    append-icon="mdi-delete"
                    placeholder="<protocol>://<data>"
                    @click:append="extLinks.splice(index,1)"
                  />
                </v-col>
              </v-row>
              <v-row>
                <v-col>
                  <v-btn
                    color="primary"
                    @click="subLinks.push({ type: 'sub', uri: ''})"
                  >
                    {{ $t('actions.add') }} {{ $t('client.sub') }}
                  </v-btn>
                </v-col>
              </v-row>
              <v-row
                v-for="(lnk, index) in subLinks"
                :key="index"
              >
                <v-col>
                  <v-text-field
                    v-model="lnk.uri"
                    dir="ltr"
                    :label="$t('client.sub') + ' ' + (index+1)"
                    append-icon="mdi-delete"
                    placeholder="http[s]://<domain>[:]<port>/<path>"
                    @click:append="subLinks.splice(index,1)"
                  />
                </v-col>
              </v-row>
            </v-window-item>
            <v-window-item value="shadowrocket">
              <ShadowrocketLinks
                v-if="id > 0 && visible && tab === 'shadowrocket'"
                :key="srRevision"
                :client-id="id"
                mode="links"
              />
              <PersonalWireGuard
                v-if="id > 0 && visible && tab === 'shadowrocket'"
                :client-id="id"
                :created-at="record.createdAt"
                @changed="srRevision++"
              />
            </v-window-item>
          </v-window>
        </v-container>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          @click="closeModal"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :loading="loadingRecord || saving"
          :disabled="!record || !ipLimitValid || !schedule"
          @click="saveChanges"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import PersonalWireGuard from '@/features/personalWireGuard/PersonalWireGuard.vue'
import ShadowrocketLinks from '@/features/shadowrocketLinks/ShadowrocketLinks.vue'
import { groupLabel } from '@/composables/clientGroups'
import { usageColor, usagePercent } from '@/types/clientUsage'
import { clientPayload, clientSchedule, createClient, randomConfigs, updateConfigs, Link, shuffleConfigs } from '@/types/clients'
import DatePick from '@/components/DateTime.vue'
import { HumanReadable } from '@/plugins/utils'
import { useClientRecord } from '@/composables/useClientRecord'
import Data from '@/store/modules/data'
import { locale } from '@/locales'
import type { PropType } from 'vue'
import ClientIPLimit from '@/features/antiabuse/components/ClientIPLimit.vue'
import ClientIPCount from '@/features/antiabuse/components/ClientIPCount.vue'
import WarpSelect from '@/features/warp/WarpSelect.vue'
import WarpRegistrations from '@/features/warp/WarpRegistrations.vue'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import NodeSelect from '@/features/nodes/components/NodeSelect.vue'
import NodeClientLinks from '@/features/nodes/components/NodeClientLinks.vue'

// The per-protocol credentials of a client. The type is internal to
// @/types/clients, so it is taken from what builds one.
type ClientConfig = ReturnType<typeof randomConfigs>

// An inbound the client can be attached to, as the parent lists them.
interface InboundTag {
  title: string
  value: number
}

export default {
  components: { PersonalWireGuard, ShadowrocketLinks, AssignmentSelect, WarpSelect, WarpRegistrations, DatePick, NodeSelect, NodeClientLinks, ClientIPLimit, ClientIPCount },
  props: {
    visible: { type: Boolean, required: true },
    id: { type: Number, required: true },
    inboundTags: { type: Array as PropType<InboundTag[]>, required: true },
    groups: { type: Array as PropType<string[]>, required: true },
  },
  emits: ['close'],
  setup(props) { return useClientRecord(props) },
  data() {
    return {
      client: createClient(),
      ipLimitValid: true,
      saving: false,
      resetTraffic: false,
      enableExplicit: false,
      srRevision: 0,
      tab: "t1",
      clientConfig: <ClientConfig>{},
      extLinks: <Link[]>[],
      subLinks: <Link[]>[],
    }
  },
  computed: {
    links(): Link[] { return this.clientLinks.filter(link => link.type === 'local') },
    clientNodes: {
      get(): number[] { return this.client.direct_nodes ?? this.client.nodes ?? [] },
      set(value: number[]) { this.client.direct_nodes = [...value].sort((a, b) => a - b) },
    },
    clientInbounds: {
      get() { return this.client.inbounds.length>0 ? [...this.client.inbounds].sort() : [] },
      set(v:number[]) { this.client.inbounds = v.length == 0 ?  [] : v.sort() }
    },
    expDate: {
      get() { return this.client.expiry},
      set(v:number) { this.client.expiry = v }
    },
    Volume: {
      get() { return this.client.volume == 0 ? 0 : (this.client.volume / (1024 ** 3)) },
      set(v:number) { this.client.volume = v > 0 ? v*(1024 ** 3) : 0 }
    },
    schedule() { return clientSchedule(this.client) },
    nextReset(): number {
      const anchor = this.record?.nextReset
      if (!this.client.autoReset || !anchor || !this.schedule) return 0
      return anchor + (this.schedule.resetDays - (this.record?.resetDays ?? 0)) * 86400
    },
    up() :string { return HumanReadable.sizeFormat(this.client.up) },
    down() :string { return HumanReadable.sizeFormat(this.client.down) },
    total() :string { return HumanReadable.sizeFormat(this.client.down + this.client.up) },
    totalUp() :string { return HumanReadable.sizeFormat((this.client.totalUp ?? 0) + this.client.up) },
    totalDown() :string { return HumanReadable.sizeFormat((this.client.totalDown ?? 0) + this.client.down) },
    nextResetFormatted() :string {
      const ts = this.nextReset
      if (ts == 0) return '-'
      const date = new Date(ts*1000)
      return date.toLocaleString(locale)
    },
    percent(): number { return usagePercent(this.client) },
    percentColor(): string { return usageColor(this.percent) },
  },
  watch: {
    record: {
      immediate: true,
      handler(value: ReturnType<typeof createClient> | undefined) {
        this.saving = false
        this.resetTraffic = false
        this.enableExplicit = false
        this.ipLimitValid = true
        this.tab = "t1"
        this.client = createClient(value)
        if (!this.client.delayStart && !this.client.autoReset) this.client.resetDays = 1
        this.clientConfig = this.client.config!
        this.extLinks = this.client.links?.filter(l => l.type === 'external') ?? []
        this.subLinks = this.client.links?.filter(l => l.type === 'sub') ?? []
      },
    },
  },
  methods: {
    groupLabel,
    closeModal() {
      this.$emit('close')
    },
    async saveChanges() {
      const record = this.record
      const schedule = this.schedule
      if (!this.visible || !record || this.saving || !this.ipLimitValid || !schedule) return
      if ((this.client.id ?? 0) !== this.id) return
      // check duplicate name
      const isDuplicateName = Data().checkClientName(this.$props.id, this.client.name)
      if (isDuplicateName) return

      // save data
      this.client.config = updateConfigs(this.clientConfig, this.client.name)
      this.client.links = [
                        ...this.extLinks.filter(l => l.uri != ''),
                        ...this.subLinks.filter(l => l.uri != '')]
      // Switching back to off is an explicit disable, even on a paused card.
      const payload = clientPayload({ ...this.client, ...schedule, nextReset: this.nextReset }, {
        resetTraffic: this.resetTraffic,
        enableExplicit: this.enableExplicit,
      })
      this.saving = true
      try {
        const success = await Data().save("clients", this.id === 0 ? "new" : "edit", payload)
        if (success && this.record === record) this.closeModal()
      } finally {
        if (this.record === record) this.saving = false
      }
    },
    setDate(newDate:number){
      this.client.expiry = newDate
    },
    shuffle(k?:string) {
      shuffleConfigs(this.clientConfig, k)
    },
    resetUsage(){
      this.resetTraffic = true
      this.client.totalUp = (this.client.totalUp ?? 0) + this.client.up
      this.client.totalDown = (this.client.totalDown ?? 0) + this.client.down
      this.client.up = 0
      this.client.down = 0
    }
  },
}

</script>
