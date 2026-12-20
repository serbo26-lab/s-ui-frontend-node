<template>
  <v-select
    :model-value="selected"
    :items="items"
    :label="$t('nodes.title')"
    multiple
    chips
    :clearable="modelValue.length > 0"
    :loading="store.loading"
    :disabled="store.loading && !store.loaded"
    hide-details
    @update:model-value="select($event ?? [])"
  >
    <template #append>
      <v-icon
        v-tooltip:top="$t('all')"
        icon="mdi-set-all"
        role="button"
        :aria-label="$t('all')"
        :aria-disabled="!canSelectAll"
        :tabindex="canSelectAll ? 0 : -1"
        :class="{ 'opacity-50': !canSelectAll }"
        @click.stop="selectAll"
        @keydown.enter.stop.prevent="selectAll"
        @keydown.space.stop.prevent="selectAll"
      />
    </template>
  </v-select>
  <v-alert
    v-if="store.failed"
    type="error"
    variant="tonal"
    density="compact"
    class="mt-2"
  >
    {{ $t('nodes.loadFailed') }} <v-btn @click="store.load()">
      {{ $t('nodes.retry') }}
    </v-btn>
  </v-alert>
</template>
<script setup lang="ts">
import { groupLabel } from '@/composables/clientGroups'
import { isManagedNode } from '@/features/nodes/types/nodes'
import { computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Nodes from '@/features/nodes/state/nodes'
const props = defineProps<{ modelValue: number[]; group?: string }>()
const emit = defineEmits<{ 'update:modelValue': [number[]]; 'update:effective': [number[]] }>()
const store = Nodes()
const { t } = useI18n()
const assignable = computed(() => store.nodes.flatMap(node =>
  isManagedNode(node) && node.id !== undefined
    ? [{ value: node.id, title: node.name }]
    : []))
const inherited = computed(() => store.nodes.flatMap(node =>
  isManagedNode(node) && node.id !== undefined && props.group && node.groups?.includes(props.group) ? [node.id] : []))
const selected = computed(() => [...new Set([...props.modelValue, ...inherited.value])].sort((a, b) => a - b))
const items = computed(() => {
  const result = assignable.value.map(item => inherited.value.includes(item.value)
    ? { ...item, props: { disabled: true, subtitle: t('client.group') + ': ' + groupLabel(props.group ?? '') } } : item)
  for (const id of props.modelValue) {
    if (!result.some(item => item.value === id)) result.push({ value: id, title: t('nodes.unavailable') + ' #' + id })
  }
  return result
})
const canSelectAll = computed(() => store.loaded && !store.loading && !store.failed && assignable.value.length > 0)

function selectAll() {
  if (canSelectAll.value) select(assignable.value.map(item => item.value))
}

function select(ids: number[]) {
  emit('update:modelValue', ids.filter(id => !inherited.value.includes(id) || props.modelValue.includes(id)))
}

watch(selected, ids => emit('update:effective', ids), { immediate: true })

onMounted(() => store.load())
</script>
