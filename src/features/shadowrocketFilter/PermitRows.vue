<template>
  <div class="permit-rows">
    <v-table
      density="compact"
      class="border rounded"
    >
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
          v-for="({ rule, candidate }, index) in rows"
          :key="ruleId(rule)"
          :title="rule.source + ' · ' + rule.signature"
        >
          <td :data-field="headings[0]">
            <div>
              <bdi>{{ source(rule.source, candidate?.personalId) }}</bdi>
              <div
                v-if="rule.source.startsWith('personal.')"
                class="text-caption"
              >
                <bdi>{{ rule.source.slice(9, 17) }}</bdi>
              </div>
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
          <td :data-field="headings[headings.length - 1]">
            <span
              v-if="candidate && approved.has(ruleId(rule))"
              :data-testid="'sr-filter-listed-' + index"
            >
              <v-icon
                size="small"
                icon="mdi-check"
              />
              {{ t('srFilter.added') }}
            </span>
            <v-btn
              v-else-if="candidate"
              size="small"
              variant="tonal"
              color="primary"
              :data-testid="'sr-filter-add-' + index"
              :disabled="disabled"
              :aria-label="t('srFilter.add') + ' · ' + rule.endpoint + ' · ' + role(rule)"
              @click="$emit('add', rule)"
            >
              {{ t('srFilter.add') }}
            </v-btn>
            <v-btn
              v-else
              size="small"
              variant="text"
              :data-testid="'sr-filter-remove-' + index"
              :disabled="disabled"
              :aria-label="t('srFilter.remove') + ' · ' + rule.endpoint + ' · ' + role(rule)"
              @click="$emit('remove', rule)"
            >
              {{ t('srFilter.remove') }}
            </v-btn>
          </td>
        </tr>
      </tbody>
    </v-table>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLabels } from './labels'
import { ruleId, type Candidate, type Permit } from './policy'

const props = defineProps<{
  allow: Permit[]
  rows: { rule: Permit; candidate?: Candidate }[]
  preview: boolean
  disabled?: boolean
}>()
defineEmits<{ add: [Permit]; remove: [Permit] }>()
const { source, tls, role, reason } = useLabels()
const { t } = useI18n()
const approved = computed(() => new Set(props.allow.map(ruleId)))
const headings = computed(() => [
  t('srFilter.source'), t('srFilter.protocol') + ' · ' + t('srFilter.transport'), 'TLS', t('srFilter.role'),
  ...(props.preview ? [t('srFilter.result'), t('srFilter.approvals')] : [t('actions.action')]),
])
</script>

<style scoped>
.permit-rows { container-type: inline-size; }
.permit-rows :deep(table) { table-layout: fixed; }
th:first-child { width: 30%; }
th:last-child { width: 20%; }
th:nth-child(1):nth-last-child(6) { width: 26%; }
th:nth-child(2):nth-last-child(5) { width: 18%; }
th:nth-child(3):nth-last-child(4) { width: 10%; }
th:nth-child(4):nth-last-child(3) { width: 12%; }
th:nth-child(5):nth-last-child(2),
th:nth-child(6) { width: 17%; }
.permit-rows :deep(td),
.permit-rows :deep(th) { overflow-wrap: anywhere; padding-inline: 8px; }
.permit-rows :deep(td) { padding-block: 4px; }
td [dir="ltr"] { text-align: match-parent; }
td :deep(.v-btn) { max-width: 100%; white-space: normal; height: auto; min-height: 32px; }
td :deep(.v-btn__content) { white-space: normal; overflow-wrap: anywhere; }

@container (width < 620px) {
  .permit-rows :deep(table), tbody, tr { display: block; }
  thead { position: absolute; clip-path: inset(50%); }
  .permit-rows :deep(tbody td) {
    display: grid;
    grid-template-columns: minmax(0, 36%) minmax(0, 1fr);
    gap: 8px;
    align-items: baseline;
    height: auto;
    border-bottom: 0;
  }
  td::before { content: attr(data-field); font-weight: 500; }
  tbody tr:not(:last-child) { border-bottom: thin solid rgba(var(--v-border-color), var(--v-border-opacity)); }
  tbody tr { padding-block: 4px; }
  td :deep(.v-btn) { justify-self: start; }
}
</style>
