<template>
  <v-dialog
    transition="dialog-bottom-transition"
    width="800"
  >
    <v-card class="rounded-lg">
      <v-card-title class="d-flex align-center">
        {{ $t('actions.' + title) + " " + $t('objects.dnsrule') }}
        <v-spacer />
        <DocLink section="dnsRule" />
      </v-card-title>
      <v-divider />
      <v-card-text
        :key="formKey"
        style="padding: 0 16px;"
      >
        <RuleConditionsEditor
          v-slot="{ index: row }"
          v-model:name="ruleName"
          v-model:logical="logical"
          :count="ruleData.rules.length"
          @add="ruleData.rules.push(<dnsRule>{})"
          @remove="ruleData.rules.splice($event, 1)"
        >
          <RuleOptions
            :rule="ruleData.rules[row]"
            :clients="clients"
            :in-tags="inTags"
            :rule-sets="ruleSets"
          />
        </RuleConditionsEditor>
        <v-row>
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-select
              v-model="ruleData.action"
              :items="actions"
              :label="$t('dns.rule.action.title')"
              hide-details
            />
          </v-col>
          <v-col
            v-if="logical"
            cols="12"
            sm="6"
            md="4"
          >
            <v-combobox
              v-model="ruleData.mode"
              :items="['and', 'or']"
              :label="$t('rule.mode')"
              hide-details
            />
          </v-col>
          <v-col
            cols="12"
            sm="6"
            md="4"
          >
            <v-switch
              v-model="ruleData.invert"
              color="primary"
              :label="$t('rule.invert')"
              hide-details
            />
          </v-col>
        </v-row>
        <v-card
          v-if="['route', 'route-options'].includes(ruleData.action ?? '')"
          :subtitle="$t('dns.rule.action.route')"
        >
          <v-row v-if="ruleData.action == 'route'">
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.server"
                :items="serverTags"
                :label="$t('dns.server')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="shown(ruleData, 'strategy')"
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.strategy"
                :items="strategies"
                :label="$t('rule.strategy')"
                clearable
                hide-details
                @click:clear="ruleData.strategy = undefined"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col
              v-if="ruleData.action != 'route' || shown(ruleData, 'disable_cache')"
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.disable_cache"
                :label="$t('dns.disableCache')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.action != 'route' || shown(ruleData, 'rewrite_ttl')"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model.number="ruleData.rewrite_ttl"
                type="number"
                min="0"
                :label="$t('dns.rule.action.rewriteTtl')"
                hide-details
              />
            </v-col>
            <v-col
              v-if="ruleData.action != 'route' || shown(ruleData, 'client_subnet')"
              cols="12"
              sm="6"
              md="4"
            >
              <v-text-field
                v-model="ruleData.client_subnet"
                :label="$t('dns.rule.action.clientSubnet')"
                hide-details
              />
            </v-col>
          </v-row>
          <v-card-actions v-if="ruleData.action == 'route'">
            <v-spacer />
            <OptionsMenu
              :label="$t('dns.rule.action.routeOptions')"
              :options="routeMenu"
            />
          </v-card-actions>
        </v-card>
        <v-card
          v-if="ruleData.action == 'reject'"
          :subtitle="$t('dns.rule.action.reject')"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.method"
                :items="[{ title: 'Default', value: 'default' },{ title: 'Drop', value: 'drop'}]"
                :label="$t('rule.method')"
                clearable
                hide-details
                @click:clear="delete ruleData.method"
              />
            </v-col>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-switch
                v-model="ruleData.no_drop"
                :label="$t('rule.noDrop')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-card>
        <v-card
          v-if="ruleData.action == 'predefined'"
          :subtitle="$t('dns.rule.action.predefined')"
        >
          <v-row>
            <v-col
              cols="12"
              sm="6"
              md="4"
            >
              <v-select
                v-model="ruleData.rcode"
                :items="predefinedRcode"
                :label="$t('dns.rule.action.rcode')"
                clearable
                hide-details
                @click:clear="delete ruleData.rcode"
              />
            </v-col>
          </v-row>
          <v-row v-if="ruleData.rcode == 'NOERROR'">
            <v-col
              cols="12"
              sm="8"
            >
              <v-text-field
                v-model="answer"
                :label="$t('dns.rule.action.answer') + ' ' + $t('commaSeparated')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="8"
            >
              <v-text-field
                v-model="ns"
                :label="$t('dns.rule.action.ns') + ' ' + $t('commaSeparated')"
                hide-details
              />
            </v-col>
            <v-col
              cols="12"
              sm="8"
            >
              <v-text-field
                v-model="extra"
                :label="$t('dns.rule.action.extra') + ' ' + $t('commaSeparated')"
                hide-details
              />
            </v-col>
          </v-row>
        </v-card>
      </v-card-text>
      <v-card-actions>
        <JsonEdit
          :source="buildRule"
          @apply="applyJson"
        />
        <v-spacer />
        <v-btn
          color="primary"
          variant="outlined"
          @click="closeModal"
        >
          {{ $t('actions.close') }}
        </v-btn>
        <v-btn
          color="primary"
          variant="tonal"
          :loading="saving"
          @click="saveChanges"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script lang="ts">
