<template>
  <div class="permit-rows">
    <table class="text-body-2">
      <thead>
        <tr>
          <th
            v-for="name in headings"
            :key="name"
            scope="col"
          >
            {{ name }}
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="({ rule, candidate, index }) in rows"
          :key="index"
        >
          <td :data-field="headings[0]">
            <div>
              <bdi>{{ source(rule.source) }}</bdi>
              <div dir="ltr">
                {{ rule.endpoint }}
              </div>
              <div
                v-if="candidate?.sni"
                dir="ltr"
                class="text-caption"
              >
                SNI · {{ candidate.sni }}
              </div>
              <code
                class="text-caption text-medium-emphasis"
                dir="ltr"
              >{{ rule.signature.slice(0, 12) }}</code>
            </div>
          </td>
          <td :data-field="headings[1]">
            <bdi dir="ltr">{{ rule.protocol.toUpperCase() }} · {{ rule.transport.toUpperCase() }}</bdi>
          </td>
          <td :data-field="headings[2]">
            {{ tls(rule.tls) }}
          </td>
          <td :data-field="headings[3]">
            <bdi>{{ role(rule) }}</bdi>
          </td>
          <td
            v-if="candidate"
            :data-field="headings[4]"
          >
            <span :class="candidate.allowed ? 'text-success' : 'text-medium-emphasis'">
              {{ candidate.allowed ? t('srFilter.allowed') : reason(candidate.reason || 'filter.denied') }}
            </span>
          </td>
          <td :data-field="t('actions.action')">
            <v-btn
              v-if="candidate"
              size="small"
              variant="tonal"
              color="primary"
              :data-testid="'sr-filter-add-' + index"
              :disabled="disabled || approved.has(ruleId(rule))"
              :aria-label="t('actions.add') + ' · ' + rule.endpoint + ' · ' + role(rule)"
              @click="$emit('add', rule)"
            >
              {{ approved.has(ruleId(rule)) ? t('srFilter.added') : t('actions.add') }}
            </v-btn>
            <v-btn
              v-else
              size="small"
              variant="text"
              :data-testid="'sr-filter-remove-' + index"
              :disabled="disabled"
              :aria-label="t('actions.del') + ' · ' + rule.endpoint + ' · ' + role(rule)"
              @click="$emit('remove', rule)"
            >
              {{ t('actions.del') }}
            </v-btn>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLabels } from './labels'
import { ruleId, type Candidate, type Permit } from './policy'

const props = defineProps<{
  allow: Permit[]
  candidates?: Candidate[]
  disabled?: boolean
}>()
defineEmits<{ add: [Permit]; remove: [Permit] }>()
const { source, tls, role, reason } = useLabels()
const { t } = useI18n()
const approved = computed(() => new Set(props.allow.map(ruleId)))
const rows = computed<{ rule: Permit; candidate?: Candidate; index: number }[]>(() =>
  props.candidates?.map((candidate, index) => ({ rule: candidate.rule, candidate, index })) ??
  props.allow.map((rule, index) => ({ rule, index })))
const headings = computed(() => [
  t('srFilter.source'), t('srFilter.protocol') + ' · ' + t('srFilter.transport'), 'TLS', t('srFilter.role'),
  ...(props.candidates ? [t('srFilter.result')] : []), t('actions.action'),
])
</script>

<style scoped>
.permit-rows {
  container-type: inline-size;
  max-height: 26rem;
  overflow: auto;
  border: thin solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 6px;
}
table { border-collapse: collapse; width: 100%; }
td, th { text-align: start; padding: 10px 12px; }
th { position: sticky; top: 0; z-index: 1; background: rgb(var(--v-theme-surface)); }
tr { border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity)); }
tbody tr:last-child { border-bottom: 0; }
td { overflow-wrap: anywhere; }
td [dir="ltr"] { text-align: match-parent; }

@container (width < 760px) {
  table, tbody, tr { display: block; }
  thead { position: absolute; clip-path: inset(50%); }
  td {
    display: flex;
    align-items: baseline;
    gap: 12px;
    justify-content: space-between;
    padding: 5px 12px;
  }
  td::before { content: attr(data-field); font-weight: 500; flex: 0 0 35%; }
  tr { padding-block: 8px; }
}
</style>
