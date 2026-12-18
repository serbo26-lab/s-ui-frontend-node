<template>
  <v-select
    :model-value="ids ?? []"
    label="Warp"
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
  />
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
