<template>
  <v-btn
    color="primary"
    :disabled="disabled"
    :loading="loading"
    @click="review"
  >
    {{ $t('backupCompatibility.export') }}
  </v-btn>
  <v-dialog
    v-model="visible"
    width="90%"
    max-width="800"
    scrollable
  >
    <v-card class="rounded-lg">
      <v-card-title>{{ $t('backupCompatibility.title', { version: report?.version }) }}</v-card-title>
      <v-divider />
      <v-card-text>
        <template v-if="report">
          <template
            v-for="section in sections"
            :key="section.key"
          >
            <template v-if="report[section.key].length">
              <v-alert
                class="mb-3"
                :type="section.type"
                variant="tonal"
                density="compact"
                :text="$t(`backupCompatibility.${section.key}`)"
              />
              <v-table class="mb-4">
                <tbody>
                  <tr
                    v-for="(issue, index) in report[section.key]"
                    :key="index"
                  >
                    <td>{{ $t(`backupCompatibility.codes.${issue.code}`) }}</td>
                    <td>{{ issueLocation(issue) }}</td>
                    <td>{{ issue.count ?? '' }}</td>
                  </tr>
                </tbody>
              </v-table>
            </template>
          </template>
        </template>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          :disabled="loading"
          @click="visible = false"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          :disabled="!report || report.errors.length > 0"
          :loading="loading"
          @click="download"
        >
          {{ $t('main.backup.backup') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { push } from 'notivue'
import api from '@/plugins/api'
import HttpUtils, { type Msg } from '@/plugins/httputil'
import { i18n } from '@/locales'
import type { CompatibilityIssue, CompatibilityReport } from '../types'

const props = defineProps<{ exclude: string[]; disabled: boolean }>()
const report = ref<CompatibilityReport>()
const visible = ref(false)
const loading = ref(false)
let reviewedExclude = ''
const sections = [
  { key: 'errors', type: 'error' },
  { key: 'omitted', type: 'warning' },
  { key: 'warnings', type: 'info' },
] as const

function issueLocation(issue: CompatibilityIssue): string {
  const table = issue.table ? i18n.global.t(`backupCompatibility.tables.${issue.table}`) : ''
  let field = issue.field
  if (issue.table === 'clients' && field === 'node_access_without_enabled_local_inbound') {
    field = i18n.global.t(issue.id ? 'backupCompatibility.lostNodeAccess' : 'backupCompatibility.additionalClients')
  }
  return [table, issue.id ? `#${issue.id}` : '', field].filter(Boolean).join(' ')
}

async function review() {
  loading.value = true
  try {
    reviewedExclude = props.exclude.join(',')
    const response = await HttpUtils.get<CompatibilityReport>('api/getdb', { format: 'sui-report', exclude: reviewedExclude })
    if (response.success && response.obj) {
      report.value = response.obj
      visible.value = true
    }
  } finally {
    loading.value = false
  }
}

async function download() {
  if (!report.value || report.value.errors.length) return
  loading.value = true
  try {
    const response = await api.get<Blob>('api/getdb', {
      params: { format: 'sui', exclude: reviewedExclude, confirm: report.value.confirmation },
      responseType: 'blob',
    })
    if (String(response.headers['content-type'] ?? '').includes('application/json')) {
      const result = JSON.parse(await response.data.text()) as Msg<CompatibilityReport>
      if (result.success && result.obj) report.value = result.obj
      push.error({ message: i18n.global.t(result.success ? 'backupCompatibility.changed' : 'backupCompatibility.failed') })
      return
    }
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = 's-ui-compatible.db'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    visible.value = false
  } catch {
    push.error({ message: i18n.global.t('backupCompatibility.failed') })
  } finally {
    loading.value = false
  }
}
</script>
