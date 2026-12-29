<template>
  <v-dialog
    :model-value="true"
    :width="provider && !action.remove ? 800 : 540"
    scrollable
    persistent
  >
    <v-card
      class="rounded-lg"
      data-testid="clash-source-dialog"
    >
      <v-card-title>{{ title }}</v-card-title>
      <v-divider />
      <v-card-text :inert="validating">
        <v-alert
          v-if="failure"
          density="compact"
          type="error"
          variant="tonal"
          class="mb-3"
        >
          {{ failure }}
        </v-alert>
        <template v-if="action.remove">
          <div class="text-body-1 text-break">
            {{ action.original }}
          </div>
          {{ tr('deleteQuestion') }}
        </template>
        <div
          v-else
          class="source-fields"
        >
          <v-text-field
            v-model="name"
            :label="tr('name')"
            class="full"
            density="compact"
            hide-details
            autofocus
            data-testid="clash-source-name"
          />
          <template v-if="provider">
            <v-select
              :model-value="scalarText(form.type)"
              :items="vehicles"
              label="type"
              density="compact"
              hide-details
              @update:model-value="form.type = $event"
            />
            <v-select
              :model-value="scalarText(form.behavior)"
              :items="behaviors"
              label="behavior"
              density="compact"
              hide-details
              @update:model-value="form.behavior = $event"
            />
            <v-alert
              v-if="original.type && form.type !== original.type"
              class="full"
              type="warning"
              density="compact"
              variant="tonal"
            >
              {{ tr('changeSourceType') }}
            </v-alert>
            <template v-if="form.type !== 'inline'">
              <v-text-field
                v-if="form.type === 'http'"
                v-model.trim="form.url"
                label="url"
                density="compact"
                hide-details
                class="full"
              />
              <v-text-field
                v-model.trim="form.path"
                label="path"
                density="compact"
                hide-details
              />
              <v-select
                :model-value="scalarText(form.format) || null"
                label="format"
                :items="formatChoices"
                placeholder="yaml"
                density="compact"
                hide-details
                clearable
                @update:model-value="form.format = $event ?? ''"
              />
              <v-text-field
                v-model.trim="form['path-in-bundle']"
                label="path-in-bundle"
                density="compact"
                hide-details
                class="full"
              />
              <div class="full text-caption text-medium-emphasis">
                {{ tr(form.type === 'http' ? 'providerDownload' : 'clientFiles') }}
              </div>
            </template>
            <template v-if="form.type === 'http'">
              <v-text-field
                v-for="key in httpExtras"
                :key="key"
                v-model="form[key]"
                :label="key"
                density="compact"
                hide-details
                :suffix="key === 'interval' ? 's' : key === 'size-limit' ? 'B' : ''"
              />
              <v-textarea
                v-model="headers"
                label="header · YAML"
                rows="1"
                auto-grow
                density="compact"
                hide-details
                class="full"
              />
            </template>
            <v-textarea
              v-if="form.type === 'inline' || showPayload"
              v-model="payload"
              label="payload"
              :placeholder="payloadExample(String(form.behavior))"
              :hint="payloadHint"
              persistent-hint
              class="full"
              rows="4"
              auto-grow
              max-rows="12"
              density="compact"
              data-testid="clash-payload"
              @update:model-value="showPayload = true"
            />
            <div
              v-else
              class="full"
            >
              <v-btn
                variant="text"
                size="small"
                prepend-icon="mdi-plus"
                @click="showPayload = true"
              >
                payload
              </v-btn>
            </div>
          </template>
          <div
            v-else
            class="text-body-2 text-medium-emphasis full"
          >
            {{ tr('tableHint') }}
          </div>
        </div>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="emit('close')"
        >
          {{ tr('cancel') }}
        </v-btn>
        <v-btn
          :color="action.remove ? 'error' : 'primary'"
          variant="tonal"
          :disabled="stale"
          :loading="validating"
          data-testid="clash-source-save"
          @click="submit"
        >
          {{ action.remove ? tr('remove') : tr('apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import { stringify } from 'yaml'
import { asMap, cloneValue, mapping, readConfig, scalarText, strings, type Mapping } from './model'
import { useRegexValidation } from './regexValidation'
import { changeSource, type SourceAction } from './ruleSources'
import {
  behaviors,
  formats,
  httpExtras,
  normalizeProvider,
  payloadExample,
  providerIssue,
  vehicles,
} from './providers'
import { useVisualText } from './text'

const props = defineProps<{
  source: string
  config: Mapping
  action: SourceAction
  stale: boolean
}>()
const emit = defineEmits<{ close: []; saved: [source: string, name: string] }>()
const tr = useVisualText()
const provider = props.action.kind === 'rule-providers'
const name = ref(props.action.original)
const { validate, validating } = useRegexValidation()
const failure = ref('')
const saved = asMap(props.config[props.action.kind])[props.action.original]
const original = asMap(saved)
const form = ref<Mapping>(
  props.action.original ? cloneValue(original) : { type: 'inline', behavior: 'domain' },
)
const initialPayload = strings(original.payload).join('\n')
const initialHeaders = original.header ? stringify(original.header) : ''
const payload = ref(initialPayload)
const showPayload = ref(original.payload !== undefined)
const payloadHint = computed(() => {
  const hint = tr('payloadHint')
  return form.value.type === 'inline' ? hint : tr('fallbackPayload') + ' ' + hint
})
const headers = ref(initialHeaders)
const formatChoices = computed(() =>
  form.value.behavior === 'classical' ? ['yaml', 'text'] : formats,
)
const title = computed(() => {
  if (props.action.remove) return tr('remove')
  if (provider) return tr(props.action.original ? 'editProvider' : 'addProvider')
  return tr(props.action.original ? 'renameTable' : 'addTable')
})

function providerDraft() {
  if (props.action.original && !mapping(saved)) throw new Error('unsafe')
  if (
    original.payload !== undefined &&
    (!Array.isArray(original.payload) ||
      strings(original.payload).length !== original.payload.length)
  )
    throw new Error('unsafe')
  const result = normalizeProvider(form.value, original)
  if (payload.value !== initialPayload) {
    const lines = payload.value
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
    if (lines.length) result.payload = lines
    else delete result.payload
  }
  if (result.type === 'http' && headers.value !== initialHeaders) {
    if (headers.value.trim()) result.header = readConfig(headers.value)
    else delete result.header
  }
  const problem = providerIssue(result)
  if (problem) {
    failure.value = tr('invalidValue') + ' · ' + problem
    return
  }
  return result
}
function submit() {
  if (props.stale) return
  failure.value = ''
  try {
    const editing = provider && !props.action.remove
    const next = editing ? providerDraft() : undefined
    if (editing && !next) return
    const source = changeSource(props.source, props.action, name.value.trim(), next)
    const candidate = (value: Mapping) => ({ 'rule-providers': { entry: value } })
    validate(candidate(next ?? {}), candidate(original), (issues) => {
      const issue = issues[0]
      if (issue) failure.value = tr(issue.term) + issue.detail
      else if (!props.stale) emit('saved', source, props.action.remove ? '' : name.value.trim())
    })
  } catch (e) {
    const code = e instanceof Error ? e.message : ''
    if (code === 'inUse' || code === 'sourceName' || code === 'duplicateName')
      failure.value = tr(code)
    else failure.value = tr('unsafe')
  }
}
</script>
<style scoped>
.source-fields {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
  gap: 12px 8px;
}
.source-fields > * {
  min-width: 0;
}
.full {
  grid-column: 1 / -1;
}
</style>
