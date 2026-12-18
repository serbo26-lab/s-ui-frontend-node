<template>
  <v-col
    v-for="profile in profiles"
    :key="profile.id"
    cols="12"
    sm="4"
    md="3"
    lg="2"
  >
    <v-card
      rounded="xl"
      elevation="5"
      min-width="200"
      :title="profile.tag"
      subtitle="WARP-AWG"
    >
      <v-card-text>
        <v-row>
          <v-col>{{ $t('out.addr') }}</v-col>
          <v-col class="text-break">
            {{ profile.options.server }}
          </v-col>
        </v-row>
        <v-row>
          <v-col>{{ $t('out.port') }}</v-col>
          <v-col>{{ profile.options.port }}</v-col>
        </v-row>
        <v-row>
          <v-col>MTU</v-col>
          <v-col>{{ profile.options.mtu }}</v-col>
        </v-row>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-btn
          v-tooltip:top="$t('actions.edit')"
          :aria-label="$t('actions.edit')"
          icon="mdi-file-edit"
          @click="edit(profile)"
        />
        <v-btn
          v-tooltip:top="$t('actions.del')"
          :aria-label="$t('actions.del')"
          icon="mdi-file-remove"
          @click="removing = profile"
        />
      </v-card-actions>
    </v-card>
  </v-col>
  <v-col v-if="failed">
    <v-btn @click="load">
      {{ $t('nodes.retry') }}
    </v-btn>
  </v-col>
  <v-dialog
    :model-value="!!removing"
    :persistent="saving"
    max-width="420"
    scrollable
    transition="dialog-bottom-transition"
    @update:model-value="removing = undefined"
  >
    <v-card rounded="lg">
      <v-card-title>{{ $t('actions.del') }}</v-card-title>
      <v-divider class="flex-0-0-auto" />
      <v-card-text>{{ $t('warp.remove') }}</v-card-text>
      <v-divider class="flex-0-0-auto" />
      <v-card-actions>
        <v-spacer />
        <v-btn
          :disabled="saving"
          @click="removing = undefined"
        >
          {{ $t('no') }}
        </v-btn>
        <v-btn
          color="error"
          :loading="saving"
          @click="remove"
        >
          {{ $t('actions.del') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <WarpEditor
    v-if="draft"
    :draft="draft"
    :servers="servers"
    @close="draft = undefined"
    @saved="load"
  />
</template>
<script setup lang="ts">
import { ref, toRaw } from 'vue'
import { post, useProfiles } from './api'
import type { Profile } from './types'
import WarpEditor from './WarpEditor.vue'

const { profiles, defaults, servers, load, failed } = useProfiles()
const draft = ref<Profile>()
const removing = ref<Profile>()
const saving = ref(false)

function edit(profile: Profile) {
  draft.value = structuredClone(toRaw(profile))
}
async function open() {
  if (!defaults.value) await load()
  if (defaults.value) draft.value = { id: 0, tag: '', options: structuredClone(toRaw(defaults.value)) }
}
async function remove() {
  if (!removing.value || saving.value) return
  saving.value = true
  try {
    if ((await post('delete', { id: removing.value.id })).success) {
      removing.value = undefined
      await load()
    }
  } finally {
    saving.value = false
  }
}
defineExpose({ open })
</script>
