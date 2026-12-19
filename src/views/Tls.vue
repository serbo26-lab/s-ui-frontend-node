<template>
  <ConfigConflict
    v-if="stale"
    @reload="reload"
  />
  <TlsVue
    :id="modal.id"
    v-model="modal.visible"
    :visible="modal.visible"
    :data="modal.data"
    :providers="providerTags"
    :saving="saving"
    @close="closeModal"
    @save="saveModal"
  />
  <CertProviderVue
    :key="providerModal.opening"
    v-model="providerModal.visible"
    :visible="providerModal.visible"
    :index="providerIndex"
    :data="providerData"
    :tags="providerTags"
    :saving="savingProvider"
    :stale="stale"
    @close="closeProviderModal"
    @save="saveProviderModal"
  />
  <v-row class="nodes-page-toolbar">
    <v-col
      class="nodes-toolbar-actions"
      cols="12"
      justify="center"
      align="center"
    >
      <v-btn
        color="primary"
        @click="showModal(0)"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </v-col>
  </v-row>
  <v-row class="nodes-object-grid nodes-objects nodes-certificate">
    <v-col
      v-for="item in <any[]>tlsConfigs"
      :key="item.id"
      cols="12"
      sm="4"
      md="3"
      lg="2"
    >
      <v-card
        rounded="xl"
        elevation="5"
        min-width="200"
        :title="item.name"
      >
        <v-card-subtitle style="margin-top: -15px;">
          {{ item.server?.server_name?.length>0 ? item.server.server_name : "-" }}
        </v-card-subtitle>
        <v-card-text>
          <v-row>
            <v-col>{{ $t('pages.inbounds') }}</v-col>
            <v-col>
              <template v-if="tlsInbounds(item.id).length>0">
                <v-tooltip
                  activator="parent"
                  dir="ltr"
                  location="bottom"
                >
                  <span
                    v-for="i in tlsInbounds(item.id)"
                    :key="i"
                  >{{ i }}<br></span>
                </v-tooltip>
                {{ tlsInbounds(item.id).length }}
              </template>
              <template v-else>
                -
              </template>
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('tls.provider.title') }}</v-col>
            <v-col>{{ item.server?.certificate_provider ?? '-' }}</v-col>
          </v-row>
          <v-row>
            <v-col>ECH</v-col>
            <v-col>
              {{ $t(item.server?.ech == undefined ? 'no' : 'yes') }}
            </v-col>
          </v-row>
          <v-row>
            <v-col>Reality</v-col>
            <v-col>
              {{ $t(item.server?.reality == undefined ? 'no' : 'yes') }}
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
            v-if="tlsInbounds(item.id).length == 0"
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
            :aria-label="$t('actions.clone')"
            icon="mdi-content-duplicate"
            @click="clone(item)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.clone')"
            />
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-col>
  </v-row>

  <!-- Certificate providers are part of the base config rather than the TLS
       table, but they only exist to serve the configs above, so they are
       managed here. A TLS config points at one by tag. -->
  <v-divider class="mt-4" />
  <v-row>
    <v-col
      class="v-card-subtitle nodes-section-heading"
      cols="12"
    >
      {{ $t('tls.provider.title') }}
    </v-col>
    <v-col
      class="nodes-toolbar-actions"
      cols="12"
      justify="center"
      align="center"
    >
      <v-btn
        color="primary"
        :loading="providerLoading"
        :disabled="stale"
        @click="showProviderModal()"
      >
        {{ $t('actions.add') }}
      </v-btn>
    </v-col>
  </v-row>
  <v-row class="nodes-object-grid nodes-objects nodes-certificate">
    <v-col
      v-for="item in <any[]>providers"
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
          {{ providerTypeName(item.type) }}
        </v-card-subtitle>
        <v-card-text>
          <v-row>
            <v-col>{{ $t('rule.domain') }}</v-col>
            <v-col>
              <template v-if="item.domain?.length > 0">
                <v-tooltip
                  activator="parent"
                  dir="ltr"
                  location="bottom"
                >
                  <span
                    v-for="d in item.domain"
                    :key="d"
                  >{{ d }}<br></span>
                </v-tooltip>
                {{ item.domain.length }}
              </template>
              <template v-else>
                -
              </template>
            </v-col>
          </v-row>
          <v-row>
            <v-col>{{ $t('objects.tls') }}</v-col>
            <v-col>
              <template v-if="providerUsers(item.tag).length > 0">
                <v-tooltip
                  activator="parent"
                  dir="ltr"
                  location="bottom"
                >
                  <span
                    v-for="t in providerUsers(item.tag)"
                    :key="t"
                  >{{ t }}<br></span>
                </v-tooltip>
                {{ providerUsers(item.tag).length }}
              </template>
              <template v-else>
                -
              </template>
            </v-col>
          </v-row>
        </v-card-text>
        <v-divider />
        <v-card-actions style="padding: 0;">
          <v-btn
            :aria-label="$t('actions.edit')"
            icon="mdi-file-edit"
            :disabled="providerLoading || stale"
            @click="showProviderModal(item)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.edit')"
            />
          </v-btn>
          <!-- Deleting a provider a TLS config still references would leave a
               dangling tag, which stops the core from starting. -->
          <v-btn
            v-if="providerUsers(item.tag).length == 0"
            :aria-label="$t('actions.del')"
            icon="mdi-file-remove"
            style="margin-inline-start:0;"
            color="warning"
            :disabled="providerLoading || stale"
            @click="requestProviderDelete(item)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.del')"
            />
          </v-btn>
          <v-overlay
            :model-value="pendingProviderDelete?.target === item"
            contained
            class="align-center justify-center"
            @update:model-value="cancelProviderDelete(item)"
          >
            <v-card
              v-if="pendingProviderDelete?.target === item"
              :title="$t('actions.del')"
              rounded="lg"
            >
              <v-divider />
              <v-card-text>{{ $t('confirm') }}</v-card-text>
              <v-card-actions>
                <v-btn
                  color="error"
                  variant="outlined"
                  @click="pendingProviderDelete?.confirm"
                >
                  {{ $t('yes') }}
                </v-btn>
                <v-btn
                  color="success"
                  variant="outlined"
                  @click="cancelProviderDelete(item)"
                >
                  {{ $t('no') }}
                </v-btn>
              </v-card-actions>
            </v-card>
          </v-overlay>
          <v-btn
            :aria-label="$t('actions.clone')"
            icon="mdi-content-duplicate"
            :disabled="providerLoading || stale"
            @click="cloneProvider(item)"
          >
            <v-icon />
            <v-tooltip
              activator="parent"
              location="top"
              :text="$t('actions.clone')"
            />
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-col>
  </v-row>
