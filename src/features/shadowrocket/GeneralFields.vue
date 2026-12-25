<template>
  <div
    v-for="(keys, category) in generalFields"
    :key="category"
    class="mb-5"
  >
    <h3 class="text-subtitle-1 font-weight-medium mb-2">
      {{ tr(category) }}
    </h3>
    <v-row align="center">
      <v-col
        v-for="item in entries(keys)"
        :key="item.key + '-' + item.occurrence"
        cols="12"
        sm="6"
        md="4"
      >
        <div
          v-if="toggles.has(item.key) && (!item.line || /^(true|false)$/i.test(item.line.entry?.value ?? ''))"
          class="d-flex align-center"
        >
          <v-switch
            :model-value="item.line?.entry?.value.toLowerCase() === 'true'"
            :label="label(item.key)"
            :data-testid="'sr-field-' + item.key"
            density="compact"
            color="primary"
            hide-details
            @update:model-value="set(item, String($event === true))"
          />
          <v-btn
            v-if="item.line"
            icon="mdi-close"
            variant="text"
            size="x-small"
            :aria-label="$t('actions.del') + ' ' + label(item.key)"
            @click="set(item, null)"
          />
        </div>
        <v-select
          v-else-if="choices(item.key)"
          :label="label(item.key)"
          :items="choices(item.key)"
          :model-value="item.line?.entry?.value ?? null"
          clearable
          density="compact"
          hide-details
          @update:model-value="set(item, $event)"
        />
        <v-text-field
          v-else
          :label="label(item.key)"
          :model-value="editing[fieldId(item)] ?? item.line?.entry?.value ?? ''"
          :placeholder="item.key === 'update-url' ? updateURL : undefined"
          :data-testid="'sr-field-' + item.key"
          density="compact"
          hide-details
          dir="ltr"
          autocomplete="off"
          clearable
          @update:model-value="type(item, $event)"
          @blur="delete editing[fieldId(item)]"
        />
      </v-col>
    </v-row>
  </div>
</template>
<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  changeLine, formatEntry, generalFields, insertLines, removeLine, rows,
  toggles, udpKey, type Document, type Line,
} from './document'
import { useText, type Term } from './text'

const props = defineProps<{ doc: Document; updateURL: string }>()
const emit = defineEmits<{ change: [value: string] }>()
const tr = useText()
const general = computed(() => rows(props.doc, 'general'))
interface Field { key: string; occurrence: number; line?: Line }
const editing = ref<Record<string, string>>({})
function fieldId(item: Field) { return item.key + ':' + item.occurrence }
function type(item: Field, input: string | null) {
  editing.value[fieldId(item)] = input ?? ''
  set(item, input)
}
const labels: Record<string, Term> = {
  'dns-server': 'dnsPrimary', 'fallback-dns-server': 'dnsFallback', 'proxy-dns-server': 'dnsProxy',
  'dns-direct-system': 'dnsSystem', 'private-ip-answer': 'privateIp', 'skip-proxy': 'skipProxy',
  'tun-excluded-routes': 'excludedRoutes', 'bypass-system': 'bypassSystem', 'prefer-ipv6': 'preferIpv6',
  'icmp-auto-reply': 'icmpReply', 'udp-policy-not-supported-behaviour': 'udpFallback',
  'close-if-proxy-chain-missing': 'missingChain', 'update-url': 'updatesUrl',
}
function label(key: string) {
  if (key === 'ipv6') return 'IPv6'
  return labels[key] ? tr(labels[key]) : key
}

function entries(keys: string[]): Field[] {
  return keys.flatMap(key => {
    const matches = general.value.filter(l => l.entry?.key.toLowerCase() === key)
    return matches.length ? matches.map((line, occurrence) => ({ key, line, occurrence })) : [{ key, occurrence: 0 }]
  })
}

function choices(key: string) {
  if (key === udpKey) return ['DIRECT', 'REJECT']
}

function set({ key, line }: Field, input: string | null) {
  const value = input?.trim()
  const doc = props.doc
  if (!value) {
    if (line) emit('change', removeLine(doc, line.index))
    return
  }
  const body = formatEntry(line?.entry?.key ?? key, value, line)
  emit('change', line ? changeLine(doc, line.index, body) : insertLines(doc, 'General', [body]))
}
</script>
