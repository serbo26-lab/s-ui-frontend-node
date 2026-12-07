<template>
  <v-dialog
    :model-value="visible"
    width="1200"
    scrollable
    persistent
    @update:model-value="requestClose"
  >
    <v-card class="rounded-lg clash-visual">
      <v-card-title class="visual-title">
        {{ tr('title') }}<v-spacer /><v-btn
          icon="mdi-close"
          variant="text"
          size="small"
          :aria-label="tr('close')"
          @click="requestClose(false)"
        />
      </v-card-title>
      <v-divider />
      <v-card-text class="visual-body">
        <v-alert
          v-if="error"
          type="error"
          density="compact"
          variant="tonal"
          class="mb-3"
        >
          {{ error }}
        </v-alert>
        <v-alert
          v-if="stale"
          type="warning"
          density="compact"
          variant="tonal"
          class="mb-3"
        >
          {{ tr('stale') }}
        </v-alert>
        <div class="visual-toolbar">
          <v-tabs
            v-model="section"
            color="primary"
            density="compact"
          >
            <v-tab value="rules">
              {{ tr('rules') }} <span class="visual-count">{{ totalRules }}</span>
            </v-tab>
            <v-tab value="groups">
              {{ tr('groups') }} <span class="visual-count">{{ groups.length }}</span>
            </v-tab>
            <v-tab value="dns">
              DNS
            </v-tab>
          </v-tabs>
          <v-spacer />
          <v-btn
            v-if="section !== 'dns' || !hasDns"
            variant="outlined"
            prepend-icon="mdi-plus"
            :disabled="!!parseError || stale"
            @click="openAdd"
          >
            {{ tr('add') }}
          </v-btn>
          <v-btn
            variant="outlined"
            @click="editorOpen = true"
          >
            {{ $t('editor') }}
          </v-btn>
          <v-btn
            variant="outlined"
            prepend-icon="mdi-shield-check-outline"
            :disabled="!!parseError"
            @click="checking = true"
          >
            {{ tr('check') }}
          </v-btn>
        </div>
        <v-divider class="mb-3" />
        <div
          v-if="section !== 'dns'"
          class="visual-search"
        >
          <v-text-field
            v-model="query"
            prepend-inner-icon="mdi-magnify"
            :label="tr('search')"
            clearable
            density="compact"
            hide-details
          />
          <v-select
            v-if="section === 'rules' && lists.length > 1"
            v-model="listName"
            :items="lists"
            density="compact"
            hide-details
          />
          <span class="text-caption">{{ filtered.length }} / {{ items.length }}</span>
        </div>
        <v-alert
          v-if="parseError"
          type="error"
          density="compact"
          variant="tonal"
        >
          {{ parseError }} — {{ tr('unsafe') }}
        </v-alert>
        <template v-else-if="section === 'dns'">
          <div
            v-if="!hasDns"
            class="text-center py-8 text-medium-emphasis"
          >
            {{ tr('dnsAbsent') }}
          </div>
          <v-table
            v-else
            density="compact"
            class="visual-table"
          >
            <thead>
              <tr>
                <th>dns</th>
                <th>enable</th>
                <th>enhanced-mode</th>
                <th>nameserver</th>
                <th>{{ tr('actions') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>dns</td>
                <td>{{ dnsConfig.enable ?? false }}</td>
                <td>{{ dnsConfig['enhanced-mode'] ?? 'redir-host' }}</td>
                <td class="visual-value">
                  {{ strings(dnsConfig.nameserver).join(', ') }}
                </td>
                <td>
                  <div class="visual-actions">
                    <v-btn
                      v-tooltip="tr('edit')"
                      icon="mdi-pencil-outline"
                      size="x-small"
                      variant="text"
                      :aria-label="tr('edit') + ' DNS'"
                      :disabled="stale || !mapping(config.dns)"
                      @click="openDns(false)"
                    />
                    <v-btn
                      v-tooltip="tr('remove')"
                      icon="mdi-delete-outline"
                      size="x-small"
                      variant="text"
                      :aria-label="tr('remove') + ' DNS'"
                      :disabled="stale"
                      @click="dnsDelete = true"
                    />
                  </div>
                </td>
              </tr>
            </tbody>
          </v-table>
        </template>
        <v-table
          v-else
          class="visual-table"
          density="compact"
        >
          <thead>
            <tr>
              <th>#</th>
              <th v-if="section === 'rules'">
                {{ tr('type') }}
              </th>
              <th>{{ tr(section === 'rules' ? 'condition' : 'name') }}</th>
              <th>{{ tr(section === 'rules' ? 'target' : 'type') }}</th>
              <th v-if="section === 'groups'">
                {{ tr('groupOutbounds') }}
              </th>
              <th>{{ tr('actions') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in pageRows"
              :key="row.index"
              :class="{ 'visual-focus': highlight === row.index }"
              :data-index="row.index"
              @dragover.prevent
              @drop.prevent="drop(row.index)"
            >
              <td class="visual-index">
                <div class="visual-index-inner">
                  <v-icon
                    icon="mdi-drag-vertical"
                    size="small"
                    draggable="true"
                    @dragstart="startDrag($event, row.index)"
                    @dragend="drag = -1"
                  />{{ row.index + 1 }}
                </div>
              </td>
              <td
                v-if="section === 'rules'"
                class="visual-rule-type"
              >
                {{ row.rule?.type || '—' }}
              </td>
              <td class="visual-value">
                <template v-if="section === 'rules'">
                  {{ row.rule?.structured ? row.rule.value || '—' : row.text }}
                  <div
                    v-if="row.rule?.options.length"
                    class="text-caption"
                  >
                    {{ row.rule.options.join(', ') }}
                  </div>
                </template>
                <template v-else>
                  {{ row.group?.name ?? '—' }}
                </template>
              </td>
              <td class="visual-target">
                {{ section === 'rules' ? row.rule?.target || '—' : (row.group?.type ?? '—') }}
              </td>
              <td
                v-if="section === 'groups'"
                class="visual-value"
              >
                {{ memberSummary(row.group ?? {}) }}
              </td>
              <td>
                <div class="visual-actions">
                  <v-btn
                    v-tooltip="tr('up')"
                    icon="mdi-chevron-up"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('up') + ' ' + (row.index + 1)"
                    :disabled="row.index === 0"
                    @click="move(row.index, row.index - 1)"
                  />
                  <v-btn
                    v-tooltip="tr('down')"
                    icon="mdi-chevron-down"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('down') + ' ' + (row.index + 1)"
                    :disabled="row.index === items.length - 1"
                    @click="move(row.index, row.index + 1)"
                  />
                  <v-btn
                    v-tooltip="tr('edit')"
                    icon="mdi-pencil-outline"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('edit') + ' ' + (row.index + 1)"
                    @click="openEdit(row.index)"
                  />
                  <v-btn
                    v-tooltip="tr('duplicate')"
                    icon="mdi-content-copy"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('duplicate') + ' ' + (row.index + 1)"
                    @click="duplicate(row.index)"
                  />
                  <v-btn
                    v-tooltip="tr('remove')"
                    icon="mdi-delete-outline"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('remove') + ' ' + (row.index + 1)"
                    @click="pendingDelete = row.index"
                  />
                </div>
              </td>
            </tr>
            <tr v-if="!pageRows.length">
              <td
                colspan="5"
                class="text-center py-8 text-medium-emphasis"
              >
                {{ items.length ? tr('noResults') : tr('empty') }}
              </td>
            </tr>
          </tbody>
        </v-table>
        <v-pagination
          v-if="section !== 'dns' && pages > 1"
          v-model="page"
          :length="pages"
          :total-visible="5"
          density="compact"
          class="mt-2"
        />
      </v-card-text>
      <v-divider />
      <v-card-actions class="visual-footer">
        <span
          v-if="draft !== baseline"
          class="text-caption text-medium-emphasis"
        >{{
          tr('changed')
        }}</span><v-spacer />
        <v-btn
          variant="outlined"
          @click="requestClose(false)"
        >
          {{ tr('close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="draft === baseline || !!parseError || stale"
          @click="apply"
        >
          {{ tr('apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <Editor
    v-model="editorOpen"
    :visible="editorOpen"
    :data="draft"
    :title="$t('editor') + ' - ' + $t('setting.clashSub')"
    @close="editorOpen = false"
    @save="saveYamlEditor"
  />

  <v-dialog
    v-model="editing"
    width="760"
    scrollable
    persistent
  >
    <v-card class="rounded-lg">
      <v-card-title>
        {{
          editSection === 'dns'
            ? tr(adding ? 'add' : 'edit') + ' DNS'
            : adding
              ? tr(editSection === 'groups' ? 'addGroup' : 'addRule')
              : tr('edit') + ' #' + (editIndex + 1)
        }}
      </v-card-title><v-divider />
      <v-card-text class="visual-edit">
        <v-alert
          v-if="editError"
          type="error"
          variant="tonal"
          density="compact"
        >
          {{ editError }}
        </v-alert>
        <template v-if="editSection === 'rules'">
          <v-text-field
            :model-value="rulePosition"
            :label="tr('position')"
            type="number"
            min="1"
            :max="maxPosition"
            step="1"
            density="compact"
            hide-details
            @update:model-value="changePosition"
          />
          <div
            class="mini-form-fields"
            :inert="!!miniError"
            :class="{ 'mini-form-paused': !!miniError }"
          >
            <template v-if="ruleDraft?.structured">
              <v-select
                :model-value="ruleDraft.type"
                :items="ruleTypesAvailable"
                :label="tr('type')"
                density="compact"
                hide-details
                @update:model-value="selectRuleType"
              />
              <LogicalConditions
                v-if="isCompound(ruleDraft.type)"
                :type="ruleDraft.type"
                :children="logicalChildren"
                :config="config"
                @update="setLogicalChildren"
              />
              <RuleValue
                v-else-if="ruleDraft.type !== 'MATCH'"
                :type="ruleDraft.type"
                :value="ruleDraft.value"
                :config="config"
                @update="selectRuleValue"
              />
              <v-autocomplete
                v-model="ruleDraft.target"
                :items="ruleTargetsAvailable"
                :label="tr('target')"
                density="compact"
                hide-details
                @update:model-value="editError = ''"
              />
              <v-select
                v-if="ruleParamsAvailable.length"
                :model-value="ruleDraft.options"
                :items="ruleParamsAvailable"
                :label="tr('options')"
                multiple
                chips
                closable-chips
                density="compact"
                hide-details
                @update:model-value="selectRuleOptions"
              />
            </template>
          </div>
          <v-alert
            v-if="advice && advice.cover > 0"
            type="warning"
            variant="tonal"
            density="compact"
          >
            {{ tr('covered') }}{{ advice.cover }}
            <div>{{ tr('recommendedPosition') }}{{ advice.cover }}</div>
          </v-alert>
          <v-alert
            v-else-if="advice && advice.shadow > 0"
            type="warning"
            variant="tonal"
            density="compact"
          >
            {{ tr('willCover') }}{{ advice.shadow }}
          </v-alert>
        </template>
        <template v-else-if="groupDraft">
          <div
            :inert="!!miniError"
            :class="{ 'mini-form-paused': !!miniError }"
          >
            <GroupFields
              :group="groupDraft"
              :config="config"
              :index="editIndex"
              :no-default="props.noDefault"
              :support-all="props.supportAll"
              @update="updateGroup"
              @invalid="editError = $event"
            >
              <template #position>
                <v-text-field
                  :model-value="rulePosition"
                  :label="tr('position')"
                  type="number"
                  min="1"
                  :max="maxPosition"
                  step="1"
                  density="compact"
                  hide-details
                  @update:model-value="changePosition"
                />
              </template>
            </GroupFields>
          </div>
          <v-alert
            v-if="removedTypeFields.length"
            type="warning"
            density="compact"
            variant="tonal"
          >
            {{ tr('removedGroupFields') }}{{ removedTypeFields.join(', ') }}
          </v-alert>
          <v-alert
            v-if="!adding && groupDraft.name !== originalName"
            type="warning"
            density="compact"
            variant="tonal"
          >
            {{ tr('renameNotice') }}
          </v-alert>
          <v-alert
            v-for="(finding, i) in groupWarnings"
            :key="i"
            :type="finding.level"
            density="compact"
            variant="tonal"
          >
            {{ tr(finding.term) }}{{ finding.detail }}
          </v-alert>
        </template>
        <template v-else-if="editSection === 'dns' && dnsDraft">
          <div
            :inert="!!miniError"
            :class="{ 'mini-form-paused': !!miniError }"
          >
            <DnsFields
              :dns="dnsDraft"
              @update="updateDns"
              @invalid="editError = $event"
            />
          </div>
          <v-alert
            v-for="(finding, i) in dnsWarnings"
            :key="i"
            :type="finding.level"
            density="compact"
            variant="tonal"
          >
            {{ tr(finding.term) }}{{ finding.detail }}
          </v-alert>
        </template>
        <section class="group-preview-section">
          <div class="group-preview-heading">
            YAML
          </div>
          <textarea
            class="visual-rule-preview mini-yaml-input"
            aria-label="YAML"
            spellcheck="false"
            :value="miniText"
            :aria-invalid="!!miniError"
            @input="changeMiniText"
            @blur="finishMiniText"
          />
          <div
            v-if="miniError"
            class="mini-yaml-error"
            role="alert"
          >
            <span>{{ miniError }}</span>
            <v-btn
              variant="text"
              size="small"
              @click="restoreMiniText"
            >
              {{ tr('restoreYamlFields') }}
            </v-btn>
          </div>
        </section>
      </v-card-text><v-divider />
      <v-card-actions>
        <v-spacer /><v-btn
          variant="outlined"
          @click="editing = false"
        >
          {{ tr('cancel') }}
        </v-btn><v-btn
          color="primary"
          variant="tonal"
          :disabled="!!editError || !!miniError"
          @click="saveEdit"
        >
          {{ tr(adding ? 'add' : 'apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog
    v-model="dnsDelete"
    max-width="420"
    persistent
  >
    <v-card>
      <v-card-text>{{ tr('deleteQuestion') }} DNS</v-card-text><v-card-actions>
        <v-spacer /><v-btn @click="dnsDelete = false">
          {{ tr('cancel') }}
        </v-btn><v-btn
          color="error"
          variant="tonal"
          @click="removeDns"
        >
          {{ tr('remove') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    :model-value="pendingDelete !== null"
    max-width="420"
    persistent
  >
    <v-card>
      <v-card-text>{{ tr('deleteQuestion') }} #{{ (pendingDelete ?? 0) + 1 }}</v-card-text><v-card-actions>
        <v-spacer /><v-btn @click="pendingDelete = null">
          {{ tr('cancel') }}
        </v-btn><v-btn
          color="error"
          variant="tonal"
          @click="remove"
        >
          {{ tr('remove') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    v-model="discard"
    max-width="420"
  >
    <v-card>
      <v-card-text>{{ tr('discard') }}</v-card-text><v-card-actions>
        <v-spacer /><v-btn @click="discard = false">
          {{ tr('cancel') }}
        </v-btn><v-btn
          color="error"
          variant="tonal"
          @click="
            discard = false
            visible = false
          "
        >
          {{ tr('close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    v-model="checking"
    max-width="820"
    scrollable
  >
    <v-card class="rounded-lg">
      <v-card-title>
        {{ tr('check') }} ({{ tr('errors') }}:
        {{ findings.filter((x) => x.level === 'error').length }}, {{ tr('warnings') }}:
        {{ findings.filter((x) => x.level === 'warning').length }})
      </v-card-title><v-divider />
      <v-card-text>
        <v-alert
          v-if="!findings.length"
          type="success"
          variant="tonal"
          density="compact"
        >
          {{ tr('noIssues') }}
        </v-alert>
        <v-list
          v-else
          density="compact"
          class="visual-findings"
        >
          <v-list-item
            v-for="(finding, i) in findings"
            :key="i"
            @click="jump(finding)"
          >
            <template #prepend>
              <v-icon
                :icon="finding.level === 'error' ? 'mdi-alert-circle-outline' : 'mdi-alert-outline'"
                :color="finding.level === 'error' ? 'error' : 'warning'"
              />
            </template>
            <v-list-item-title class="visual-wrap">
              {{ findingLabel(finding) }}
            </v-list-item-title>
            <v-list-item-subtitle class="visual-wrap">
              {{ tr(finding.term) }}{{ finding.detail }}
            </v-list-item-subtitle>
            <template #append>
              <v-icon
                icon="mdi-chevron-right"
                size="small"
              />
            </template>
          </v-list-item>
        </v-list>
      </v-card-text><v-divider /><v-card-actions>
        <v-spacer /><v-btn
          variant="outlined"
          @click="checking = false"
        >
          {{ tr('close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
<script setup lang="ts">
import { computed, ref, watch, nextTick } from 'vue'
import {
  asList,
  asMap,
  getValue,
  readConfig,
  parseRule,
  formatRule,
  moveValue,
  deleteValue,
  mapping,
  strings,
  ruleLists,
  type Mapping,
  type Path,
  type Value,
  type Rule,
} from './model'
import {
  changeExisting,
  duplicateEntry,
  insertRule,
  ruleInsertIndex,
  saveGroup,
} from './operations'
import { checkConfig, newConfigErrors, type Finding } from './checks'
import { orderAdvice } from './ruleOrder'
import {
  typeChoices,
  targetChoices,
  parameterChoices,
  changeRuleType,
  normalizeOptions,
  safeSubTarget,
} from './ruleChoices'
import { useVisualText } from './text'
import {
  parseChildren,
  parseCondition,
  formatCondition,
  formatChildren,
  type Condition,
} from './model'
import {
  isLogical,
  toLogical,
  fromLogical,
  validConditions,
  blankCondition,
  logicalRuleCondition,
  canonicalRule,
  impossibleConditions,
  allowedNestedTypes,
} from './logical'
import RuleValue from './RuleValue.vue'
import { validLeaf } from './ruleValidation'
import LogicalConditions from './LogicalConditions.vue'
import GroupFields from './GroupFields.vue'
import DnsFields from './DnsFields.vue'
import { dnsDefault, cloneDns, parseMiniDns, saveDns, dnsIssues } from './dnsModel'
import { groupIssues } from './groupModel'
import { stringify } from 'yaml'
import { parseMiniRule, parseMiniGroup } from './miniYaml'
import Editor from '@/components/Editor.vue'
import { push } from 'notivue'
import { i18n } from '@/locales'
const visible = defineModel<boolean>({ required: true })
const source = defineModel<string>('source', { required: true })
const props = defineProps<{ noDefault: boolean; supportAll: boolean }>()
const tr = useVisualText()
const baseline = ref(''),
  draft = ref(''),
  error = ref('')
const section = ref<'rules' | 'groups' | 'dns'>('rules'),
  listName = ref(''),
  query = ref<string | null>(''),
  page = ref(1),
  highlight = ref(-1),
  drag = ref(-1)
const editorOpen = ref(false)
const checking = ref(false),
  editing = ref(false),
  discard = ref(false),
  pendingDelete = ref<number | null>(null)
const stale = computed(() => source.value !== baseline.value)
const parsed = computed(() => {
  try {
    return { config: readConfig(draft.value), error: '' }
  } catch (e) {
    return { config: {} as Mapping, error: message(e) }
  }
})
const config = computed(() => parsed.value.config),
  parseError = computed(() => parsed.value.error)
const groups = computed(() => asList(config.value['proxy-groups']))
const hasDns = computed(() => Object.hasOwn(config.value, 'dns'))
const dnsConfig = computed(() => asMap(config.value.dns))
const dnsDelete = ref(false)
watch(
  visible,
  (open) => {
    editorOpen.value = false
    checking.value = false
    editing.value = false
    discard.value = false
    dnsDelete.value = false
    pendingDelete.value = null
    drag.value = -1
    if (!open) return
    baseline.value = source.value
    draft.value = source.value
    error.value = ''
    section.value = 'rules'
    listName.value = ''
    query.value = ''
    page.value = 1
    highlight.value = -1
  },
  { immediate: true, flush: 'sync' },
)
const lists = computed(() => [
  { title: tr('main'), value: '' },
  ...Object.keys(asMap(config.value['sub-rules'])).map((value) => ({ title: value, value })),
])
const totalRules = computed(() => ruleLists(config.value).reduce((n, l) => n + l.rules.length, 0))
const path = computed<Path>(() =>
  section.value === 'dns'
    ? ['dns']
    : section.value === 'groups'
      ? ['proxy-groups']
      : listName.value
        ? ['sub-rules', listName.value]
        : ['rules'],
)
const items = computed(() => asList(getValue(config.value, path.value)))
const rows = computed(() =>
  items.value.map((v, index) => ({
    index,
    text: typeof v === 'string' ? v : JSON.stringify(v),
    rule: section.value === 'rules' && typeof v === 'string' ? parseRule(v) : undefined,
    group: section.value === 'groups' ? asMap(v) : undefined,
  })),
)
const filtered = computed(() => {
  const q = (query.value ?? '').trim().toLowerCase()
  return q ? rows.value.filter((r) => r.text.toLowerCase().includes(q)) : rows.value
})
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / 40)))
const pageRows = computed(() => filtered.value.slice((page.value - 1) * 40, page.value * 40))
watch(
  [section, listName, query],
  () => {
    page.value = 1
    highlight.value = -1
  },
  { flush: 'sync' },
)
watch(pages, (n) => {
  if (page.value > n) page.value = n
})
const findings = computed(() =>
  checking.value ? checkConfig(config.value, props.noDefault, props.supportAll) : [],
)
function message(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}
function mutate(op: (s: string) => string) {
  try {
    draft.value = op(draft.value)
    error.value = ''
  } catch (e) {
    error.value = message(e)
  }
}
function memberSummary(g: Mapping) {
  return (
    [
      g['include-all'] === true
        ? 'include-all'
        : g['include-all-proxies'] === true
          ? 'include-all-proxies'
          : '',
      g['include-all-providers'] === true ? 'include-all-providers' : '',
      ...strings(g.proxies),
      ...strings(g.use).map((x) => 'use: ' + x),
      typeof g.filter === 'string' ? 'filter: ' + g.filter : '',
    ]
      .filter(Boolean)
      .join(', ') || '—'
  )
}
function move(from: number, to: number) {
  mutate((s) => moveValue(s, path.value, from, to))
  highlight.value = to
}
function startDrag(e: DragEvent, i: number) {
  drag.value = i
  e.dataTransfer?.setData('text/plain', String(i))
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'
}
function drop(i: number) {
  if (drag.value >= 0 && drag.value !== i) move(drag.value, i)
  drag.value = -1
}
function duplicate(i: number) {
  mutate((s) => duplicateEntry(s, path.value, i, props.noDefault))
}
function remove() {
  const i = pendingDelete.value
  pendingDelete.value = null
  if (i !== null) mutate((s) => deleteValue(s, [...path.value, i]))
}
function saveYamlEditor(data: string) {
  if (!visible.value || !editorOpen.value) return
  if (data === draft.value) {
    editorOpen.value = false
    return
  }
  try {
    const next = readConfig(data)
    draft.value = data
    if (listName.value && !Object.hasOwn(asMap(next['sub-rules']), listName.value))
      listName.value = ''
    highlight.value = -1
    error.value = ''
    editorOpen.value = false
  } catch {
    push.error({
      message: i18n.global.t('failed') + ': ' + i18n.global.t('error.invalidData'),
      duration: 5000,
    })
  }
}
function requestClose(open: boolean) {
  if (open) return
  if (draft.value !== baseline.value) discard.value = true
  else visible.value = false
}
function apply() {
  if (stale.value || parseError.value) return
  let before: Mapping = {}
  try {
    before = readConfig(baseline.value)
  } catch {
    /* repaired malformed baseline */
  }
  const errors = newConfigErrors(before, config.value, props.noDefault, props.supportAll)
  if (errors.length) {
    error.value = tr('newConfigError') + tr(errors[0]!.term) + errors[0]!.detail
    return
  }
  source.value = draft.value
  baseline.value = draft.value
  visible.value = false
}
const adding = ref(false)
const rulePosition = ref('1')
const positionTouched = ref(false)
const editItems = computed(() => asList(getValue(config.value, editPath.value.slice(0, -1))))
const maxPosition = computed(() => editItems.value.length + (adding.value ? 1 : 0))
function changePosition(value: unknown) {
  rulePosition.value = String(value ?? '')
  positionTouched.value = true
  editError.value = ''
}
const advice = computed(() => {
  if (!editing.value || editSection.value !== 'rules') return
  return orderAdvice(
    editItems.value,
    adding.value ? -1 : editIndex.value,
    Number(rulePosition.value),
    rulePreview.value,
    config.value,
  )
})
const editIndex = ref(-1),
  editSection = ref<'rules' | 'groups' | 'dns'>('rules'),
  editPath = ref<Path>([]),
  editError = ref('')
const ruleDraft = ref<Rule | null>(null),
  originalRule = ref<Rule | null>(null),
  rawDraft = ref(''),
  originalName = ref<Value | undefined>(),
  groupDraft = ref<Mapping | null>(null)
const rulePreview = computed(() => {
  const r = ruleDraft.value,
    o = originalRule.value
  if (!r?.structured || !o || (!ruleChanged(r, o) && o.structured)) return rawDraft.value
  try {
    return formatRule(canonicalRule(r))
  } catch {
    // Display the current incomplete draft without inventing missing values.
    return [
      r.type.trim(),
      ...(r.type === 'MATCH' ? [] : [r.value.trim()]),
      r.target.trim(),
      ...r.options,
    ].join(',')
  }
})
function ruleChanged(r: Rule, o: Rule) {
  return (
    JSON.stringify([r.type, r.value, r.target, r.options]) !==
    JSON.stringify([o.type, o.value, o.target, o.options])
  )
}
const hasMatch = computed(() =>
  asList(getValue(config.value, editPath.value.slice(0, -1))).some(
    (v) => typeof v === 'string' && parseRule(v).type === 'MATCH',
  ),
)
const ruleTypesAvailable = computed(() =>
  typeChoices(config.value, ruleDraft.value?.type ?? '').filter(
    (type) => !adding.value || type !== 'MATCH' || !hasMatch.value,
  ),
)
const ruleTargetsAvailable = computed(() =>
  targetChoices(
    config.value,
    props.noDefault,
    ruleDraft.value?.type ?? '',
    ruleDraft.value?.target ?? '',
    editPath.value,
  ),
)
const ruleParamsAvailable = computed(() =>
  parameterChoices(
    ruleDraft.value?.type ?? '',
    ruleDraft.value?.options ?? [],
    config.value,
    ruleDraft.value?.value ?? '',
  ),
)
function selectRuleValue(value: string) {
  const r = ruleDraft.value
  if (r) {
    r.value = value
    r.options = normalizeOptions(r.type, r.options, config.value, value)
    editError.value = ''
  }
}
function selectRuleOptions(value: string[]) {
  const r = ruleDraft.value
  if (r) {
    r.options = normalizeOptions(r.type, value, config.value, r.value, r.options)
    editError.value = ''
  }
}
const logicalChildren = ref<Condition[]>([])
const isCompound = (type: string) => isLogical(type) || type === 'SUB-RULE'
function readChildren(r: Rule): Condition[] {
  if (r.type === 'SUB-RULE') {
    const c = parseCondition(r.value)
    return c ? [c] : []
  }
  return isLogical(r.type) ? (parseChildren(r.value) ?? []) : []
}
function setLogicalChildren(children: Condition[]) {
  logicalChildren.value = children
  if (ruleDraft.value) {
    ruleDraft.value.value =
      ruleDraft.value.type === 'SUB-RULE'
        ? children[0]
          ? formatCondition(children[0])
          : ''
        : formatChildren(children)
    editError.value = ''
  }
}
function selectRuleType(type: string) {
  const old = ruleDraft.value
  if (!old || type === old.type) return
  const next = changeRuleType(old, type, config.value, props.noDefault)
  if (type === 'SUB-RULE') {
    const c = old.type === 'MATCH' ? blankCondition() : logicalRuleCondition(old)
    next.value = formatCondition(c)
    next.options = []
    logicalChildren.value = [c]
  } else if (isLogical(type)) {
    next.value = toLogical(old, type)
    next.options = []
    logicalChildren.value = readChildren(next)
  } else if (isCompound(old.type)) {
    if (
      (logicalChildren.value.length > 1 || logicalChildren.value.some((c) => isLogical(c.type))) &&
      !confirm(tr('replaceCondition'))
    )
      return
    if (type !== 'MATCH') {
      const wrapped =
        old.type === 'SUB-RULE'
          ? { ...old, type: 'AND', value: formatChildren(logicalChildren.value) }
          : old
      Object.assign(next, fromLogical(wrapped, type))
    }
    logicalChildren.value = []
  }
  if (type === 'NETWORK' && !['tcp', 'udp'].includes(next.value.toLowerCase())) next.value = ''
  if (type === 'RULE-SET' && !Object.hasOwn(asMap(config.value['rule-providers']), next.value))
    next.value = ''
  next.options = normalizeOptions(type, next.options, config.value, next.value)
  if (type === 'SUB-RULE' && !safeSubTarget(config.value, editPath.value, next.target))
    next.target = ''
  ruleDraft.value = next
  if (adding.value && !positionTouched.value)
    rulePosition.value = String(ruleInsertIndex(editItems.value, next.type) + 1)
  editError.value = ''
}
const originalGroup = ref<Mapping | null>(null)
const removedTypeFields = computed(() => {
  const original = originalGroup.value,
    current = groupDraft.value
  if (!original || !current || original.type === current.type) return []
  return ['default-selected', 'tolerance', 'strategy', 'hash-key'].filter(
    (key) => Object.hasOwn(original, key) && !Object.hasOwn(current, key),
  )
})
const groupWarnings = computed(() =>
  groupDraft.value
    ? groupIssues(
        config.value,
        editIndex.value,
        groupDraft.value,
        props.noDefault,
        props.supportAll,
      ).filter((f) => tr(f.term) + f.detail !== editError.value)
    : [],
)
const groupPreview = computed(() =>
  groupDraft.value ? stringify([groupDraft.value], { lineWidth: 0 }).trimEnd() : '',
)
function updateGroup(group: Mapping) {
  groupDraft.value = group
  editError.value = ''
}
const dnsDraft = ref<Mapping | null>(null)
const dnsWarnings = computed(() =>
  dnsDraft.value
    ? dnsIssues(dnsDraft.value, config.value).filter(
        (f) => tr(f.term) + f.detail !== editError.value,
      )
    : [],
)
const dnsPreview = computed(() =>
  dnsDraft.value ? stringify({ dns: dnsDraft.value }, { lineWidth: 0 }).trimEnd() : '',
)
function updateDns(value: Mapping) {
  dnsDraft.value = value
  editError.value = ''
}
function openDns(create: boolean) {
  if (
    parseError.value ||
    stale.value ||
    create === hasDns.value ||
    (!create && !mapping(config.value.dns))
  )
    return
  adding.value = create
  editIndex.value = -1
  editSection.value = 'dns'
  editPath.value = ['dns']
  editError.value = ''
  groupDraft.value = null
  ruleDraft.value = null
  dnsDraft.value = cloneDns(create ? dnsDefault : dnsConfig.value)
  editing.value = true
}
function removeDns() {
  dnsDelete.value = false
  if (!stale.value) mutate((s) => deleteValue(s, ['dns']))
}
const miniText = ref(''),
  miniError = ref('')
let fromMini = false
const miniSource = computed(() =>
  editSection.value === 'rules'
    ? rulePreview.value
    : editSection.value === 'dns'
      ? dnsPreview.value
      : groupPreview.value,
)
watch(
  editing,
  (open) => {
    if (open) {
      miniError.value = ''
      miniText.value = miniSource.value
    } else {
      miniError.value = ''
      miniText.value = ''
    }
  },
  { flush: 'sync' },
)
watch(
  miniSource,
  (value) => {
    if (editing.value && !fromMini && !miniError.value) miniText.value = value
  },
  { flush: 'sync' },
)
function changeMiniText(event: Event) {
  const text = (event.target as HTMLTextAreaElement).value
  miniText.value = text
  fromMini = true
  try {
    if (editSection.value === 'dns') {
      updateDns(parseMiniDns(text))
    } else if (editSection.value === 'groups') {
      const parsed = parseMiniGroup(text)
      updateGroup(parsed)
    } else {
      const parsed = canonicalRule(parseMiniRule(text))
      // Preserve the restricted type list for new rules; legacy types remain
      // editable if they were present in the original rule.
      if (!typeChoices(config.value, originalRule.value?.type ?? '').includes(parsed.type))
        throw new Error('Unsupported rule type')
      if (adding.value && parsed.type === 'MATCH' && hasMatch.value)
        throw new Error('MATCH already exists')
      if (parsed.type === 'SUB-RULE' && !safeSubTarget(config.value, editPath.value, parsed.target))
        throw new Error('Invalid SUB-RULE target')
      if (
        !targetChoices(
          config.value,
          props.noDefault,
          parsed.type,
          adding.value ? '' : (originalRule.value?.target ?? ''),
          editPath.value,
        ).includes(parsed.target)
      )
        throw new Error('Invalid rule target')
      if (adding.value && !positionTouched.value && parsed.type !== ruleDraft.value?.type)
        rulePosition.value = String(ruleInsertIndex(editItems.value, parsed.type) + 1)
      ruleDraft.value = parsed
      logicalChildren.value = readChildren(parsed)
      editError.value = ''
    }
    miniError.value = ''
  } catch (e) {
    miniError.value = tr(
      e instanceof Error && e.message === 'full-editor' ? 'miniFullEditor' : 'invalidMiniYaml',
    )
  } finally {
    fromMini = false
  }
}
function finishMiniText() {
  if (!miniError.value && editSection.value === 'rules') miniText.value = miniSource.value
}
function restoreMiniText() {
  miniError.value = ''
  miniText.value = miniSource.value
  editError.value = ''
}

function openAdd() {
  if (section.value === 'dns') {
    openDns(true)
    return
  }
  if (parseError.value || stale.value) return
  const list = getValue(config.value, path.value)
  if (
    (list !== undefined && !Array.isArray(list)) ||
    (list === undefined && path.value.length !== 1)
  ) {
    error.value = tr('missingList')
    return
  }
  adding.value = true
  editIndex.value = -1
  editSection.value = section.value
  editPath.value = [...path.value, -1]
  editError.value = ''
  logicalChildren.value = []
  groupDraft.value = null
  originalGroup.value = null
  if (section.value === 'groups') {
    groupDraft.value = { name: '', type: 'select', proxies: [] }
    originalName.value = undefined
    rulePosition.value = String(asList(list).length + 1)
    positionTouched.value = false
    editing.value = true
    return
  }
  rawDraft.value = 'DOMAIN-SUFFIX,,'
  originalRule.value = {
    type: 'DOMAIN-SUFFIX',
    value: '',
    target: '',
    options: [],
    raw: rawDraft.value,
    structured: true,
  }
  ruleDraft.value = { ...originalRule.value, options: [] }
  positionTouched.value = false
  rulePosition.value = String(ruleInsertIndex(asList(list), 'DOMAIN-SUFFIX') + 1)
  editing.value = true
}
function openEdit(i: number) {
  adding.value = false
  positionTouched.value = false
  rulePosition.value = String(i + 1)
  const item = items.value[i]
  editIndex.value = i
  editSection.value = section.value
  editPath.value = [...path.value, i]
  editError.value = ''
  logicalChildren.value = []
  ruleDraft.value = null
  originalRule.value = null
  groupDraft.value = null
  originalGroup.value = null
  if (section.value === 'rules' && typeof item === 'string') {
    rawDraft.value = item
    originalRule.value = parseRule(item)
    ruleDraft.value = parseRule(item)
    logicalChildren.value = readChildren(ruleDraft.value)
  } else if (section.value === 'groups' && mapping(item)) {
    groupDraft.value = JSON.parse(JSON.stringify(item)) as Mapping
    originalGroup.value = JSON.parse(JSON.stringify(item)) as Mapping
    originalName.value = item.name
  } else {
    error.value = tr('unsafe')
    return
  }
  editing.value = true
}
function saveEdit() {
  if (miniError.value) return
  try {
    if (editSection.value === 'rules') {
      const position = Number(rulePosition.value)
      if (
        !/^\d+$/.test(rulePosition.value) ||
        !Number.isSafeInteger(position) ||
        position < 1 ||
        position > maxPosition.value
      )
        throw new Error(tr('invalidPosition') + maxPosition.value)
      let value = rawDraft.value
      if (ruleDraft.value?.structured && originalRule.value) {
        const o = originalRule.value
        if (adding.value || !o.structured || ruleChanged(ruleDraft.value, o)) {
          const r = canonicalRule(ruleDraft.value)
          if (adding.value) {
            if (r.type === 'MATCH' && hasMatch.value) throw new Error(tr('existingMatch'))
            if (
              !ruleTypesAvailable.value.includes(r.type) ||
              !targetChoices(config.value, props.noDefault, r.type, '', editPath.value).includes(
                r.target,
              )
            )
              throw new Error(tr('badRule'))
          }
          if (isCompound(r.type)) {
            const normalized = readChildren(r)
            if (
              !validConditions(r.type, normalized, 0, config.value) ||
              !allowedNestedTypes(normalized, config.value, readChildren(o))
            )
              throw new Error(tr('invalidCondition'))
            if (impossibleConditions(r.type, normalized)) throw new Error(tr('contradiction'))
            const roundTrip = readChildren(r)
            if (!roundTrip.length || formatChildren(roundTrip) !== formatChildren(normalized))
              throw new Error(tr('invalidCondition'))
            if (r.type === 'SUB-RULE' && !safeSubTarget(config.value, editPath.value, r.target))
              throw new Error(tr('badRule'))
          } else if (r.type !== 'MATCH' && !validLeaf(r.type, r.value, r.options, config.value))
            throw new Error(tr('invalidValue'))
          if (
            !targetChoices(
              config.value,
              props.noDefault,
              r.type,
              o.target,
              editPath.value,
            ).includes(r.target) ||
            /[,\r\n]/.test(r.target)
          )
            throw new Error(tr('badRule'))
          value = formatRule(r)
          const parsed = parseRule(value)
          if (
            !parsed.structured ||
            parsed.type !== r.type.trim() ||
            parsed.target !== r.target.trim() ||
            parsed.value !== (r.type === 'MATCH' ? '' : r.value.trim()) ||
            JSON.stringify(parsed.options) !== JSON.stringify(r.options)
          )
            throw new Error(tr('badRule'))
        }
      }
      if (value !== rawDraft.value || value !== originalRule.value?.raw) {
        const candidate = parseRule(value)
        if (
          candidate.type === 'SUB-RULE' &&
          !safeSubTarget(config.value, editPath.value, candidate.target)
        )
          throw new Error(tr('subCycle') + candidate.target)
        if (isCompound(candidate.type)) {
          const nodes = readChildren(candidate)
          if (!candidate.structured || !validConditions(candidate.type, nodes, 0, config.value))
            throw new Error(tr('invalidCondition'))
          if (impossibleConditions(candidate.type, nodes)) throw new Error(tr('contradiction'))
        }
      }
      if (adding.value) {
        const result = insertRule(draft.value, editPath.value.slice(0, -1), value, position)
        draft.value = result.source
        query.value = ''
        page.value = Math.floor(result.index / 40) + 1
        highlight.value = result.index
        void nextTick(() =>
          document
            .querySelector('.clash-visual tr[data-index="' + result.index + '"]')
            ?.scrollIntoView({ block: 'nearest' }),
        )
      } else {
        const changed = changeExisting(draft.value, editPath.value, value)
        const index = position - 1
        draft.value =
          index === editIndex.value
            ? changed
            : moveValue(changed, editPath.value.slice(0, -1), editIndex.value, index)
        if (index !== editIndex.value) {
          query.value = ''
          page.value = Math.floor(index / 40) + 1
          highlight.value = index
          void nextTick(() =>
            document
              .querySelector('.clash-visual tr[data-index="' + index + '"]')
              ?.scrollIntoView({ block: 'nearest' }),
          )
        }
      }
    } else if (editSection.value === 'dns' && dnsDraft.value) {
      if (adding.value || JSON.stringify(dnsDraft.value) !== JSON.stringify(dnsConfig.value)) {
        const old = adding.value ? [] : dnsIssues(dnsConfig.value, config.value)
        const invalid = dnsIssues(dnsDraft.value, config.value).find(
          (f) =>
            (f.level === 'error' || f.term === 'unknownParameter') &&
            !old.some((o) => o.term === f.term && o.detail === f.detail && o.level === f.level),
        )
        if (invalid) throw new Error(tr(invalid.term) + invalid.detail)
      }
      draft.value = saveDns(draft.value, dnsDraft.value)
    } else if (groupDraft.value) {
      const position = Number(rulePosition.value)
      if (
        !/^\d+$/.test(rulePosition.value) ||
        !Number.isSafeInteger(position) ||
        position < 1 ||
        position > maxPosition.value
      )
        throw new Error(tr('invalidPosition') + maxPosition.value)
      if (
        adding.value ||
        JSON.stringify(groupDraft.value) !== JSON.stringify(originalGroup.value)
      ) {
        const issues = groupIssues(
          config.value,
          editIndex.value,
          groupDraft.value,
          props.noDefault,
          props.supportAll,
        )
        const old = originalGroup.value
          ? groupIssues(
              config.value,
              editIndex.value,
              originalGroup.value,
              props.noDefault,
              props.supportAll,
            )
          : []
        const invalid = issues.find(
          (f) =>
            (f.level === 'error' || f.term === 'unknownParameter') &&
            !old.some((o) => o.term === f.term && o.detail === f.detail && o.level === f.level),
        )
        if (invalid) throw new Error(tr(invalid.term) + invalid.detail)
      }
      draft.value = saveGroup(draft.value, editIndex.value, position, groupDraft.value)
      if (adding.value || position !== editIndex.value + 1) {
        query.value = ''
        page.value = Math.floor((position - 1) / 40) + 1
        highlight.value = position - 1
        void nextTick(() =>
          document
            .querySelector('.clash-visual tr[data-index="' + (position - 1) + '"]')
            ?.scrollIntoView({ block: 'nearest' }),
        )
      }
    }
    editing.value = false
    adding.value = false
    error.value = ''
  } catch (e) {
    editError.value = message(e)
  }
}
function findingLabel(f: Finding) {
  const index = typeof f.path.at(-1) === 'number' ? Number(f.path.at(-1)) + 1 : undefined
  return (
    (f.path[0] === 'dns'
      ? 'DNS'
      : f.path[0] === 'proxy-groups'
        ? tr('groups')
        : f.path[0] === 'sub-rules'
          ? String(f.path[1])
          : tr('rules')) + (index === undefined ? '' : ' #' + index)
  )
}
async function jump(f: Finding) {
  checking.value = false
  section.value = f.path[0] === 'dns' ? 'dns' : f.path[0] === 'proxy-groups' ? 'groups' : 'rules'
  listName.value = f.path[0] === 'sub-rules' ? String(f.path[1]) : ''
  query.value = ''
  const index = f.path.at(-1)
  if (typeof index !== 'number') return
  page.value = Math.floor(index / 40) + 1
  highlight.value = index
  await nextTick()
  document
    .querySelector('.clash-visual tr[data-index="' + index + '"]')
    ?.scrollIntoView({ block: 'nearest' })
}
</script>
<style scoped>
.visual-title,
.visual-toolbar,
.visual-search,
.visual-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.visual-title {
  flex-wrap: nowrap;
}
.visual-body {
  min-width: 0;
}
.visual-count {
  margin-inline-start: 8px;
  opacity: 0.65;
  font-size: 12px;
}
.visual-search {
  margin-bottom: 12px;
}
.visual-search > :deep(.v-input) {
  flex: 1 1 190px;
  min-width: 0;
}
.visual-table {
  min-width: 0;
}
.visual-table :deep(th) {
  white-space: nowrap;
}
.visual-index-inner,
.visual-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  white-space: nowrap;
}
.visual-value,
.visual-target {
  overflow-wrap: anywhere;
  white-space: normal;
  min-width: 110px;
}
.visual-rule-type {
  font-size: 12px;
  white-space: nowrap;
}
.visual-index {
  width: 65px;
}
.visual-focus {
  background: rgba(var(--v-theme-primary), 0.12);
}
.visual-footer > span {
  flex: 1 1 240px;
}
.visual-edit {
  display: grid;
  grid-auto-rows: max-content;
  align-content: start;
  gap: 12px;
  min-width: 0;
}
.visual-edit > :deep(.v-alert) {
  min-width: 0;
  min-height: max-content;
  white-space: normal;
  overflow-wrap: anywhere;
}
.visual-wrap {
  white-space: normal !important;
  overflow-wrap: anywhere;
}
.visual-findings :deep(.v-list-item-subtitle) {
  opacity: 0.85;
}
@media (max-width: 600px) {
  .visual-table :deep(table) {
    min-width: 630px;
  }
  .visual-toolbar :deep(.v-tabs) {
    max-width: 100%;
  }
  .visual-body {
    padding: 10px !important;
  }
}
.visual-rule-preview {
  margin: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(var(--v-theme-on-surface), 0.035);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  min-width: 0;
}
.group-preview-section {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  padding: 12px;
  min-width: 0;
}
.group-preview-heading {
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  margin-bottom: 10px;
}
.mini-form-fields {
  display: grid;
  gap: 12px;
  min-width: 0;
}
.mini-form-paused {
  opacity: 0.6;
}
.mini-yaml-input {
  display: block;
  width: 100%;
  min-height: 66px;
  max-height: 300px;
  field-sizing: content;
  resize: vertical;
  box-sizing: border-box;
  color: rgb(var(--v-theme-on-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  outline: none;
  overflow: auto;
  tab-size: 2;
}
.mini-yaml-input:focus {
  border-color: rgb(var(--v-theme-primary));
}
.mini-yaml-input[aria-invalid='true'] {
  border-color: rgb(var(--v-theme-error));
}
.mini-yaml-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  color: rgb(var(--v-theme-error));
  font-size: 12px;
  margin-top: 8px;
}
</style>
