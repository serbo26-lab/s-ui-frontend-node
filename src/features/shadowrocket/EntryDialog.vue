<template>
  <v-dialog
    model-value
    width="740"
    scrollable
    @update:model-value="emit('cancel')"
  >
    <v-card class="rounded-lg">
      <v-card-title class="text-wrap">
        {{ title }}
        <span
          v-if="line"
          class="text-medium-emphasis text-body-2"
        >{{ tr('line') }} {{ line.index + 1 }}</span>
      </v-card-title>
      <v-divider />
      <v-card-text class="entry-form">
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
        <template v-else-if="edit.mode === 'group'">
          <v-text-field
            v-model="name"
            :label="tr('name')"
            hide-details
          />
          <v-select
            v-model="groupType"
            :items="groupTypes"
            :label="$t('type')"
            hide-details
          />
          <v-combobox
            v-model="members"
            :items="choices"
            :return-object="false"
            :label="tr('members')"
            :hint="tr('proxy')"
            persistent-hint
            multiple
            chips
            closable-chips
          />
          <v-text-field
            v-model="options"
            dir="ltr"
            :label="tr('options')"
            :hint="$t('commaSeparated')"
            placeholder="policy-regex-filter=…, interval=600"
            persistent-hint
          />
        </template>
        <template v-else>
          <v-select
            v-model="type"
            data-testid="sr-kind"
            :items="ruleTypes"
            :label="$t('type')"
            hide-details
          />
          <v-text-field
            v-if="type !== 'FINAL'"
            v-model="value"
            dir="ltr"
            data-testid="sr-match"
            :label="type + ' · ' + $t('objects.value')"
            :placeholder="example"
            hide-details
          />
          <v-combobox
            v-model="target"
            :items="choices"
            :return-object="false"
            :label="tr('policy')"
            :hint="tr('proxy')"
            persistent-hint
            data-testid="sr-policy"
          />
          <v-checkbox
            v-if="ipTypes.includes(type)"
            v-model="noResolve"
            hide-details
            label="no-resolve"
          />
        </template>
        <v-select
          v-if="!line && edit.mode !== 'group' && positions.length"
          v-model="before"
          :items="positions"
          :label="tr('before')"
          clearable
          hide-details
        />
        <pre
          v-if="edit.mode !== 'bulk'"
          dir="ltr"
          class="pa-3 rounded bg-background"
        >{{ proposal.sample }}</pre>
        <v-alert
          v-for="(problem, i) of proposal.diagnostics.slice(0, 8)"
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
          @click="emit('cancel')"
        >
          {{ tr('cancel') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :disabled="proposal.diagnostics.some(problem => problem.error)"
          data-testid="sr-submit"
          @click="emit('submit', proposal.text)"
        >
          {{ $t('actions.apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { builtins, groupTypes, ipTypes, rows, ruleTypes, splitFields, type Document } from './document'
import { proposeBulk, proposeGroup, proposeRule, type Edit } from './edit'
import { useText } from './text'

const props = defineProps<{ doc: Document; edit: Edit }>()
const emit = defineEmits<{ submit: [text: string]; cancel: [] }>()
const tr = useText()
const { t } = useI18n()
const line = props.edit.index === undefined ? undefined : props.doc.lines[props.edit.index]
const title = computed(() => {
  if (props.edit.mode === 'bulk') return t('actions.addbulk')
  return t(line ? 'actions.edit' : 'actions.add') + ' · ' +
    (props.edit.mode === 'group' ? tr('groups') : t('objects.rule'))
})
const type = ref(line?.rule?.type ?? 'DOMAIN')
const value = ref(line?.rule?.value ?? '')
const target = ref(line?.rule?.target ?? 'PROXY')
const bulk = ref('')
const before = ref<number | null>(props.edit.before ?? null)
const name = ref(line?.group?.name ?? '')
const groupType = ref(line?.group?.type ?? 'select')
const members = ref([...(line?.group?.members ?? [])])
const options = ref(line?.group?.options.join(',') ?? '')
const noResolve = ref(line?.rule?.flags.includes('no-resolve') ?? false)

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
  const flags = type.value === line?.rule?.type ? [...line.rule.flags] : []
  if (!ipTypes.includes(type.value)) return flags
  if (!noResolve.value) return flags.filter(f => f !== 'no-resolve')
  return flags.includes('no-resolve') ? flags : [...flags, 'no-resolve']
}
const proposal = computed(() => {
  const edit = { ...props.edit, before: before.value ?? undefined }
  if (edit.mode === 'bulk') return proposeBulk(props.doc, edit, bulk.value)
  if (edit.mode === 'group') {
    const raw = options.value.trim()
    return proposeGroup(props.doc, edit, {
      name: name.value.trim(), type: groupType.value, members: members.value,
      options: raw ? (splitFields(raw) ?? [raw]).map(f => f.trim()) : [],
    })
  }
  return proposeRule(props.doc, edit, {
    type: type.value, value: type.value === 'FINAL' ? '' : value.value.trim(),
    target: target.value?.trim() ?? '', flags: modifiers(),
  })
})
</script>
<style scoped>
.entry-form {display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr)}
.entry-form pre {white-space: pre-wrap; overflow-wrap: anywhere}
.entry-form :deep(.v-chip) {max-width: 100%}
</style>