import { PropType } from 'vue'
import { dnsRule, actionDnsRuleKeys } from '@/types/dns'


import { ruleEditorProps } from './ruleEditor'
import RuleConditionsEditor from '@/components/RuleConditionsEditor.vue'
import RuleOptions from '@/components/DnsRule.vue'
import JsonEdit from '@/components/JsonEdit.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import { FormOption, fieldOption, shown } from '@/plugins/formOptions'
import DocLink from '@/components/DocLink.vue'
import { dnsOptions, hiddenOptions, readRule, rejectOptions } from '@/plugins/ruleOptions'
import { i18n } from '@/locales'

// The form assembles a rule field by field and also addresses fields by key
// name at runtime, so it carries an index signature alongside what it reads.
interface DnsRuleFields {
  type?: string
  mode?: string
  rules?: dnsRule[]
  invert?: boolean
  action?: string
  server?: string
  strategy?: string
  disable_cache?: boolean
  rewrite_ttl?: number
  client_subnet?: string
  method?: string
  no_drop?: boolean
  rcode?: string
  answer?: string[]
  ns?: string[]
  extra?: string[]
  [key: string]: unknown
}

// `action` and `invert` stay optional: when an existing simple rule is
// loaded they are copied in field by field, so they are absent for a moment.
type DnsRuleDraft = DnsRuleFields & { type: string, mode: string, rules: dnsRule[] }

// What the form has an input for, by action.
const inputs: Record<string, string[]> = {
  'route': ['server', 'strategy', 'disable_cache', 'rewrite_ttl', 'client_subnet'],
  'route-options': ['disable_cache', 'rewrite_ttl', 'client_subnet'],
  'reject': ['method', 'no_drop'],
  'predefined': ['rcode', 'answer', 'ns', 'extra'],
}

