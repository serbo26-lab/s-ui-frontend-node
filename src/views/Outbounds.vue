<template>
  <OutboundVue 
    :id="modal.id"
    v-model="modal.visible"
    :visible="modal.visible"
    :data="modal.data"
    :tags="outboundTags"
    @close="closeModal"
  />
  <OutboundBulk
    v-model="bulkModal.visible"
    :visible="bulkModal.visible"
    :outbound-tags="outboundTags"
    @close="closeBulkModal"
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
    resource="outbound"
    :tag="sessions.tag"
    @close="closeSessions"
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
        @click="showBulkModal"
      >
        {{ $t('actions.addbulk') }}
      </v-btn>
    </v-col>
    <v-col cols="auto">
      <v-btn
        color="secondary"
        variant="outlined"
        :loading="testingAll"
        append-icon="mdi-speedometer"
        :disabled="testingAll || outbounds.length === 0"
        @click="checkAllOutbounds"
      >
        {{ $t('actions.testAll') || 'Test all' }}
      </v-btn>
    </v-col>
    <UrlTestTarget />
  </v-row>
  <v-row class="nodes-object-grid nodes-objects nodes-destination">
    <v-col
      v-for="item in <any[]>outbounds"
      :key="item.tag"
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
          <v-row
            v-if="!isNodes || showsEndpoint(item)"
            class="nodes-outbound-address"
          >
            <v-col>{{ $t('in.addr') }}</v-col>
            <v-col>
              {{ item.server?? '-' }}
            </v-col>
          </v-row>
          <v-row v-if="!isNodes || showsEndpoint(item)">
            <v-col>{{ $t('in.port') }}</v-col>
            <v-col>
              {{ item.server_port?? '-' }}
            </v-col>
          </v-row>
          <v-row v-if="!isNodes || (Object.hasOwn(item, 'tls'))">
            <v-col>{{ $t('objects.tls') }}</v-col>
            <v-col>
              {{ Object.hasOwn(item,'tls') ? $t(item.tls?.enabled ? 'enable' : 'disable') : '-' }}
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
          <v-row :class="{ 'nodes-outbound-delay': showsEndpoint(item) && Object.hasOwn(item, 'tls') }">
            <v-col>{{ $t('out.delay') }}</v-col>
            <v-col>
              <v-progress-circular
                v-if="checkResults[item.tag]?.loading"
                indeterminate
                size="20"
              />
              <v-icon
                v-else
                :aria-label="$t('actions.test')"
                icon="mdi-speedometer"
                @click="checkOutbound(item.tag)"
              >
                <v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.test')"
                />
              </v-icon>
              <template v-if="checkResults[item.tag]?.loading == false">
                <template v-if="checkResults[item.tag]">
                  <v-chip
                    v-if="checkResults[item.tag].success"
                    density="compact"
                    size="small"
                    color="success"
                    variant="flat"
                  >
                    {{ checkResults[item.tag].data?.Delay + $t('date.ms') }}
                  </v-chip>
                  <v-tooltip
                    v-else
                    location="top"
                    :text="checkResults[item.tag].errorMessage || $t('failed')"
                  >
                    <template #activator="{ props }">
                      <v-icon
                        v-bind="props"
                        role="img"
                        :aria-hidden="false"
                        :aria-label="checkResults[item.tag].errorMessage || $t('failed')"
                        size="small"
                        color="error"
                        icon="mdi-close-circle"
                      />
                    </template>
                  </v-tooltip>
                </template>
              </template>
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
  </v-row>
</template>

<script lang="ts" setup>
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import Data from '@/store/modules/data'
import { openResourceEditor, useResourceDelete } from './resourceEditor'
import HttpUtils from '@/plugins/httputil'
import OutboundVue from '@/layouts/modals/Outbound.vue'
import OutboundBulk from '@/layouts/modals/OutboundBulk.vue'
import Stats from '@/layouts/modals/Stats.vue'
import Sessions from '@/layouts/modals/Sessions.vue'
import { Outbound } from '@/types/outbounds'
import { computed, ref } from 'vue'
import UrlTestTarget from '@/components/UrlTestTarget.vue'
import { useUrlTestTarget } from '@/composables/useUrlTestTarget'

const { isNodes } = useThemeSwitcher()

// Keep the full-width delay block only on cards that display both endpoint and TLS fields.
const showsEndpoint = (item: Outbound) => !['direct', 'selector', 'urltest', 'tor'].includes(item.type) && !('realm' in item && item.realm != null)

// What api/checkOutbound answers with.
interface CheckReply {
  OK: boolean
  Delay?: number
  Error?: string
}

interface CheckResult {
  loading?: boolean
  success: boolean
  data?: CheckReply | null
  errorMessage?: string
}

const checkResults = ref<Record<string, CheckResult>>({})
const { link: testLink } = useUrlTestTarget()

const checkOutbound = async (tag: string) => {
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

const checkAllOutbounds = async () => {
  const list = outbounds.value
  if (list.length === 0) return
  testingAll.value = true
  try {
    await Promise.all(list.map((o) => checkOutbound(o.tag)))
  } finally {
    testingAll.value = false
  }
}

const outbounds = computed((): Outbound[] => {
  return <Outbound[]> Data().outbounds
})

const outboundTags = computed((): string[] => {
  return [...(Data().outbounds?.map((o:Outbound) => o.tag) ?? []), ...(Data().endpoints?.map(e => e.tag) ?? [])]
})

const onlines = computed(() => {
  return Data().onlines.outbound?? []
})

const modal = ref({
  visible: false,
  id: 0,
  data: "",
})

const { pendingDelete, confirmDelete } = useResourceDelete(outbounds, 'outbounds')

const showModal = (id: number) => {
  openResourceEditor(modal.value, outbounds.value, id)
}

const closeModal = () => {
  modal.value.visible = false
}

const bulkModal = ref({ visible: false })

const showBulkModal = () => {
  bulkModal.value.visible = true
}

const closeBulkModal = () => {
  bulkModal.value.visible = false
}

const stats = ref({
  visible: false,
  resource: "outbound",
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
</script>
