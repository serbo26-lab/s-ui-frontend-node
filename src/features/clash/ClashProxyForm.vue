<template>
  <div class="clash-proxy-form">
    <v-select
      :model-value="category"
      :items="categories"
      :label="tr('outboundKind')"
      hide-details
      @update:model-value="changeCategory"
    />
    <ClashTree
      :value="value"
      :path="path"
      :fields="proxyFields(value.type)"
      :targets="targets"
      :context="context"
      @set="(p, v) => emit('set', p, v)"
      @remove="p => emit('remove', p)"
      @insert="(p, i, v) => emit('insert', p, i, v)"
      @move="(p, a, b) => emit('move', p, a, b)"
    />
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import ClashTree from './ClashTree.vue'
import { serviceTypes } from './domain'
import { proxyFields } from './schema'
import type { Mapping, Path, Value } from './model'
import { useClashText } from './messages'
const props = defineProps<{ value: Mapping; path: Path; targets: string[]; context: Mapping }>()
const emit = defineEmits<{ set: [path: Path, value: Value]; remove: [path: Path]; insert: [path: Path, index: number, value: Value]; move: [path: Path, from: number, to: number] }>()
const tr = useClashText()
const category = computed(() => serviceTypes.includes(String(props.value.type)) ? 'action' : 'connection')
const categories = computed(() => [{ value: 'connection', title: tr('connectionMember') }, { value: 'action', title: tr('actionMember') }])
function changeCategory(value: string) {
  if (value !== category.value) emit('set', [...props.path, 'type'], value === 'action' ? 'direct' : 'socks5')
}
</script>
<style scoped>
.clash-proxy-form { display:grid; gap:16px; min-width:0; }
</style>
