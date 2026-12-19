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
          <template #[`item.check`]="{ index }">
            <v-icon
              v-if="outChecks[index]==1"
              color="success"
              icon="mdi-check"
            />
            <v-icon
              v-else-if="outChecks[index]==2"
              color="error"
              icon="mdi-close"
            />
            <v-progress-circular
              v-else-if="outChecks[index]==3"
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
      addUrlTest: false,
    }
  },
  computed: {
    newOutboundTags(): string[] {
      return this.outbounds.map((o:Outbound) => o.tag)
    }
  },
  watch: {
    visible(v) {
      if (v) {
        this.resetData()
      }
    },
  },
  methods: {
    resetData() {
      this.outbounds = []
      this.outChecks = []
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
      const draft = this.outbounds
      try {
        const msg = await HttpUtils.post<Outbound[]>('api/subConvert', { link: this.link })
        if (this.outbounds !== draft || !msg.success || !msg.obj?.length) return
        msg.obj.forEach((o:Outbound, index:number) => {
          if (this.newOutboundTags.includes(o.tag)) o.tag = o.tag + "-" + (index+1)
          draft.push(createOutbound(o.type, o))
        })
        if (this.addUrlTest) {
          draft.push(createOutbound("urltest", {
            tag: "urltest-" + RandomUtil.randomSeq(3),
            outbounds: this.newOutboundTags,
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
      if (!this.visible || this.loading) return
      const checks = this.outChecks
      const entries = this.outbounds
      this.loading = true
      try {
        // A generated URL test references the preceding outbounds. Submit
        // in order and leave successful rows alone when retrying a batch.
        for (const [index, outbound] of entries.entries()) {
          if (checks[index] === 1) continue
          if (Data().checkTag('outbound', 0, outbound.tag)) {
            checks[index] = 2
            continue
          }
          checks[index] = 3
          const saved = await Data().save('outbounds', 'new', outbound)
          checks[index] = saved ? 1 : 2
        }
      } finally {
        if (checks === this.outChecks) this.loading = false
      }
    },
  },
}
</script>