</template>

<script lang="ts" setup>
import TlsVue from '@/layouts/modals/Tls.vue'
import CertProviderVue from '@/layouts/modals/CertProvider.vue'
import ConfigConflict from '@/components/ConfigConflict.vue'
import { useDialogSave } from '@/composables/useDialogSave'
import { useConfigDraft } from '@/composables/useConfigDraft'
import Data from '@/store/modules/data'
import { openResourceEditor, useResourceDelete, resourceUnavailable } from './resourceEditor'
import { computed, ref, shallowRef, watch, watchSyncEffect } from 'vue'
import { Inbound } from '@/types/inbounds'
import { tls, certProvider } from '@/types/tls'
import { Config } from '@/types/config'

// Certificate providers are not part of the generated Config type yet, so the
// config is read through a view of it that adds them.
type ConfigWithProviders = Config & { certificate_providers?: certProvider[] }

const tlsConfigs = computed((): tls[] => {
  return Data().tlsConfigs
})

const inbounds = computed((): Inbound[] => {
  return Data().inbounds
})

const tlsInbounds = (id: number): string[] => {
  return inbounds.value.filter(i => i.tls_id == id).map(i => i.tag)
}

const modal = ref({
  visible: false,
  id: 0,
  data: "",
})

const { pendingDelete, confirmDelete } = useResourceDelete(tlsConfigs, 'tls')

