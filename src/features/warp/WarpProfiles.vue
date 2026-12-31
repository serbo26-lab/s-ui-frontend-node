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
      min-width="0"
      :title="profile.tag"
    >
      <v-card-subtitle style="margin-top: -15px;">
        <v-row>
          <v-col>WARP-AWG</v-col>
        </v-row>
      </v-card-subtitle>
      <v-card-text>
        <v-row>
          <v-col>{{ $t('in.addr') }}</v-col>
          <v-col
            class="text-truncate"
            :title="profile.options.server"
          >
            {{ profile.options.server }}
          </v-col>
        </v-row>
        <v-row>
          <v-col>{{ $t('in.port') }}</v-col>
          <v-col>{{ profile.options.port }}</v-col>
        </v-row>
        <v-row>
          <v-col>MTU</v-col>
          <v-col>{{ profile.options.mtu }}</v-col>
        </v-row>
        <v-row>
          <v-col>{{ $t('out.delay') }} (ICMP)</v-col>
          <v-col>
            <EndpointDelay
              :result="results[profile.id]"
              @check="check(profile)"
            />
          </v-col>
        </v-row>
      </v-card-text>
      <v-divider />
      <v-card-actions style="padding: 0;">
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
          color="warning"
          style="margin-inline-start: 0;"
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
    v-if="draft && defaults"
    :defaults="defaults"
    :supports-initial-packets="supportsInitialPackets"
    :supports-i1-modes="supportsI1Modes"
    :generators="generators"
    :draft="draft"
    :servers="servers"
    @close="draft = undefined"
    @saved="results = {}; load()"
  />
</template>
<script setup lang="ts">
import { computed, ref, toRaw } from 'vue'
import EndpointDelay, { type CheckReply, type CheckResult } from '@/components/EndpointDelay.vue'
import HttpUtils from '@/plugins/httputil'
import { useI18n } from 'vue-i18n'
import { post, useProfiles } from './api'
import type { Profile } from './types'
import WarpEditor from './WarpEditor.vue'

const { profiles, defaults, servers, supportsInitialPackets, supportsI1Modes, generators, load, failed } = useProfiles()
const draft = ref<Profile>()
const removing = ref<Profile>()
const saving = ref(false)

const { t } = useI18n()
const results = ref<Record<number, CheckResult>>({})

async function check(profile: Profile) {
  const id = profile.id
  if (results.value[id]?.loading) return
  results.value[id] = { loading: true, success: false }
  const pending = results.value[id]
  try {
    const msg = await HttpUtils.get<CheckReply>('api/warp/delay', { profile: id })
    if (profiles.value.includes(profile)) {
      results.value[id] = { loading: false, success: msg.success && !!msg.obj?.OK, data: msg.obj, errorMessage: t('warp.delay') }
    }
  } finally {
    if (results.value[id] === pending) delete results.value[id]
  }
}

async function checkAll() {
  for (const profile of profiles.value) await check(profile)
}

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
defineExpose({ open, checkAll, count: computed(() => profiles.value.length) })
</script>
