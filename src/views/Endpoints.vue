<template>
  <EndpointVue 
    :id="modal.id"
    v-model="modal.visible"
    :visible="modal.visible"
    :data="modal.data"
    :tags="endpointTags"
    @close="closeModal"
  />
  <Stats
    v-model="stats.visible"
    :visible="stats.visible"
    :resource="stats.resource"
    :tag="stats.tag"
    @close="closeStats"
  />
  <Sessions
    v-model="sessions.visible"
    :visible="sessions.visible"
    resource="endpoint"
    :tag="sessions.tag"
    @close="closeSessions"
  />
  <QrCode
    v-model="qrcode.visible"
    :visible="qrcode.visible"
    :data="qrcode.data"
    @close="closeQrCode"
  />
  <EndpointImport
    v-model="importModal"
    :visible="importModal"
    @close="importModal = false"
  />
  <OvpnQrCode
    v-model="ovpnQrcode.visible"
    :visible="ovpnQrcode.visible"
    :data="ovpnQrcode.data"
    @close="ovpnQrcode.visible = false"
  />
  <v-row
    class="nodes-page-toolbar"
    justify="center"
    align="center"
  >
    <v-col cols="auto">
      <v-btn
        color="primary"
        @click="showModal(0)"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </v-col>
    <v-col cols="auto">
      <v-btn
        color="primary"
        @click="warpProfiles?.open()"
      >
        {{ $t('actions.add') }} AWG
      </v-btn>
    </v-col>
    <v-col cols="auto">
      <v-btn
        color="primary"
        variant="tonal"
        append-icon="mdi-import"
        @click="importModal = true"
      >
        {{ $t('endpoint.import.button') }}
      </v-btn>
    </v-col>
    <v-col cols="auto">
      <v-btn
        color="secondary"
        variant="outlined"
        :loading="testingAll"
        append-icon="mdi-speedometer"
        :disabled="testingAll || (!endpoints.some(testable) && !warpProfiles?.count)"
        @click="checkAllEndpoints"
      >
        {{ $t('actions.testAll') || 'Test all' }}
      </v-btn>
    </v-col>
    <UrlTestTarget />
  </v-row>
  <v-row class="nodes-object-grid nodes-objects nodes-endpoint">
    <v-col
      v-for="item in <any[]>endpoints"
      :key="item.tag"
      cols="12"
      sm="4"
      md="3"
      lg="2"
    >
      <v-card
        rounded="xl"
        elevation="5"
        min-width="0"
        :title="item.tag"
      >
        <v-card-subtitle style="margin-top: -15px;">
          <v-row>
            <v-col>{{ item.type }}</v-col>
          </v-row>
        </v-card-subtitle>
        <v-card-text>
          <v-row>
            <v-col>{{ $t('in.addr') }}</v-col>
            <v-col>
              {{ item.address?.length>0 ? item.address[0] : '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('in.port') }}</v-col>
            <v-col>
              {{ item.listen_port>0 ? item.listen_port : '-' }}
            </v-col>
          </v-row>
          <v-row v-if="item.type == 'openvpn-server'">
            <v-col>{{ $t('types.openvpn.users') }}</v-col>
            <v-col>
              {{ item.users?.length?? '-' }}
            </v-col>
          </v-row>
          <v-row v-else>
            <v-col>{{ $t('types.wg.peers') }}</v-col>
            <v-col>
              {{ item.peers?.length?? '-' }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('online') }}</v-col>
            <v-col>
              <template v-if="onlines.includes(item.tag)">
                <v-chip
                  density="comfortable"
                  size="small"
                  color="success"
                  variant="flat"
                  link
                  @click="showSessions(item.tag)"
                >
                  {{ $t('online') }}
                  <v-tooltip
                    activator="parent"
                    location="top"
                    :text="$t('sessions.title')"
                  />
                </v-chip>
              </template>
              <template v-else>
                -
              </template>
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('out.delay') }}</v-col>
            <v-col v-if="!testable(item)">
              -
            </v-col>
            <v-col v-else>
              <EndpointDelay
                :result="checkResults[item.tag]"
                @check="checkEndpoint(item.tag)"
              />
            </v-col>
          </v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            @click="showModal(item.id)"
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
            @click="pendingDelete = item"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.del')"
            />
          </v-btn>
          <v-overlay
            :model-value="pendingDelete === item"
            contained
            class="align-center justify-center"
            @update:model-value="pendingDelete = $event ? item : undefined"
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
                  @click="confirmDelete(item)"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="pendingDelete = undefined"
                >
                  {{ $t('no') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-overlay>
          <v-icon
            v-if="item.type == 'wireguard' && item.peers?.length>0"
            :aria-label="$t('a11y.qrCode')"
            class="me-2"
            @click="showQrCode(item.id)"
          >
            mdi-qrcode
          </v-icon>
          <v-icon
            v-if="item.type == 'openvpn-server' && item.mode != 'static_key' && item.users?.length>0"
            :aria-label="$t('a11y.qrCode')"
            class="me-2"
            @click="showOvpnQrCode(item.id)"
          >
            mdi-qrcode
          </v-icon>
          <v-btn
            v-if="Data().enableTraffic"
            :aria-label="$t('stats.graphTitle')"
            icon="mdi-chart-line"
            @click="showStats(item.tag)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('stats.graphTitle')"
            />
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-col>
    <WarpProfiles ref="warpProfiles" />
  </v-row>
</template>

<script lang="ts" setup>
import EndpointDelay, { type CheckResult, type CheckReply } from '@/components/EndpointDelay.vue'
import WarpProfiles from '@/features/warp/WarpProfiles.vue'
import Data from '@/store/modules/data'
import { openResourceEditor, useResourceDelete, resourceUnavailable } from './resourceEditor'
import HttpUtils from '@/plugins/httputil'
import EndpointVue from '@/layouts/modals/Endpoint.vue'
import Stats from '@/layouts/modals/Stats.vue'
import Sessions from '@/layouts/modals/Sessions.vue'
import QrCode from '@/layouts/modals/WgQrCode.vue'
import OvpnQrCode from '@/layouts/modals/OvpnQrCode.vue'
import EndpointImport from '@/layouts/modals/EndpointImport.vue'
import { Endpoint } from '@/types/endpoints'
import { computed, ref } from 'vue'
import UrlTestTarget from '@/components/UrlTestTarget.vue'
import { useUrlTestTarget } from '@/composables/useUrlTestTarget'

const warpProfiles = ref<InstanceType<typeof WarpProfiles>>()
const checkResults = ref<Record<string, CheckResult>>({})
const { link: testLink } = useUrlTestTarget()

// Endpoints (e.g. generated WARP nodes) register as outbounds in the core, so
// the same api/checkOutbound latency test used on the Outbounds page works here.
const checkEndpoint = async (tag: string) => {
  checkResults.value = { ...checkResults.value, [tag]: { loading: true, success: false } }
  const msg = await HttpUtils.get<CheckReply>('api/checkOutbound', { tag, link: testLink.value })
  const success = msg.success && msg.obj?.OK
  const errorMessage = success ? undefined : (msg.obj?.Error ?? msg.msg ?? '')
  checkResults.value = {
    ...checkResults.value,
    [tag]: { loading: false, success, data: msg.obj ?? null, errorMessage }
  }
}

const testingAll = ref(false)

// An openvpn-server only accepts clients and dials nothing, so a latency test
// through it has nowhere to go.
const testable = (e: Endpoint): boolean => e.type != 'openvpn-server'

const checkAllEndpoints = async () => {
  if (testingAll.value) return
  const list = endpoints.value.filter(testable)
  testingAll.value = true
  try {
    await Promise.all([...list.map(e => checkEndpoint(e.tag)), warpProfiles.value?.checkAll()])
  } finally {
    testingAll.value = false
  }
}

const endpoints = computed((): Endpoint[] => {
  return <Endpoint[]> Data().endpoints
})

const endpointTags = computed((): string[] => {
  return endpoints.value?.map((o:Endpoint) => o.tag)
})


const onlines = computed(() => {
  return [...Data().onlines.inbound?? [], ...Data().onlines.outbound??[] ]
})

const modal = ref({
  visible: false,
  id: 0,
  data: "",
})

const { pendingDelete, confirmDelete } = useResourceDelete(endpoints, 'endpoints')

const showModal = (id: number) => {
  openResourceEditor(modal.value, endpoints.value, id)
}

const closeModal = () => {
  modal.value.visible = false
}

const stats = ref({
  visible: false,
  resource: "endpoint",
  tag: "",
})

const showStats = (tag: string) => {
  stats.value.tag = tag
  stats.value.visible = true
}
const closeStats = () => {
  stats.value.visible = false
}

const sessions = ref({
  visible: false,
  tag: "",
})

const showSessions = (tag: string) => {
  sessions.value.tag = tag
  sessions.value.visible = true
}
const closeSessions = () => {
  sessions.value.visible = false
}

const qrcode = ref({
  visible: false,
  data: <Endpoint>{},
})

const showQrCode = (id: number) => {
  const endpoint = endpoints.value.findLast(o => o.id === id)
  if (!endpoint) return resourceUnavailable()
  qrcode.value.data = endpoint
  qrcode.value.visible = true
}
const closeQrCode = () => {
  qrcode.value.visible = false
}

const importModal = ref(false)

const ovpnQrcode = ref({
  visible: false,
  data: <Endpoint>{},
})

const showOvpnQrCode = (id: number) => {
  const endpoint = endpoints.value.findLast(o => o.id === id)
  if (!endpoint) return resourceUnavailable()
  ovpnQrcode.value.data = endpoint
  ovpnQrcode.value.visible = true
}
</script>