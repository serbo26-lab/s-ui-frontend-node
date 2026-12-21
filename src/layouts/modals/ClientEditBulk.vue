<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="800"
  >
    <v-card class="rounded-lg">
      <v-card-title>
        {{ $t('actions.editbulk') }}
      </v-card-title>
      <v-divider />
      <v-card-text
        :inert="saving"
        style="padding: 0 16px; overflow-y: scroll;"
      >
        <v-container style="padding: 0;">
          <v-card
            :subtitle="$t('actions.action')"
            class="mb-4"
          >
            <v-card-text>
              <v-row>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-select
                    v-model="actionMode"
                    :items="actionModes"
                    :label="$t('actions.action')"
                    hide-details
                    @update:model-value="onActionChange"
                  />
                </v-col>
              </v-row>
              <v-row v-if="actionMode === 'change_limits'">
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-text-field
                    v-model.number="editData.addDays"
                    type="number"
                    :label="$t('bulk.addDays')"
                    :suffix="$t('date.d')"
                    hide-details
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-text-field
                    v-model.number="editData.addVolume"
                    type="number"
                    :label="$t('bulk.addVolume')"
                    :suffix="$t('stats.GB')"
                    hide-details
                  />
                </v-col>
                <v-col
                  cols="12"
                  sm="6"
                  md="4"
                >
                  <v-switch
                    v-model="editData.enable"
                    :label="$t('trafficActions.enableEligible')"
                    color="primary"
                    hide-details
                  />
                </v-col>
              </v-row>
              <v-row v-if="actionMode === 'add_inbounds' || actionMode === 'remove_inbounds'">
                <v-col
                  cols="12"
                  sm="8"
                >
                  <v-select
                    v-model="editData.inboundTags"
                    :items="inboundTags"
                    :label="$t('client.inboundTags')"
                    multiple
                    chips
                    hide-details
                  />
                </v-col>
              </v-row>
              <v-row v-if="actionMode === 'add_warp' || actionMode === 'remove_warp'">
                <v-col><WarpSelect v-model="editData.inboundTags" /></v-col>
              </v-row>
              <v-row v-if="actionMode === 'add_nodes' || actionMode === 'remove_nodes'">
                <v-col><NodeSelect v-model="editData.inboundTags" /></v-col>
              </v-row>
            </v-card-text>
          </v-card>

          <!-- Section two: Clients (like init users in Inbound modal) -->
          <Users
            :clients="snapshot"
            :data="selectedClients"
          />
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
          :loading="saving"
          :disabled="(selectedClients.model != 'all' && selectedClients.values.length == 0) || (actionMode.endsWith('_warp') && !editData.inboundTags.length)"
          @click="saveChanges"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import { useDialogSave } from '@/composables/useDialogSave'
import Users from '@/components/Users.vue'
import { i18n } from '@/locales'
import Data from '@/store/modules/data';
import { clientPayload, type Client } from '@/types/clients'
import type { PropType } from 'vue'
import WarpSelect from '@/features/warp/WarpSelect.vue'
import NodeSelect from '@/features/nodes/components/NodeSelect.vue'
import { directNodeIDs, setDirectNodeIDs } from '@/features/nodes/types/clientAssignments'

// An inbound the clients can be attached to, as the parent lists them.
interface InboundTag {
  title: string
  value: number
}