const showModal = (id: number) => {
  openResourceEditor(modal.value, tlsConfigs.value, id, '{}')
}
const clone = (obj: tls) => {
  const source = tlsConfigs.value.find(t => t.id === obj.id)
  if (!source) return resourceUnavailable()
  const data = { ...source, id: 0 }
  while (tlsConfigs.value.findIndex(t => t.name == data.name) != -1){
    data.name += "-copy"
  }
  void Data().save("tls", "new", data)
}
const closeModal = () => {
  modal.value.visible = false
}
const { saving, saveDialog } = useDialogSave(modal.value)
const saveModal = (data: tls) =>
  saveDialog(() => Data().save("tls", data.id > 0 ? "edit" : "new", data), closeModal)

// Certificate providers live in the base config, so each change is written
// back through the config object as a whole, the same way the rules page does.
const { appConfig, stale, reload, commit, loading: providerLoading } = useConfigDraft()

const providers = computed((): certProvider[] =>
  (appConfig.value as ConfigWithProviders).certificate_providers ?? [])

const providerTags = computed((): string[] => providers.value.map(p => p.tag))

const providerUsers = (tag: string): string[] =>
  tlsConfigs.value.filter(t => t.server?.certificate_provider == tag).map(t => t.name)

const providerTypeNames: Record<string, string> = {
  'acme': 'ACME',
  'tailscale': 'Tailscale',
  'cloudflare-origin-ca': 'Cloudflare Origin CA',
}
const providerTypeName = (type: string): string => providerTypeNames[type] ?? type

// A reload replaces the entire draft, even when tags and positions match.
// Derive the index from the selected object for validation and saving.
const providerModal = ref<{ visible: boolean; opening: number; target?: certProvider }>({
  visible: false, opening: 0,
})
const providerIndex = computed(() => providerModal.value.target ? providers.value.indexOf(providerModal.value.target) : -1)
const providerData = computed(() => providerModal.value.target ? JSON.stringify(providerModal.value.target) : '')

const showProviderModal = (target?: certProvider) => {
  if (providerLoading.value || stale.value) return
  if (target && !providers.value.includes(target)) return resourceUnavailable()
  providerModal.value.target = target
  providerModal.value.opening++
  providerModal.value.visible = true
}
const closeProviderModal = () => {
  providerModal.value.visible = false
  providerModal.value.target = undefined
}
watch(providers, closeProviderModal, { flush: 'sync' })

const { saving: savingProvider, saveDialog: saveProviderDialog } = useDialogSave(providerModal.value)
const saveProviderModal = async (data: certProvider) => {
  const updated = [...providers.value]
  if (providerModal.value.target) {
    if (providerIndex.value < 0) return resourceUnavailable()
    updated[providerIndex.value] = data
  } else updated.push(data)
  await saveProviderDialog(() => saveProviders(updated), closeProviderModal)
}

const cloneProvider = async (target: certProvider) => {
  if (!providers.value.includes(target)) return resourceUnavailable()
  // Only the tag changes here. commit() deep-copies the entire draft.
  const copy = { ...target }
  while (providerTags.value.includes(copy.tag)) copy.tag += "-copy"
  await saveProviders([...providers.value, copy])
}

const pendingProviderDelete = shallowRef<{ target: certProvider; confirm: () => void }>()
const canDeleteProvider = (target: certProvider) =>
  !stale.value && !providerLoading.value && providers.value.includes(target) && !providerUsers(target.tag).length

const cancelProviderDelete = (target: certProvider) => {
  if (pendingProviderDelete.value?.target === target) pendingProviderDelete.value = undefined
}

// A TLS profile can start referencing a provider without a configStamp change.
watchSyncEffect(() => {
  const target = pendingProviderDelete.value?.target
  if (target && !canDeleteProvider(target)) pendingProviderDelete.value = undefined
})

const requestProviderDelete = (target: certProvider) => {
  if (!canDeleteProvider(target)) return
  // A delayed click must not confirm a later opening, even for the same row.
  const confirm = () => {
    if (pendingProviderDelete.value?.confirm !== confirm || !canDeleteProvider(target)) return
    pendingProviderDelete.value = undefined
    return saveProviders(providers.value.filter(provider => provider !== target))
  }
  pendingProviderDelete.value = { target, confirm }
}

const saveProviders = (updated: certProvider[]): Promise<boolean> => {
  const config: ConfigWithProviders = { ...appConfig.value, certificate_providers: updated }
  return commit(config)
}
</script>
