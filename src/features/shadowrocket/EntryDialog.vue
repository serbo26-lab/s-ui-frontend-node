<template>
  <v-dialog
    model-value
    width="760"
    scrollable
    @update:model-value="emit('cancel')"
  >
    <v-card class="rounded-lg">
      <v-card-title class="text-wrap">
        {{ title }}
      </v-card-title>
      <v-divider />
      <v-card-text class="entry-form">
        <v-text-field
          v-if="edit.mode !== 'bulk'"
          :model-value="positionText"
          :label="nativeText('position')"
          type="number"
          min="1"
          :max="maxPosition"
          step="1"
          data-testid="sr-position"
          density="compact"
          hide-details="auto"
          :error-messages="badPosition ? tr('badPosition') : undefined"
          @update:model-value="positionText = $event; positionTouched = true"
        />
        <v-textarea
          v-if="edit.mode === 'bulk'"
          v-model="bulk"
          dir="ltr"
          data-testid="sr-bulk"
          rows="8"
          :label="$t('pages.rules')"
          persistent-hint
          :hint="tr('ruleList')"
        />
        <div
          v-else
          class="entry-fields"
          :inert="!!miniError"
          :class="{ 'opacity-50': miniError }"
        >
          <template v-if="edit.mode === 'group'">
            <v-text-field
              v-model="name"
              data-testid="sr-group-name"
              :label="tr('name')"
              density="compact"
              hide-details
            />
            <v-select
              v-model="groupType"
              :items="groupTypes"
              :label="$t('type')"
              density="compact"
              hide-details
            />
            <v-combobox
              v-model="members"
              :items="choices"
              :return-object="false"
              :label="tr('members')"
              density="compact"
              hide-details
              multiple
              chips
              closable-chips
            />
            <GroupOptions
              v-model="options"
              :group-type="groupType"
            />
          </template>
          <template v-else>
            <v-select
              v-model="type"
              data-testid="sr-kind"
              :items="ruleTypes"
              :label="$t('type')"
              density="compact"
              hide-details
            />
            <v-text-field
              v-if="type !== 'FINAL'"
              v-model="value"
              dir="ltr"
              data-testid="sr-match"
              :label="nativeText('condition')"
              :placeholder="example"
              density="compact"
              hide-details
            />
            <v-combobox
              v-model="target"
              :items="choices"
              :return-object="false"
              :label="nativeText('target')"
              density="compact"
              hide-details
              data-testid="sr-policy"
            />
            <v-checkbox
              v-if="ipTypes.includes(type)"
              v-model="noResolve"
              density="compact"
              hide-details
              :label="tr('noResolve')"
            />
          </template>
        </div>
        <v-select
          v-if="edit.mode === 'bulk' && positions.length"
          v-model="before"
          :items="positions"
          :label="tr('before')"
          clearable
          density="compact"
          hide-details
        />
        <MiniConfigEditor
          v-if="edit.mode !== 'bulk'"
          label=".conf"
          :model-value="miniText"
          :error="miniError ? tr(miniError) : undefined"
          :restore-label="tr('restoreFields')"
          test-id="sr-mini-conf"
          restore-test-id="sr-restore-mini"
          @update:model-value="changeMiniText"
          @restore="restoreMiniText"
        />
        <v-alert
          v-for="(problem, i) of visibleDiagnostics"
          :key="i"
          variant="tonal"
          density="compact"
          :type="problem.error ? 'error' : 'warning'"
        >
          <template v-if="edit.mode === 'bulk'">
            {{ tr('line') }} {{ problem.index + 1 }} ·
          </template>
          {{ tr(problem.code) }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          data-testid="sr-entry-cancel"
          @click="emit('cancel')"
        >
          {{ tr('cancel') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="!!miniError || badPosition || proposal.diagnostics.some(problem => problem.error)"
          data-testid="sr-submit"
          @click="submit"
        >
          {{ $t('actions.apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { builtins, formatGroup, formatRule, groupTypes, ipTypes, parseDocument, rows, ruleTypes, splitFields, type Document, type Line } from './document'
import { proposeBulk, proposeGroup, proposeRule, type Edit } from './edit'
import { useText, type Term } from './text'
import MiniConfigEditor from '@/components/MiniConfigEditor.vue'
import { useVisualText } from '@/features/clashVisual/text'
import GroupOptions from './GroupOptions.vue'

const props = defineProps<{ doc: Document; edit: Edit }>()
const emit = defineEmits<{ submit: [text: string]; cancel: [] }>()
const tr = useText()
const nativeText = useVisualText()
const { t } = useI18n()
const line = props.edit.index === undefined ? undefined : props.doc.lines[props.edit.index]
const title = computed(() => {
  if (props.edit.mode === 'bulk') return t('actions.addbulk')
  if (line) {
    const kind = props.edit.mode === 'group' ? 'proxy group' : 'rule'
    return nativeText('edit') + ' #' + (rows(props.doc, kind).findIndex(l => l.index === line.index) + 1)
  }
  return nativeText(props.edit.mode === 'group' ? 'addGroup' : 'addRule')
})
const type = ref(line?.rule?.type ?? 'DOMAIN')
const value = ref(line?.rule?.value ?? '')
const target = ref(line?.rule?.target ?? 'PROXY')
const bulk = ref('')
const before = ref<number | null>(props.edit.before ?? null)
const sectionRows = rows(props.doc, props.edit.mode === 'group' ? 'proxy group' : 'rule')
function defaultPosition(ruleType: string) {
  const index = props.edit.index ?? props.edit.before ??
    (props.edit.mode === 'rule' && ruleType !== 'FINAL' ? sectionRows.find(row => row.rule?.type === 'FINAL')?.index : undefined)
  const position = sectionRows.findIndex(row => row.index === index)
  return position < 0 ? sectionRows.length + 1 : position + 1
}
const maxPosition = sectionRows.length + (line ? 0 : 1)
const positionText = ref(String(defaultPosition(type.value)))
let positionTouched = props.edit.before !== undefined || !!line
const badPosition = computed(() => props.edit.mode !== 'bulk' && (!/^\d+$/.test(positionText.value) ||
  Number(positionText.value) < 1 || Number(positionText.value) > maxPosition))
const name = ref(line?.group?.name ?? '')
const groupType = ref(line?.group?.type ?? 'select')
const members = ref([...(line?.group?.members ?? [])])
const options = ref(line?.group?.options.join(',') ?? '')
const noResolve = ref(line?.rule?.flags.includes('no-resolve') ?? false)
const flags = ref([...(line?.rule?.flags ?? [])])
const flagsType = ref(line?.rule?.type ?? type.value)
const template = ref<Line | undefined>(line)
const rawSample = ref<string>()
const invalidSample = ref<string>()
const miniError = ref<Term>()
let fromMini = false
watch(type, next => {
  if (fromMini) return
  if (!positionTouched && props.edit.mode === 'rule') positionText.value = String(defaultPosition(next))
  flags.value = []
  flagsType.value = next
  noResolve.value = false
}, { flush: 'sync' })
watch([type, value, target, noResolve, name, groupType, members, options], () => {
  if (!fromMini) rawSample.value = undefined
}, { flush: 'sync', deep: true })

const positions = computed(() => rows(props.doc, 'rule').map(l => ({
  title: (l.index + 1) + ' · ' + l.content.slice(0, 85), value: l.index,
})))
const choices = computed(() => {
  const policies = builtins.map(title => ({ title, value: title, props: { subtitle: t('actions.action') } }))
  for (const section of ['proxy group', 'proxy']) {
    for (const row of rows(props.doc, section)) {
      if (!row.entry || row === line) continue
      const title = row.entry.key
      policies.push({ title, value: title, props: { subtitle: section === 'proxy' ? '[Proxy]' : tr('groups') } })
    }
  }
  return policies
})
const examples: Record<string, string> = {
  DOMAIN: 'www.example.test', 'DOMAIN-SUFFIX': 'example.test', 'DOMAIN-WILDCARD': '*.example.test',
  'IP-CIDR': '2001:db8::/32', GEOIP: 'DE', 'DST-PORT': '443', 'IP-ASN': '64500',
  'RULE-SET': 'https://rules.invalid/set', 'DOMAIN-SET': 'https://rules.invalid/domains',
  AND: '((PROTOCOL,UDP),(DST-PORT,443))', OR: '((DST-PORT,443),(DST-PORT,80))',
  NOT: '((DOMAIN,example.test))',
}
const example = computed(() => examples[type.value])

function modifiers() {
  const current = type.value === flagsType.value ? [...flags.value] : []
  if (!ipTypes.includes(type.value)) return current
  if (!noResolve.value) return current.filter(f => f !== 'no-resolve')
  return current.includes('no-resolve') ? current : [...current, 'no-resolve']
}
const groupValue = computed(() => {
  const raw = options.value.trim()
  return {
    name: name.value.trim(), type: groupType.value, members: members.value,
    options: raw ? (splitFields(raw) ?? [raw]).map(f => f.trim()) : [],
  }
})
const ruleValue = computed(() => ({
  type: type.value, value: type.value === 'FINAL' ? '' : value.value.trim(),
  target: target.value?.trim() ?? '', flags: modifiers(),
}))
const proposal = computed(() => {
  const edit = { ...props.edit, before: before.value ?? undefined,
    position: props.edit.mode === 'bulk' ? undefined : Number(positionText.value) - 1 }
  if (edit.mode === 'bulk') return proposeBulk(props.doc, edit, bulk.value)
  if (edit.mode === 'group') {
    return proposeGroup(props.doc, edit, groupValue.value,
      rawSample.value ?? formatGroup(groupValue.value, template.value))
  }
  return proposeRule(props.doc, edit, ruleValue.value,
    rawSample.value ?? formatRule(ruleValue.value, template.value))
})
const miniText = computed(() => invalidSample.value ?? proposal.value.sample)
const visibleDiagnostics = computed(() => proposal.value.diagnostics.filter(problem =>
  !miniError.value && !badPosition.value && (problem.error || !['unresolved', 'modifier'].includes(problem.code)),
).slice(0, 8))

function changeMiniText(text: string) {
  const group = props.edit.mode === 'group'
  const header = group ? '[Proxy Group]' : '[Rule]'
  const parsed = /[\r\n]/.test(text) ? undefined : parseDocument(header + '\n' + text).lines[1]
  if (!parsed || (group ? !parsed.group : !parsed.rule)) {
    invalidSample.value = text
    miniError.value = group ? 'badGroup' : 'badRule'
    return
  }
  fromMini = true
  try {
    if (parsed.group) {
      name.value = parsed.group.name
      groupType.value = parsed.group.type
      members.value = [...parsed.group.members]
      options.value = parsed.group.options.join(',')
    } else if (parsed.rule) {
      type.value = parsed.rule.type
      value.value = parsed.rule.value
      target.value = parsed.rule.target
      flags.value = [...parsed.rule.flags]
      flagsType.value = parsed.rule.type
      noResolve.value = parsed.rule.flags.includes('no-resolve')
      if (!positionTouched) positionText.value = String(defaultPosition(type.value))
    }
    template.value = parsed
    rawSample.value = text
    restoreMiniText()
  } finally {
    fromMini = false
  }
}
function restoreMiniText() {
  invalidSample.value = undefined
  miniError.value = undefined
}
function submit() {
  if (!miniError.value && !badPosition.value && !proposal.value.diagnostics.some(problem => problem.error)) emit('submit', proposal.value.text)
}
</script>
<style scoped>
.entry-form {display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr)}
.entry-fields {display:grid; gap:12px; grid-template-columns:minmax(0,1fr)}
.entry-form :deep(.v-chip) {max-width: 100%}
</style>