export default {
  components: { Users, NodeSelect, WarpSelect },
  props: {
    visible: { type: Boolean, required: true },
    clients: { type: Array as PropType<Client[]>, required: true },
    inboundTags: { type: Array as PropType<InboundTag[]>, required: true },
  },
  emits: ['close'],
  setup(props) { return useDialogSave(props) },
  data() {
    return {
      snapshot: [] as Client[],
      actionMode: 'change_limits',
      actionModes: [
        { title: i18n.global.t('bulk.changeLimits'), value: 'change_limits' },
        { title: i18n.global.t('bulk.addInbounds'), value: 'add_inbounds' },
        { title: i18n.global.t('bulk.removeInbounds'), value: 'remove_inbounds' },
        { title: i18n.global.t('nodeUI.addNodes'), value: 'add_nodes' },
        { title: i18n.global.t('nodeUI.removeNodes'), value: 'remove_nodes' },
        { title: i18n.global.t('warp.assign'), value: 'add_warp' },
        { title: i18n.global.t('warp.detach'), value: 'remove_warp' },
        { title: i18n.global.t('actions.delbulk'), value: 'delete_bulk' },
      ],
      editData: {
        enable: false,
        addDays: 0,
        addVolume: 0,
        inboundTags: [] as number[],
      },
      selectedClients: {
        model: 'none',
        // Group names when picking by group, client ids when picking clients.
        values: [] as (string | number)[],
      },
    }
  },
  watch: {
    visible: {
      immediate: true,
      handler(open: boolean) {
        // A later poll must neither expand "all" nor rebase a stale group.
        this.snapshot = open ? [...this.clients] : []
        if (open) {
          this.actionMode = 'change_limits'
          this.editData = { enable: false, addDays: 0, addVolume: 0, inboundTags: [] }
          this.selectedClients = { model: 'none', values: [] }
        }
      },
    },
  },
  methods: {
    onActionChange() {
      this.editData.inboundTags = []
    },
    closeModal() {
      this.$emit('close')
    },
    getTargetClients(): Client[] {
      const clients = this.snapshot
      switch (this.selectedClients.model) {
        case 'all':
          return clients
        case 'group':
          return clients
            .filter(c => this.selectedClients.values.includes(c.group))
        case 'client':
          return clients.filter(c => c.id != undefined && this.selectedClients.values.includes(c.id))
        default:
          return []
      }
    },
    async saveChanges() {
      if (this.saving || !this.visible) return
      // Deep copies. getTargetClients returns the store's own objects, so the
      // edits below were applied to the live list the moment they were typed:
      // a cancelled dialog, or a save that failed, left the table showing
      // values that were never written.
      const targetClients: Client[] = JSON.parse(JSON.stringify(this.getTargetClients()))
      switch (this.actionMode) {
        case 'change_limits':
          targetClients.forEach((c: Client) => {
            if (this.editData.addVolume != 0 && c.volume > 0)
              c.volume += this.editData.addVolume*(1024 ** 3)
            if (this.editData.addDays != 0 && c.expiry > 0)
              c.expiry += this.editData.addDays*(24 * 60 * 60)
          })
          break
        case 'add_inbounds':
          targetClients.forEach((c: Client) => {
            this.editData.inboundTags.forEach((t: number) => {
              if (!c.inbounds.includes(t)) {
                c.inbounds.push(t)
              }
            })
            c.inbounds = c.inbounds.sort()
          })
          break
        case 'remove_inbounds':
          targetClients.forEach((c: Client) => {
            c.inbounds = c.inbounds.filter((i: number) => !this.editData.inboundTags.includes(i))
          })
          break
        case 'add_warp':
        case 'remove_warp':
          targetClients.forEach(client => {
            const current = client.warp_profiles ?? []
            client.warp_profiles = this.actionMode === 'add_warp'
              ? [...new Set([...current, ...this.editData.inboundTags])]
              : current.filter(id => !this.editData.inboundTags.includes(id))
          })
          break
        case 'add_nodes':
          targetClients.forEach((c: Client) => setDirectNodeIDs(c, [...directNodeIDs(c), ...this.editData.inboundTags]))
          break
        case 'remove_nodes':
          targetClients.forEach((c: Client) => setDirectNodeIDs(c, directNodeIDs(c).filter(id => !this.editData.inboundTags.includes(id))))
          break
      }
      const deleting = this.actionMode === 'delete_bulk'
      const payload = deleting ? targetClients : targetClients.map(client => {
        const payload: Partial<Client> = clientPayload(client)
        // Omission preserves both the current state and a pending quota reset.
        delete payload.enable
        if (this.actionMode === 'change_limits' && this.editData.enable
            && (!client.volume || client.up + client.down < client.volume)
            && (!client.expiry || client.expiry > Date.now() / 1000)) payload.enable = true
        return payload
      })
      await this.saveDialog(() => Data().save("clients", deleting ? 'delbulk' : 'editbulk', payload), this.closeModal)
    },
  },
}
</script>
