<template>
  <v-select
    :model-value="ids ?? []"
    label="WARP-AWG"
    multiple
    chips
    :items="profiles"
    item-title="tag"
    item-value="id"
    :loading="loading"
    :disabled="loading || failed"
    :clearable="!!ids?.length"
    hide-details
    @update:model-value="ids = $event ?? []"
  >
    <template #append>
      <v-icon
        v-tooltip:top="$t('all')"
        icon="mdi-set-all"
        role="button"
        :aria-label="$t('all')"
        :disabled="loading || failed || !profiles.length"
        @click.stop="ids = profiles.map(p => p.id)"
      />
    </template>
  </v-select>
  <v-btn
    v-if="failed"
    @click="load"
  >
    {{ $t('nodes.retry') }}
  </v-btn>
</template>
<script setup lang="ts">
import { useProfiles } from './api'
const ids = defineModel<number[]>()
const { profiles, failed, loading, load } = useProfiles()
</script>