export default {
  components: { DocLink, RuleConditionsEditor, JsonEdit, OptionsMenu, RuleOptions },
  props: {
    ...ruleEditorProps,
    serverTags: { type: Array as PropType<string[]>, default: () => [] },
    ruleSets: { type: Array as PropType<string[]>, default: () => [] },
  },
  emits: ['close', 'save'],
  data() {
    return {
      title: 'add',
      // Goes up when the JSON editor replaces the rule, see Inbound.vue
      formKey: 0,
      ruleName: '',
      // the rule as it was opened
      stored: <Record<string, unknown>>{},
      ruleData: <DnsRuleDraft>{
        type: 'logical',
        mode: 'and',
        rules: <dnsRule[]>[{}],
        invert: false,
        action: 'route',
        server: 'local',
      },
      actions: [
        { title: i18n.global.t('dns.rule.action.route'), value: 'route'},
        { title: i18n.global.t('dns.rule.action.routeOptions'), value: 'route-options'},
        { title: i18n.global.t('dns.rule.action.reject'), value: 'reject'},
        { title: i18n.global.t('dns.rule.action.predefined'), value: 'predefined'},
      ],
      strategies: [
        { title: 'Prefer IPv4', value: 'prefer_ipv4' },
        { title: 'Prefer IPv6', value: 'prefer_ipv6' },
        { title: 'IPv4 Only', value: 'ipv4_only' },
        { title: 'IPv6 Only', value: 'ipv6_only' },
      ],
      predefinedRcode: [
        { title: i18n.global.t('dns.rule.action.rcodes.noError'), value: 'NOERROR' },
        { title: i18n.global.t('dns.rule.action.rcodes.formerr'), value: 'FORMERR' },
        { title: i18n.global.t('dns.rule.action.rcodes.servFail'), value: 'SERVFAIL' },
        { title: i18n.global.t('dns.rule.action.rcodes.nxDomain'), value: 'NXDOMAIN' },
        { title: i18n.global.t('dns.rule.action.rcodes.notImp'), value: 'NOTIMP' },
        { title: i18n.global.t('dns.rule.action.rcodes.refused'), value: 'REFUSED' },
      ],
    }
  },
  computed: {
    // The route action needs only its server. The route-options action consists
    // of these, so there they always show.
    routeMenu(): FormOption[] {
      return [
        fieldOption(this.ruleData, this.$t('rule.strategy'), 'strategy'),
        fieldOption(this.ruleData, this.$t('dns.disableCache'), 'disable_cache', true),
        fieldOption(this.ruleData, this.$t('dns.rule.action.rewriteTtl'), 'rewrite_ttl'),
        fieldOption(this.ruleData, this.$t('dns.rule.action.clientSubnet'), 'client_subnet'),
      ]
    },
    logical: {
      get() { return this.ruleData.type == 'logical' },
      set(v:boolean) {
        this.ruleData.type = v? 'logical' : 'simple'
      }
    },
    answer: {
      get() { return this.ruleData.answer?.length ? this.ruleData.answer.join(',') : "" },
      set(v:string) { this.ruleData.answer = v.length > 0 ? v.split(',') : undefined }
    },
    ns: {
      get() { return this.ruleData.ns?.length ? this.ruleData.ns.join(',') : "" },
      set(v:string) { this.ruleData.ns = v.length > 0 ? v.split(',') : undefined }
    },
    extra: {
      get() { return this.ruleData.extra?.length ? this.ruleData.extra.join(',') : "" },
      set(v:string) { this.ruleData.extra = v.length > 0 ? v.split(',') : undefined }
    },
  },
  watch: {
    visible(newValue) {
      if (newValue) {
        this.updateData()
      }
    },
  },
  methods: {
    shown,
    load(json: string) {
      const { saved, draft } = readRule(json, actionDnsRuleKeys)
      this.stored = saved
      this.ruleData = draft as DnsRuleDraft
    },
    applyJson(data: Record<string, unknown>) {
      this.load(JSON.stringify(data))
      this.formKey++
    },
    updateData() {
      if (this.$props.index != -1) {
        this.load(this.$props.data)
        this.ruleName = this.$props.name
        this.title = 'edit'
      }
      else {
        this.stored = {}
        this.ruleData = <DnsRuleDraft>{
            type: 'simple',
            mode: 'and',
            rules: <dnsRule[]>[{}],
            invert: false,
            action: 'route',
            server: this.$props.serverTags[0]?? 'local',
          }
        this.ruleName = ''
        this.title = 'add'
      }
    },
    closeModal() {
      this.$emit('close')
    },
    actionOptions(): DnsRuleFields {
      const data = this.ruleData
      switch (data.action) {
        case 'route':
          return { server: data.server, strategy: data.strategy || undefined, ...dnsOptions(data) }
        case 'route-options':
          return dnsOptions(data)
        case 'reject':
          return rejectOptions(data)
        case 'predefined': {
          // The form shows records for NOERROR only. Keep other codes' records on an unrelated edit.
          const keepRecords = data.rcode === 'NOERROR' ||
            (this.stored.action === 'predefined' && data.rcode === this.stored.rcode)
          const records = keepRecords ? { answer: data.answer, ns: data.ns, extra: data.extra } : {}
          return { rcode: data.rcode || undefined, ...records }
        }
        default:
          return {}
      }
    },
    buildRule(): DnsRuleFields {
      const { action, invert } = this.ruleData
      const newRule: DnsRuleFields = {
        ...hiddenOptions(this.stored, action, actionDnsRuleKeys, inputs),
        action,
        invert: invert || undefined,
        ...this.actionOptions(),
      }
      if (this.ruleData.type === 'simple') return { ...this.ruleData.rules[0], ...newRule }
      return { ...newRule, type: 'logical', mode: this.ruleData.mode, rules: this.ruleData.rules }
    },
    saveChanges() {
      this.$emit('save', this.buildRule(), (this.ruleName ?? '').trim())
    },
    deleteRule(index:number) {
      this.ruleData.rules.splice(index,1)
    }
  }
}

</script>