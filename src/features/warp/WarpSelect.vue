<template>
  <AssignmentSelect
    v-model="ids"
    label="WARP-AWG"
    :items="items"
    :loading="loading"
    :disabled="loading || failed"
  />
  <v-btn
    v-if="failed"
    @click="load"
  >
    {{ $t('nodes.retry') }}
  </v-btn>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import AssignmentSelect from '@/components/AssignmentSelect.vue'
import { useProfiles } from './api'
const ids = defineModel<number[]>()
const { profiles, failed, loading, load } = useProfiles()
const items = computed(() => profiles.value.map(p => ({ title: p.tag, value: p.id })))
</script>
