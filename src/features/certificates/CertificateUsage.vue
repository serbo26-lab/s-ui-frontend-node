<template>
  <v-divider class="mb-3">
    {{ t('certs.usage') }}
  </v-divider>
  <div
    v-for="row in rows"
    :key="row.target"
    class="d-flex flex-wrap align-center ga-2 mb-3"
  >
    <div class="me-auto">
      <div>{{ row.label }}</div>
      <v-chip
        size="small"
        :color="row.color"
        role="status"
      >
        {{ t('certs.' + row.state) }}
      </v-chip>
    </div>
    <v-btn
      v-if="row.pending"
      variant="text"
      @click="emit('apply', row.original)"
    >
      {{ t('certs.undo') }}
    </v-btn>
    <v-btn
      v-if="!row.matches"
      variant="outlined"
      color="primary"
      :disabled="disabled || !item.Key"
      @click="assign(row)"
    >
      {{ row.replace ? t('certs.change') : t('actions.apply') }}
    </v-btn>
  </div>
  <p
    v-if="rows.some(row => row.pending)"
    class="mb-3 text-body-2"
  >
    {{ t('certs.hint') }}
  </p>
  <v-expansion-panels variant="accordion">
    <v-expansion-panel :title="t('certs.paths')">
      <v-expansion-panel-text>
        <v-text-field
          v-for="field in fields"
          :key="field.label"
          :label="field.label"
          :model-value="field.path"
          readonly
          hide-details
          class="mb-2"
        >
          <template #append-inner>
            <v-btn
              variant="text"
              size="small"
              icon="mdi-content-copy"
              :aria-label="t('copyToClipboard') + ' ' + field.label"
              @click="copy(field.path)"
            />
          </template>
        </v-text-field>
      </v-expansion-panel-text>
    </v-expansion-panel>
  </v-expansion-panels>
  <v-snackbar
    v-model="showResult"
    :timeout="2000"
  >
    {{ result }}
  </v-snackbar>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { certificatePaths, type Certificate, type Target } from './paths'

const props = defineProps<{
  settings: Record<string, string>
  saved: Record<string, string>
  item: Certificate
  disabled: boolean
}>()
const emit = defineEmits<{ apply: [Record<string, string>] }>()
const { t } = useI18n()
const fields = computed(() => [
  { label: t('setting.sslKey'), path: props.item.Key },
  { label: t('setting.sslCert'), path: props.item.Cert },
])
const showResult = ref(false)
const result = ref('')
async function copy(path: string) {
  try {
    await navigator.clipboard.writeText(path)
    result.value = t('success')
  } catch {
    result.value = t('failed')
  }
  showResult.value = true
}

function usage(target: Target) {
  const patch = certificatePaths(props.item, [target])
  const keys = Object.keys(patch)
  const original = Object.fromEntries(keys.map(key => [key, props.saved[key] ?? '']))
  const pending = keys.some(key => (props.settings[key] ?? '') !== original[key])
  const matches = keys.length === 2 && keys.every(key => props.settings[key] === patch[key])
  const replace = keys.some(key => !!props.settings[key])
  let state: 'other' | 'empty' | 'active' | 'pending' = replace ? 'other' : 'empty'
  if (matches) state = 'active'
  if (pending) state = 'pending'
  const color = { other: 'default', empty: 'default', active: 'success', pending: 'warning' }[state]
  return { target, label: t('setting.' + target), patch, original, pending, matches, replace, state, color }
}
const rows = computed(() => [usage('interface'), usage('sub')])
function assign(row: ReturnType<typeof usage>) {
  if (row.replace && !confirm(t('certs.replace', { service: row.label }))) return
  emit('apply', row.patch)
}
</script>
