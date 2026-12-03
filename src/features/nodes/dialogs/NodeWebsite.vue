<template>
  <v-dialog
    :model-value="visible"
    :persistent="busy"
    width="800"
    scrollable
    transition="dialog-bottom-transition"
    @update:model-value="!$event && emit('close')"
  >
    <v-card
      class="rounded-lg"
      :loading="busy"
    >
      <v-card-title>{{ $t('nodeUI.website') }}</v-card-title>
      <v-divider />
      <v-card-text class="py-0 px-4">
        <v-container>
          <v-row>
            <v-col
              cols="12"
              sm="4"
            >
              <v-switch
                v-model="enabled"
                color="primary"
                :label="$t('enable')"
                :disabled="busy"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="8"
            >
              <v-text-field
                :model-value="targetDomain"
                :label="$t('setting.domain')"
                readonly
                hide-details
              />
            </v-col>
          </v-row>
          <v-table
            v-if="targetInbounds.length"
            density="compact"
            class="mt-3"
          >
            <thead>
              <tr>
                <th scope="col">
                  {{ $t('objects.tag') }}
                </th>
                <th scope="col">
                  {{ $t('type') }}
                </th>
                <th scope="col">
                  {{ $t('in.port') }}
                </th>
                <th scope="col">
                  {{ $t('nodeUI.website') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="inbound in targetInbounds"
                :key="inbound.id"
              >
                <td>{{ inbound.display_name || inbound.tag }}</td>
                <td>{{ inbound.type }}</td>
                <td>{{ inbound.options.listen_port }}</td>
                <td>
                  <v-icon :icon="enabled && nodeWebsiteMode(inbound.type, inbound.options) ? 'mdi-check' : 'mdi-minus'" />
                </td>
              </tr>
            </tbody>
          </v-table>
          <v-alert
            v-if="error"
            type="error"
            variant="tonal"
            class="mt-3"
          >
            {{ error }}
          </v-alert>
        </v-container>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          :disabled="busy"
          @click="emit('close')"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="busy || enabled === !!target?.website"
          :loading="busy"
          @click="save"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Nodes from '@/features/nodes/state/nodes'
import type { NodeInbound, NodeRecord } from '@/features/nodes/types/nodes'
import { nodeErrorCode } from '@/features/nodes/types/nodeErrors'
import { nodeWebsiteMode } from '@/features/nodes/types/nodeWebsite'
import { clone } from '@/features/nodes/types/nodeJSON'

const props = defineProps<{ visible: boolean; node: NodeRecord; domain: string; inbounds?: NodeInbound[] }>()
const emit = defineEmits<{ close: [] }>()
const { t, te } = useI18n()
const store = Nodes()
const busy = ref(false)
const enabled = ref(false)
const target = ref<NodeRecord>()
const error = ref('')
const targetDomain = ref('')
const targetInbounds = ref<NodeInbound[]>([])
watch(() => props.visible, visible => {
  if (!visible) return
  target.value = { ...props.node }
  targetDomain.value = props.domain
  targetInbounds.value = clone(props.inbounds ?? [])
  enabled.value = !!props.node.website
  error.value = ''
}, { immediate: true })

async function save() {
  if (busy.value || !target.value) return
  busy.value = true
  error.value = ''
  try {
    if (await store.saveWebsite(target.value, enabled.value)) emit('close')
    else {
      const key = 'nodeUI.errors.' + nodeErrorCode(store.lastSaveError)
      error.value = te(key) ? t(key) : t('nodes.saveFailed')
    }
  } finally {
    busy.value = false
  }
}
</script>
