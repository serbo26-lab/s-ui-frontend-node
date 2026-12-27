<template>
  <v-card-actions class="flex-wrap justify-end ps-0">
    <slot />
    <v-btn
      variant="outlined"
      prepend-icon="mdi-tune-variant"
      data-testid="sr-build"
      :disabled="disabled"
      @click="open('rules')"
    >
      {{ tr('visual') }}
    </v-btn>
    <v-btn
      variant="outlined"
      data-testid="sr-edit"
      @click="open('text')"
    >
      {{ $t('editor') }}
    </v-btn>
  </v-card-actions>

  <v-dialog
    v-model="visible"
    width="1200"
    scrollable
    persistent
    :fullscreen="$vuetify.display.xs"
  >
    <v-card
      class="rounded-lg sr-dialog"
      @keydown.esc.stop="requestClose"
    >
      <v-card-title class="d-flex align-center">
        {{ tr('visual') }} — Shadowrocket
        <v-spacer />
        <v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="$t('actions.close')"
          @click="requestClose"
        />
      </v-card-title>
      <v-divider />
      <v-card-text class="sr-body">
        <div class="toolbar mb-3">
          <div class="d-flex">
            <v-btn
              v-for="action in historyActions"
              :key="action.icon"
              :icon="action.icon"
              :aria-label="tr(action.key)"
              :title="tr(action.key)"
              :data-testid="'sr-' + action.key"
              :disabled="action.disabled"
              size="small"
              variant="text"
              @click="action.run"
            />
          </div>
          <v-spacer />
          <label
            :for="fileId"
            class="d-sr-only"
          >{{ tr('read') }}</label>
          <input
            :id="fileId"
            ref="fileInput"
            type="file"
            accept=".conf,text/plain"
            hidden
            data-testid="sr-file"
            @change="readFile"
          >
          <v-btn
            size="small"
            variant="outlined"
            prepend-icon="mdi-upload-outline"
            @click="fileInput?.click()"
          >
            {{ tr('read') }}
          </v-btn>
          <v-btn
            size="small"
            variant="outlined"
            prepend-icon="mdi-download-outline"
            :disabled="!draft"
            data-testid="sr-export"
            @click="download"
          >
            {{ tr('write') }}
          </v-btn>
          <v-btn
            variant="outlined"
            prepend-icon="mdi-shield-check-outline"
            data-testid="sr-check"
            :color="errors ? 'error' : undefined"
            @click="checking = true"
          >
            {{ tr('check') }}<template v-if="problems.length">
              ({{ problems.length }})
            </template>
          </v-btn>
        </div>
        <v-alert
          v-if="stale || fileError"
          type="warning"
          variant="tonal"
          density="compact"
          class="mb-2"
        >
          {{ tr(stale ? 'settingsChanged' : fileError!) }}
        </v-alert>
        <v-tabs
          v-model="section"
          show-arrows
          color="primary"
          density="compact"
          class="mb-4"
        >
          <v-tab
            v-for="tab in availableTabs"
            :key="tab"
            :value="tab"
            :data-testid="'sr-tab-' + tab"
          >
            {{ tab === 'rules' ? $t('pages.rules') : tab === 'chains' ? $t('warp.chains') : tr(tab) }}
          </v-tab>
        </v-tabs>
        <v-divider class="mb-3" />
        <template v-if="section === 'text' || section === 'preview'">
          <div
            class="document-editor"
            dir="ltr"
          >
            <pre
              ref="gutter"
              aria-hidden="true"
            >{{ numbers }}</pre>
            <textarea
              ref="area"
              :value="displayedText"
              :aria-label="tr(section) + ' .conf'"
              :readonly="section === 'preview'"
              :data-testid="section === 'text' ? 'sr-source' : 'sr-result'"
              spellcheck="false"
              autocomplete="off"
              autocapitalize="off"
              wrap="off"
              @scroll="scroll"
              @input="typeText"
              @paste="paste"
              @keydown="shortcut"
            />
          </div>
        </template>
        <RowsTable
          v-else-if="section === 'rules' || section === 'groups'"
          :key="section"
          :doc="doc"
          :rules="section === 'rules'"
          @change="change"
          @edit="edit = $event"
          @remove="deletion = $event"
          @jump="jump"
        />
        <template v-else-if="section === 'general'">
          <GeneralFields
            :doc="doc"
            :update-u-r-l="updateURL"
            @change="change"
          />
          <MiniConfigEditor
            label=".conf"
            :model-value="normalize(draft)"
            test-id="sr-general-conf"
            @update:model-value="change(reconcile(draft, $event))"
          />
        </template>
        <ShadowrocketChains
          v-else-if="section === 'chains' && chainDraft !== undefined"
          :model-value="chainDraft"
          :warp-only="warpDraft"
          :disabled="stale"
          @update:model-value="change(draft, $event, warpDraft)"
          @update:warp-only="change(draft, chainDraft, $event)"
        />
        <OtherSections
          v-else
          :doc="doc"
          @jump="jump"
          @change="change"
        />
        <v-alert
          v-if="problems.some(p => p.code === 'shared')"
          type="warning"
          variant="tonal"
          density="compact"
          :text="tr('shared')"
          class="mt-2"
        />
      </v-card-text>
      <v-divider />
      <v-card-actions class="sr-footer">
        <span
          v-if="changed"
          class="text-caption text-medium-emphasis"
        >{{ tr('changed') }}</span>
        <v-spacer />
        <v-btn
          data-testid="sr-cancel"
          variant="outlined"
          @click="requestClose"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          data-testid="sr-apply"
          :disabled="stale || (confChanged && !!errors) || invalidChainDraft || !changed"
          @click="apply"
        >
          {{ $t('actions.apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog
    v-model="checking"
    width="760"
    scrollable
  >
    <v-card class="rounded-lg">
      <v-card-title>{{ tr('check') }}</v-card-title>
      <v-divider />
      <v-card-text>
        <div
          v-if="!problems.length"
          class="text-body-2"
        >
          {{ tr('noIssues') }}
        </div>
        <template v-else>
          <div class="text-body-2 mb-2">
            {{ tr('errors') }}: {{ errors }} · {{ tr('warnings') }}: {{ problems.length - errors }}
          </div>
          <v-list density="compact">
            <v-list-item
              v-for="(problem, i) of shown"
              :key="i"
              class="issue"
              :prepend-icon="problem.error ? 'mdi-alert-circle-outline' : 'mdi-alert-outline'"
              :title="tr(problem.code)"
              :subtitle="tr('line') + ' ' + (problem.index + 1)"
              @click="checking = false; jump(problem.index)"
            />
          </v-list>
          <v-pagination
            v-if="problems.length > 25"
            v-model="issuePage"
            density="compact"
            :length="Math.ceil(problems.length / 25)"
            :total-visible="5"
          />
        </template>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="checking = false"
        >
          {{ $t('actions.close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <EntryDialog
    v-if="edit"
    :doc="doc"
    :edit="edit"
    @cancel="edit = null"
    @submit="submit"
  />
  <v-dialog
    v-model="confirm"
    width="440"
  >
    <v-card>
      <v-card-title class="text-wrap">
        {{ discard ? tr('discard') : $t('actions.del') + ' · ' + tr('line') + ' ' + ((deletion ?? 0) + 1) }}
      </v-card-title>
      <v-card-actions>
        <v-spacer />
        <v-btn @click="confirm = false">
          {{ tr('cancel') }}
        </v-btn>
        <v-btn
          variant="tonal"
          color="error"
          data-testid="sr-confirm"
          @click="accept"
        >
          {{ discard ? $t('actions.close') : $t('actions.del') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useId, watch } from 'vue'
import { inspect } from './checks'
import { maxBytes, normalize, parseDocument, preview, reconcile, removeLine } from './document'
import EntryDialog from './EntryDialog.vue'
import MiniConfigEditor from '@/components/MiniConfigEditor.vue'
import ShadowrocketChains from '@/features/warp/ShadowrocketChains.vue'
import { readAssignments } from '@/features/warp/shadowrocketChains'
import GeneralFields from './GeneralFields.vue'
import OtherSections from './OtherSections.vue'
import RowsTable from './RowsTable.vue'
import { type Edit } from './edit'
import { useText, type Term } from './text'

const props = defineProps<{ modelValue: string; updateURL: string; chains?: string; warpOnly?: string; disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'update:chains': [value: string]; 'update:warpOnly': [value: string]; validity: [valid: boolean] }>()
const tr = useText()
const tabs = ['rules', 'groups', 'general', 'chains', 'sections', 'text', 'preview'] as const
const availableTabs = computed(() => tabs.filter(tab => tab !== 'chains' || props.chains !== undefined))
const section = ref<typeof tabs[number]>('text')
const visible = ref(false)
const source = ref('')
const draft = ref('')
const chainSource = ref<string>()
const warpSource = ref<string>()
const chainDraft = ref<string>()
const warpDraft = ref<string>()
const checking = ref(false)
type Snapshot = { text: string; chains?: string; warpOnly?: string }
const past = shallowRef<Snapshot[]>([])
const future = shallowRef<Snapshot[]>([])
const saved = computed(() => parseDocument(props.modelValue))
const savedIssues = computed(() => inspect(saved.value, props.modelValue))
const valid = computed(() => !savedIssues.value.some(i => i.error))
watch(valid, value => emit('validity', value), { immediate: true })

const stale = computed(() => !!props.disabled || (visible.value && (source.value !== props.modelValue || chainSource.value !== props.chains || warpSource.value !== props.warpOnly)))
const doc = computed(() => parseDocument(draft.value))
const displayedText = computed(() => normalize(section.value === 'preview' ? preview(doc.value, props.updateURL) : draft.value))
const numbers = computed(() => displayedText.value.split('\n').map((_, i) => i + 1).join('\n'))
const chainChanged = computed(() => chainDraft.value !== chainSource.value || warpDraft.value !== warpSource.value)
const invalidChainDraft = computed(() => chainChanged.value && (chainDraft.value === undefined || !readAssignments(chainDraft.value, warpDraft.value)))
const confChanged = computed(() => draft.value !== source.value)
const changed = computed(() => confChanged.value || chainChanged.value)
const problems = computed(() => inspect(doc.value, draft.value).filter(i => i.code !== 'managed'))
const errors = computed(() => problems.value.filter(i => i.error).length)
const issuePage = ref(1)
const shown = computed(() => problems.value.slice((issuePage.value - 1) * 25, issuePage.value * 25))
const edit = ref<Edit | null>(null)
const deletion = ref<number | null>(null)
const discard = ref(false)
const fileId = useId()
const fileInput = ref<HTMLInputElement>()
const area = ref<HTMLTextAreaElement>()
const gutter = ref<HTMLElement>()
const fileError = ref<Term>()
const confirm = computed({
  get: () => discard.value || deletion.value !== null,
  set: (value: boolean) => {
    if (!value) {
      discard.value = false
      deletion.value = null
    }
  },
})
let revision = 0

function open(tab: typeof tabs[number]) {
  source.value = props.modelValue
  draft.value = props.modelValue
  chainSource.value = chainDraft.value = props.chains
  warpSource.value = warpDraft.value = props.warpOnly
  checking.value = false
  section.value = tab
  past.value = []
  future.value = []
  issuePage.value = 1
  edit.value = null
  confirm.value = false
  fileError.value = undefined
  revision++
  visible.value = true
}

function requestClose() {
  if (edit.value || confirm.value || checking.value) return
  if (changed.value) discard.value = true
  else visible.value = false
}

function accept() {
  if (discard.value) visible.value = false
  else if (deletion.value !== null) change(removeLine(doc.value, deletion.value))
  confirm.value = false
}

function apply() {
  if (stale.value || (confChanged.value && errors.value) || invalidChainDraft.value || !changed.value) return
  if (draft.value !== source.value) emit('update:modelValue', draft.value)
  if (chainDraft.value !== undefined && chainDraft.value !== chainSource.value) emit('update:chains', chainDraft.value)
  if (warpDraft.value !== undefined && warpDraft.value !== warpSource.value) emit('update:warpOnly', warpDraft.value)
  visible.value = false
}

function snapshotSize(row: Snapshot) {
  return row.text.length + (row.chains?.length ?? 0) + (row.warpOnly?.length ?? 0)
}

function record(stack: Snapshot[]) {
  // At most 100 snapshots and ~8 Mi UTF-16 code units per stack.
  const row = { text: draft.value, chains: chainDraft.value, warpOnly: warpDraft.value }
  let size = snapshotSize(row)
  let i = stack.length
  while (i > 0 && stack.length - i < 99 && size + snapshotSize(stack[i - 1]) <= 8 * 1024 * 1024) {
    size += snapshotSize(stack[--i])
  }
  return [...stack.slice(i), row]
}

function restore(row: Snapshot) {
  draft.value = row.text
  chainDraft.value = row.chains
  warpDraft.value = row.warpOnly
}

function change(next: string, chains = chainDraft.value, warpOnly = warpDraft.value) {
  if (draft.value === next && chains === chainDraft.value && warpOnly === warpDraft.value) return
  past.value = record(past.value)
  future.value = []
  restore({ text: next, chains, warpOnly })
}

function submit(value: string) {
  change(value)
  edit.value = null
}

function undo() {
  if (!past.value.length) return
  future.value = record(future.value)
  restore(past.value.at(-1)!)
  past.value = past.value.slice(0, -1)
}

function redo() {
  if (!future.value.length) return
  past.value = record(past.value)
  restore(future.value.at(-1)!)
  future.value = future.value.slice(0, -1)
}

const historyActions = computed(() => [
  { icon: 'mdi-undo', key: 'undo', disabled: !past.value.length, run: undo },
  { icon: 'mdi-redo', key: 'redo', disabled: !future.value.length, run: redo },
] as const)

function shortcut(event: KeyboardEvent) {
  if (section.value !== 'text' || !(event.ctrlKey || event.metaKey)) return
  const key = event.key.toLowerCase()
  if (key !== 'z' && key !== 'y') return
  event.preventDefault()
  if (key === 'y' || event.shiftKey) redo()
  else undo()
}

watch(draft, () => {
  revision++
  fileError.value = undefined
  issuePage.value = 1
}, { flush: 'sync' })

async function readFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (file.size > maxBytes) {
    fileError.value = 'tooLarge'
    return
  }
  const token = revision
  try {
    // ignoreBOM tells TextDecoder to expose U+FEFF so export keeps it.
    const decoded = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(await file.arrayBuffer())
    if (token !== revision || edit.value) {
      fileError.value = 'stale'
      return
    }
    change(decoded)
    section.value = 'text'
  } catch {
    fileError.value = 'badFile'
  }
}

function download() {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([draft.value], { type: 'text/plain;charset=utf-8' }))
  a.download = 'shadowrocket.conf'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

function scroll() {
  if (gutter.value && area.value) gutter.value.scrollTop = area.value.scrollTop
}

function typeText(event: Event) {
  if (section.value === 'text') change(reconcile(draft.value, (event.target as HTMLTextAreaElement).value))
}

function paste(event: ClipboardEvent) {
  const el = area.value
  if (!el || section.value !== 'text' || !event.clipboardData) return
  if (el.selectionStart !== 0 || el.selectionEnd !== el.value.length) return
  event.preventDefault()
  change(event.clipboardData.getData('text/plain'))
}

async function jump(index: number) {
  section.value = 'text'
  await nextTick()
  const input = area.value
  if (!input) return
  const lines = input.value.split('\n')
  const start = index + lines.slice(0, index).join('').length
  input.focus()
  input.setSelectionRange(start, start + (lines[index] ?? '').length)
  input.scrollTop = Math.max(0, index - 3) * Number.parseFloat(getComputedStyle(input).lineHeight)
  scroll()
}
</script>
<style scoped>
.toolbar {display:flex; align-items:center; flex-wrap:wrap; gap:10px}
.sr-dialog {min-width:0}
.sr-body {min-height:0; overflow:auto}
.document-editor {
  display: flex;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--v-theme-background));
}
.document-editor:focus-within { outline: 2px solid rgb(var(--v-theme-primary)); }
.document-editor pre, .document-editor textarea {
  box-sizing: border-box;
  margin: 0;
  font: 14px/21px monospace;
  height: 42vh;
  min-height: 160px;
  color: inherit;
}
.document-editor pre {
  width: 40px;
  padding: 12px 8px 12px 4px;
  text-align: right;
  opacity: 0.85;
  overflow: hidden;
  user-select: none;
  flex: none;
  background: rgb(var(--v-theme-surface));
}
.document-editor textarea {
  flex: 1;
  padding: 12px 8px;
  min-width: 0;
  resize: none;
  white-space: pre;
  overflow: auto;
  outline: none;
  border: 0;
  border-radius: 0;
  background: transparent;
}

@media (max-width:600px) {
  .sr-body {padding: 12px !important}
  .sr-footer {flex-wrap:wrap}
  .sr-footer > span {flex-basis:100%}
  .toolbar {gap:6px}
}
</style>
