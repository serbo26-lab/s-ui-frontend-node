<template>
  <v-text-field
    :model-value="modelValue?.limit ?? (store.config ? inherited : null)"
    type="number"
    min="0"
    max="4294967295"
    step="1"
    :label="$t('ipControl.limit')"
    :placeholder="store.config ? String(inherited) : '—'"
    :suffix="effective === 0 ? $t('unlimited') : undefined"
    :rules="[validate]"
    :clearable="modelValue?.limit != null"
    hide-details="auto"
    @update:model-value="update"
  >
    <template #append-inner>
      <v-icon
        v-tooltip:top="sourceText"
        :icon="modelValue?.limit != null ? 'mdi-account' : 'mdi-link-variant'"
        :aria-label="sourceText"
        size="small"
      />
    </template>
  </v-text-field>
</template>

<script setup lang="ts">
import { groupLabel } from '@/composables/clientGroups'
import { computed, ref, watch } from 'vue'
import { i18n } from '@/locales'
import { useIPControl } from '../state'
import { effectiveLimit, validLimit } from '../types'
import type { ClientIPPolicy } from '../types'

const props = defineProps<{ modelValue?: ClientIPPolicy; group: string; visible: boolean }>()
const emit = defineEmits<{
  'update:modelValue': [value: ClientIPPolicy]
  'update:valid': [value: boolean]
}>()
const store = useIPControl()
const inherited = computed(() => effectiveLimit(undefined, props.group, store.config))
const effective = computed(() => effectiveLimit(props.modelValue, props.group, store.config))
const unavailable = ref(false)
const sourceText = computed(() => {
  const t = i18n.global.t
  if (unavailable.value || !store.config) return t('ipControl.errors.unavailable')
  let source = t('ipControl.defaultLimit')
  if (props.modelValue?.limit != null) source = t('objects.client')
  else if (store.config.groups.some(rule => rule.group === props.group)) source = t('client.group') + ': ' + groupLabel(props.group)
  return source + ' — ' + t('ipControl.states.' + (store.config.enabled ? 'enabled' : 'disabled'))
})
function validate(value: unknown): true | string {
  return value == null || value === '' || validLimit(Number(value)) || i18n.global.t('error.invalidData')
}
function update(value: string | number | null) {
  const valid = validate(value) === true
  emit('update:valid', valid)
  if (valid) emit('update:modelValue', { limit: value == null || value === '' ? null : Number(value) })
}
watch(() => props.modelValue, () => emit('update:valid', true))
watch(() => props.visible, async visible => {
  if (visible) unavailable.value = !await store.loadSettings()
}, { immediate: true })
</script>
