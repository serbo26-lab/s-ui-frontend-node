<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="800"
    :model-value="visible"
  >
    <v-card class="rounded-lg">
      <v-card-title>
        {{ $t('actions.addbulk') }} {{ $t('objects.outbound') }}
      </v-card-title>
      <v-divider />
      <v-card-text style="padding: 0 16px; overflow-y: scroll;">
        <v-row
          v-if="outbounds.length==0"
          :inert="loading"
        >
          <v-col cols="12">
            <v-text-field
              v-model="link"
              dir="ltr"
              :label="$t('client.sub')"
              placeholder="http[s]://<domain>[:]<port>/<path>"
              hide-details
            />
          </v-col>
          <v-col cols="12">
            <v-checkbox
              v-model="addUrlTest"
              :label="$t('out.addUrlTest')"
            />
          </v-col>
          <v-col
            cols="12"
            align="center"
          >
            <v-btn
              hide-details
              variant="tonal"
              :loading="loading"
              @click="linkCheck"
            >
              {{ $t('submit') }}
            </v-btn>
          </v-col>
        </v-row>
        <v-alert
          v-if="addUrlTest && outChecks.at(-1) === 2"
          type="warning"
          variant="tonal"
          class="my-2"
        >
          {{ $t('out.urlTestIncomplete') }}
        </v-alert>
        <v-data-table
          v-if="outbounds.length>0"
          :items="outbounds"
          :loading="loading"
          :items-per-page="0"
          hide-default-footer
          density="compact"
          :headers="[
            { value: 'check' },
            { title: $t('type'), value: 'type' },
            { title: $t('objects.tag'), value: 'tag' },
            { title: $t('out.addr'), value: 'server' },
            { title: $t('objects.tls'), value: 'tls' }
          ]"
        >
          <template #[`item.check`]="{ internalItem }">
            <v-icon
              v-if="outChecks[internalItem.index]==1"
              color="success"
              icon="mdi-check"
            />
            <v-icon
              v-else-if="outChecks[internalItem.index]==2"
              color="error"
              icon="mdi-close"
            />
            <v-progress-circular
              v-else-if="outChecks[internalItem.index]==3"
              indeterminate
            />
            <v-icon
              v-else
              icon="mdi-help"
            />
          </template>
          <template #[`item.type`]="{ item }">
            {{ item.type }}
          </template>
          <template #[`item.tag`]="{ item }">
            {{ item.tag }}
          </template>
          <template #[`item.tls`]="{ item }">
            {{ Object.hasOwn(item,'tls') ? $t(item.tls?.enabled ? 'enable' : 'disable') : '-' }}
          </template>
          <template #[`item.server`]="{ item }">
            {{ item.server }}{{ item.server_port ? ':' + item.server_port : '' }}
          </template>
        </v-data-table>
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
          :loading="loading"
          :disabled="loading || !outChecks.some(status => status !== 1)"
          @click="saveChanges"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import HttpUtils from '@/plugins/httputil'
import RandomUtil from '@/plugins/randomUtil';
import Data from '@/store/modules/data'
import { createOutbound, Outbound } from '@/types/outbounds'
import type { PropType } from 'vue'

// Do not match against the panel's existing tags here. Conflicts with
// existing entries need an explicit decision, not a silently changed name.
function distinctTag(tag: string, used: Set<string>, suffix: number): string {
  let candidate = tag
  while (used.has(candidate)) candidate = tag + '-' + suffix++
  used.add(candidate)
  return candidate
}

function membersConfirmed(checks: number[], groupIndex: number): boolean {
  return checks.slice(0, groupIndex).every(status => status === 1)
}

export default {
  props: {
    visible: { type: Boolean, required: true },
    outboundTags: { type: Array as PropType<string[]>, required: true },
  },
  emits: ['close'],
  data() {
    return {
      loading: false,
      link: "",
      outbounds: <Outbound[]>[],
      outChecks: <number[]>[],
      revisions: <string[]>[],
      addUrlTest: false,
    }
  },
  watch: {
    visible() {
      this.resetData()
    },
  },
  beforeUnmount() {
    this.resetData()
  },
  methods: {
    resetData() {
      this.outbounds = []
      this.outChecks = []
      this.revisions = []
      this.link = ""
      this.addUrlTest = false
      this.loading = false
    },
    closeModal() {
      this.resetData()
      this.$emit('close')
    },
    async linkCheck() {
      if (!this.visible || this.loading) return
      this.loading = true
      this.outbounds = []
      this.outChecks = []
      this.revisions = []
      const draft = this.outbounds
      try {
        const msg = await HttpUtils.post<Outbound[]>('api/subConvert', { link: this.link })
        if (this.outbounds !== draft || !msg.success || !msg.obj?.length) return
        const tags = new Set<string>()
        msg.obj.forEach((o:Outbound, index:number) => {
          const outbound = createOutbound(o.type, o)
          outbound.tag = distinctTag(o.tag, tags, index + 1)
          // A subscription's local IDs do not identify records in this panel.
          delete outbound.id
          draft.push(outbound)
        })
        if (this.addUrlTest) {
          draft.push(createOutbound("urltest", {
            tag: distinctTag("urltest-" + RandomUtil.randomSeq(3), new Set([...tags, ...this.outboundTags]), 1),
            outbounds: [...tags],
            interrupt_exist_connections: false,
            interval: "30s"
          }))
        }
        this.outChecks = draft.map(() => 0)
      } finally {
        if (this.outbounds === draft) this.loading = false
      }
    },
    async saveChanges() {
      if (!this.visible || this.loading || this.outChecks.every(status => status === 1)) return
      const checks = this.outChecks
      const entries = this.outbounds
      const autoGroup = this.addUrlTest
      const revisions = autoGroup ? this.revisions : undefined
      this.loading = true
      try {
        for (const [index, outbound] of entries.entries()) {
          if (!this.visible || checks !== this.outChecks) return
          if (checks[index] === 1) continue
          const group = autoGroup && index === entries.length - 1
          if (group && !membersConfirmed(checks, index)) {
            checks[index] = 2
            break
          }
          checks[index] = 3
          const saved = await this.saveRow(outbound, index, revisions, group)
          checks[index] = saved ? 1 : 2
        }
      } finally {
        if (autoGroup) {
          Data().invalidateData()
          await Data().loadData().catch(() => undefined)
        }
        if (checks === this.outChecks) this.loading = false
      }
    },
    async saveRow(outbound: Outbound, index: number, revisions: string[] | undefined, group: boolean): Promise<boolean> {
      if (Data().checkTag('outbound', 0, outbound.tag)) return false
      if (!revisions) return Data().save('outbounds', 'new', outbound)
      if (this.outboundTags.includes(outbound.tag)) return false
      // Only a confirmation for this exact write can authorize membership.
      // A tag found after a lost response may belong to a different import.
      const msg = await HttpUtils.post<{ outboundRevision: string }>('api/save', {
        object: 'outbounds', action: 'import', data: JSON.stringify(outbound),
        memberRevisions: group ? JSON.stringify(revisions) : undefined
      }).catch(() => undefined)
      const revision = msg?.obj?.outboundRevision
      if (!msg?.success || typeof revision !== 'string' || !/^[0-9a-f]{64}$/.test(revision)) return false
      if (!group) revisions[index] = revision
      return true
    },
  },
}
</script>
