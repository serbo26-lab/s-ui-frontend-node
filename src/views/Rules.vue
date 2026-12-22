<template>
  <ConfigConflict
    v-if="stale"
    @reload="reload"
  />
  <RuleVue
    v-model="ruleModal.visible"
    :visible="ruleModal.visible"
    :saving="saving"
    :index="ruleModal.index"
    :data="ruleModal.data"
    :name="ruleModal.name"
    :clients="clients"
    :in-tags="inboundTags"
    :out-tags="outboundTags"
    :rs-tags="rulesetTags"
    @close="closeRuleModal"
    @save="saveRuleModal"
  />
  <RulesetVue
    v-model="rulesetModal.visible"
    :visible="rulesetModal.visible"
    :saving="saving"
    :index="rulesetModal.index"
    :data="rulesetModal.data"
    :out-tags="outboundTags"
    @close="closeRulesetModal"
    @save="saveRulesetModal"
  />
  <RuleImport
    v-model="importRulesModal.visible"
    :visible="importRulesModal.visible"
    :saving="saving"
    :existing-rules-count="rules.length"
    :existing-rulesets-count="rulesets.length"
    :existing-ruleset-tags="rulesetTags"
    @save="saveImportRule"
    @close="closeImportRule"
  />
  <RulesetImport
    v-model="importRulesetsModal.visible"
    :visible="importRulesetsModal.visible"
    :saving="saving"
    :out-tags="outboundTags"
    :rs-tags="rulesetTags"
    @save="saveImportRulesets"
    @close="closeImportRulesets"
  />
  <RulesetPreset
    v-model="presetRulesetsModal.visible"
    :visible="presetRulesetsModal.visible"
    :saving="saving"
    :out-tags="outboundTags"
    :rs-tags="rulesetTags"
    @save="savePresetRulesets"
    @close="presetRulesetsModal.visible = false"
  />
  <v-row
    class="nodes-page-toolbar"
    :inert="loading || saving"
  >
    <v-col
      class="nodes-toolbar-actions"
      cols="12"
      justify="center"
      align="center"
    >
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showRuleModal()"
      >
        {{ $t('rule.add') }}
      </v-btn>
      <v-btn
        color="primary"
        style="margin: 0 5px;"
        @click="showRulesetModal(-1)"
      >
        {{ $t('ruleset.add') }}
      </v-btn>
      <v-menu
        v-model="actionMenu"
        :close-on-content-click="false"
        location="bottom center"
      >
        <template #activator="{ props }">
          <v-btn
            :aria-label="$t('a11y.tools')"
            v-bind="props"
            hide-details
            variant="text"
            icon
          >
            <v-icon
              icon="mdi-tools"
              color="primary"
            />
          </v-btn>
        </template>
        <v-list
          density="compact"
          nav
        >
          <v-list-item
            link
            @click="showImportRule"
          >
            <template #prepend>
              <v-icon icon="mdi-routes" />
            </template>
            <v-list-item-title>{{ $t('rule.import.rulesTitle') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
            link
            @click="showImportRulesets"
          >
            <template #prepend>
              <v-icon icon="mdi-download-multiple" />
            </template>
            <v-list-item-title>{{ $t('rule.import.title') }}</v-list-item-title>
          </v-list-item>
          <v-list-item
            link
            @click="presetRulesetsModal.visible = true; actionMenu = false"
          >
            <template #prepend>
              <v-icon icon="mdi-star-box-multiple" />
            </template>
            <v-list-item-title>{{ $t('ruleset.preset') }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>
      <v-btn
        variant="outlined"
        color="warning"
        :loading="loading"
        :disabled="stateChange || saving"
        @click="saveConfig"
      >
        {{ $t('actions.save') }}
      </v-btn>
    </v-col>
  </v-row>
  <PolicyWorkspace
    v-if="ready"
    :enabled="isNodes"
    class="nodes-policy-workspace"
  >
    <template #config>
      <v-row
        class="nodes-object-grid nodes-config"
        :inert="loading || saving"
      >
        <v-col
          class="v-card-subtitle nodes-section-heading"
          cols="12"
        >
          {{ $t('basic.routing.title') }}
        </v-col>
        <v-col cols="12">
          <v-row>
            <PresentationGroup
              :enabled="isNodes"
              class="nodes-policy-fields"
            >
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-select
                  v-model="route.final"
                  hide-details
                  :label="$t('basic.routing.defaultOut')"
                  clearable
                  :items="outboundTags"
                  @click:clear="delete route.final"
                />
              </v-col>
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <!-- Which DNS server resolves the domains outbounds dial. sing-box
                   guesses when several servers exist and none is named. -->
                <v-select
                  v-model="route.default_domain_resolver"
                  hide-details
                  :label="$t('basic.routing.defaultDns')"
                  clearable
                  :items="dnsTags"
                  @click:clear="delete route.default_domain_resolver"
                />
              </v-col>
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-text-field
                  v-model="route.default_interface"
                  hide-details
                  clearable
                  :label="$t('basic.routing.defaultIf')"
                  @click:clear="delete route.default_interface"
                />
              </v-col>
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-text-field
                  v-model.number="routeMark"
                  hide-details
                  type="number"
                  min="0"
                  :label="$t('basic.routing.defaultRm')"
                />
              </v-col>
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <!-- Which shared client downloads the rule-sets that name none. -->
                <v-select
                  v-model="route.default_http_client"
                  hide-details
                  :label="$t('basic.httpClient.title')"
                  clearable
                  :items="httpClients"
                  :no-data-text="$t('basic.httpClient.none')"
                  @click:clear="delete route.default_http_client"
                />
              </v-col>
            </PresentationGroup>
            <PresentationGroup
              :enabled="isNodes"
              class="nodes-policy-options"
            >
              <v-col
                cols="12"
                sm="6"
                md="3"
                lg="2"
              >
                <v-switch
                  v-model="route.auto_detect_interface"
                  color="primary"
                  :label="$t('basic.routing.autoBind')"
                  hide-details
                />
              </v-col>
            </PresentationGroup>
          </v-row>
        </v-col>
      </v-row>
    </template>
    <template #library>
      <v-row
        class="nodes-objects nodes-library"
        :inert="loading || saving"
      >
        <v-col
          class="v-card-subtitle nodes-section-heading"
          cols="12"
        >
          {{ $t('rule.ruleset') }}
        </v-col>
        <v-col
          v-for="(item, index) in rulesets"
          :key="rulesetCards.key(item)"
          cols="12"
          sm="4"
          md="3"
          lg="2"
        >
          <v-card
            rounded="xl"
            elevation="5"
            min-width="200"
            :title="item.tag"
          >
            <v-card-subtitle style="margin-top: -15px;">
              <v-row><v-col>{{ $t('ruleset.' + item.type) }}</v-col></v-row>
            </v-card-subtitle>
            <v-card-text>
              <v-row><v-col>{{ $t('ruleset.format') }}</v-col><v-col>{{ item.format }}</v-col></v-row>
              <v-row v-if="!isNodes || item.type === 'remote'">
                <v-col>{{ $t('objects.outbound') }}</v-col><v-col>{{ refDetour(item.http_client) ?? '-' }}</v-col>
              </v-row>
              <v-row v-if="!isNodes || item.type === 'remote'">
                <v-col>{{ $t('actions.update') }}</v-col><v-col>{{ item.update_interval ?? '-' }}</v-col>
              </v-row>
            
              <v-row v-if="isNodes && item.type === 'local'">
                <v-col>{{ $t('transport.path') }}</v-col><v-col>{{ item.path || '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'remote'">
                <v-col>URL</v-col><v-col>{{ item.url || '-' }}</v-col>
              </v-row>
              <v-row v-if="isNodes && item.type === 'remote' && typeof item.http_client === 'string'">
                <v-col>{{ $t('basic.httpClient.title') }}</v-col><v-col>{{ item.http_client }}</v-col>
              </v-row>
            </v-card-text>
            <v-divider />
            <v-card-actions style="padding: 0;">
              <v-btn
                :aria-label="$t('actions.edit')"
                icon="mdi-file-edit"
                @click="showRulesetModal(index)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.edit')"
                />
              </v-btn>
              <v-btn
                :aria-label="$t('actions.del')"
                icon="mdi-file-remove"
                style="margin-inline-start:0;"
                color="warning"
                @click="rulesetCards.requestRemoval(item)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.del')"
                />
              </v-btn>
              <v-overlay
                :model-value="rulesetCards.confirming(item)"
                contained
                class="align-center justify-center"
                @update:model-value="!$event && rulesetCards.cancelRemoval(item)"
              >
                <v-card
                  :title="$t('actions.del')"
                  rounded="lg"
                >
                  <v-divider />
                  <v-card-text>{{ $t('confirm') }}</v-card-text>
                  <v-card-actions>
                    <v-btn
                      color="error"
                      variant="outlined"
                      @click="rulesetCards.remove(item)"
                    >
                      {{ $t('yes') }}
                    </v-btn>
                    <v-btn
                      color="success"
                      variant="outlined"
                      @click="rulesetCards.cancelRemoval(item)"
                    >
                      {{ $t('no') }}
                    </v-btn>
                  </v-card-actions>
                </v-card>
              </v-overlay>
            </v-card-actions>
          </v-card>
        </v-col>
      </v-row>
    </template>
    <template #sequence>
      <v-row
        class="nodes-object-grid nodes-objects nodes-sequence"
        :inert="loading || saving"
      >
        <v-col
          class="v-card-subtitle nodes-section-heading"
          cols="12"
        >
          {{ $t('pages.rules') }}
        </v-col>
        <v-col
          v-for="(item, index) in rules"
          :key="ruleCards.key(item)"
          cols="12"
          sm="4"
          md="3"
          lg="2"
          :draggable="true"
          @dragstart="ruleCards.startDrag(item)"
          @dragend="ruleCards.endDrag"
          @dragover.prevent
          @drop.prevent="ruleCards.drop(item)"
        >
          <v-card
            rounded="xl"
            elevation="5"
            min-width="200"
            :title="item.name ? `${index + 1}. ${item.name}` : `${index + 1}`"
          >
            <v-card-subtitle style="margin-top: -15px;">
              <v-row><v-col>{{ item.rule.type === 'logical' ? $t('rule.logical') + ' (' + item.rule.mode + ')' : $t('rule.simple') }}</v-col></v-row>
            </v-card-subtitle>
            <v-card-text>
              <v-row class="nodes-rule-action">
                <v-col>{{ $t('admin.action') }}</v-col>
                <v-col>{{ isNodes ? (item.rule.action || 'route') : item.rule.action }}</v-col>
              </v-row>
              <RuleFacts
                v-if="isNodes"
                :rule="item.rule"
                kind="route"
              />
              <v-row
                v-else
                class="nodes-rule-target"
              >
                <v-col>{{ $t('objects.outbound') }}</v-col><v-col>{{ item.rule.outbound ?? '-' }}</v-col>
              </v-row>
              <v-row class="nodes-rule-condition">
                <v-col>{{ $t('pages.rules') }}</v-col><v-col>
                  {{ isNodes ? ruleConditionCount(item.rule, 'route') : (item.rule.rules ? item.rule.rules.length : Object.keys(item.rule).filter(r => r !== 'type' && !actionKeys.includes(r)).length) }}
                  <RuleConditions
                    v-if="isNodes"
                    :rule="item.rule"
                    kind="route"
                  />
                </v-col>
              </v-row>
              <v-row class="nodes-rule-invert">
                <v-col>{{ $t('rule.invert') }}</v-col>
                <v-col>{{ $t((item.rule.invert ?? false) ? 'yes' : 'no') }}</v-col>
              </v-row>
            </v-card-text>
            <v-divider />
            <v-card-actions style="padding: 0;">
              <v-btn
                :aria-label="$t('actions.edit')"
                icon="mdi-file-edit"
                @click="showRuleModal(item)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.edit')"
                />
              </v-btn>
              <v-btn
                :aria-label="$t('actions.del')"
                icon="mdi-file-remove"
                style="margin-inline-start:0;"
                color="warning"
                @click="ruleCards.requestRemoval(item)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.del')"
                />
              </v-btn>
              <v-spacer />
              <v-btn
                :aria-label="$t('actions.moveUp')"
                icon="mdi-arrow-up"
                :disabled="index == 0"
                @click="ruleCards.move(item, -1)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.moveUp')"
                />
              </v-btn>
              <v-btn
                :aria-label="$t('actions.moveDown')"
                icon="mdi-arrow-down"
                style="margin-inline-start:0;"
                :disabled="index == rules.length - 1"
                @click="ruleCards.move(item, 1)"
              >
                <v-icon /><v-tooltip
                  activator="parent"
                  location="top"
                  :text="$t('actions.moveDown')"
                />
              </v-btn>
              <v-overlay
                :model-value="ruleCards.confirming(item)"
                contained
                class="align-center justify-center"
                @update:model-value="!$event && ruleCards.cancelRemoval(item)"
              >
                <v-card
                  :title="$t('actions.del')"
                  rounded="lg"
                >
                  <v-divider />
                  <v-card-text>{{ $t('confirm') }}</v-card-text>
                  <v-card-actions>
                    <v-btn
                      color="error"
                      variant="outlined"
                      @click="ruleCards.remove(item)"
                    >
                      {{ $t('yes') }}
                    </v-btn>
                    <v-btn
                      color="success"
                      variant="outlined"
                      @click="ruleCards.cancelRemoval(item)"
                    >
                      {{ $t('no') }}
                    </v-btn>
                  </v-card-actions>
                </v-card>
              </v-overlay>
            </v-card-actions>
          </v-card>
        </v-col>
      </v-row>
    </template>
  </PolicyWorkspace>
</template>

<script lang="ts" setup>
import RuleFacts from '@/themes/nodes/components/RuleFacts.vue'
import { ruleConditionCount } from '@/themes/nodes/ruleFacts'
import RuleConditions from '@/themes/nodes/components/RuleConditions.vue'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import PresentationGroup from '@/themes/nodes/components/PresentationGroup'
import PolicyWorkspace from '@/themes/nodes/components/PolicyWorkspace'
import ConfigConflict from '@/components/ConfigConflict.vue'
import { useConfigDraft } from '@/composables/useConfigDraft'
import { useSaving } from '@/plugins/saving'
import { useRuleRows } from '@/composables/useRuleRows'
import { usePolicyCards } from '@/composables/usePolicyCards'
import Data from '@/store/modules/data'
import { httpClientTags, refDetour } from '@/plugins/httpClient'
import { computed, ref } from 'vue'
import RuleVue from '@/layouts/modals/Rule.vue'
import RulesetVue from '@/layouts/modals/Ruleset.vue'
import RulesetImport from '@/layouts/modals/RulesetImport.vue'
import RulesetPreset from '@/layouts/modals/RulesetPreset.vue'
import RuleImport from '@/layouts/modals/RuleImport.vue'
import { actionKeys, logicalRule, rule, ruleset } from '@/types/rules'

const { isNodes } = useThemeSwitcher()
const { saving, once } = useSaving()

// A routing rule as this page moves it around. The rule modal fills in a whole
// one, but an imported or preset rule carries only the keys it sets, and a
// logical rule carries its own, so nothing here is required.
type RuleEntry = Partial<rule & logicalRule>

// The route block as this page edits it: every field is optional, because the
// template clears them one at a time, and the rules and rule-sets are the
// shapes the modals produce rather than the narrower ones the generated config
// declares.
interface RouteBlock {
  rule_set?: ruleset[]
  final?: string
  default_domain_resolver?: string
  default_interface?: string
  default_http_client?: string
  default_mark?: number
  auto_detect_interface?: boolean
}

// What the rule-import modal hands back: the route block it parsed out of a
// pasted config.
interface ImportedRouteBlock {
  rules?: RuleEntry[]
  rule_set?: ruleset[]
  final?: string
}

const actionMenu = ref(false)
const { appConfig, stale, ready, reload, loading, stateChange, saveConfig, commitPart } = useConfigDraft(config => {
  config.route ??= { rule_set: [] }
  config.route.rule_set ??= []
})

const routeMark = computed({
  get() { return route.value.default_mark ?? 0 },
  set(v:number) {
    if (v > 0) route.value.default_mark = v
    else delete appConfig.value.route.default_mark
  }
})

const clients = computed((): string[] => Data().clients.map(c => c.name))
const route = computed((): RouteBlock => (appConfig.value.route as unknown as RouteBlock) ?? {})

const rules = computed(() => Data().rules)

const rulesets = computed((): ruleset[] => {
  const data = route.value
  if (!data) return []
  if (!('rule_set' in data) || !Array.isArray(data.rule_set)) data.rule_set = []
  return data.rule_set
})

const rulesetTags = computed((): string[] => rulesets.value.map(rs => rs.tag))

const httpClients = computed((): string[] => httpClientTags())

const dnsTags = computed((): string[] => Data().dnsServers.map(s => s.tag).filter((t: string) => t?.length > 0))

const outboundTags = computed((): string[] => [
  ...(Data().outbounds?.map(o => o.tag) ?? []),
  ...(Data().endpoints?.map(e => e.tag) ?? [])
])

const inboundTags = computed((): string[] => [
  ...(Data().inbounds?.map(o => o.tag) ?? []),
  ...(Data().endpoints?.filter(e => e.listen_port > 0).map(e => e.tag) ?? [])
])

const {
  modal: ruleModal, show: showRuleModal, close: closeRuleModal,
  save: saveRuleModal, cards: ruleCards,
} = useRuleRows('rules', rules, once)

// Only the stored base and the new list are sent. Unsaved fields remain local.
function saveRulesets(list: ruleset[]) {
  return commitPart((config, base) => {
    config.route = { ...config.route, rule_set: list }
    return Data().save('config', 'set', config, undefined, base)
  })
}

const rulesetCards = usePolicyCards(rulesets, {
  remove: item => once(() => saveRulesets(rulesets.value.filter(rs => rs !== item))),
})

const rulesetModal = ref({ visible: false, index: -1, tag: "", data: "" })
const showRulesetModal = (index: number) => {
  const item = rulesets.value[index]
  rulesetModal.value.index = index
  rulesetModal.value.tag = item?.tag ?? ''
  rulesetModal.value.data = item ? JSON.stringify(item) : ''
  rulesetModal.value.visible = true
}
const closeRulesetModal = () => { rulesetModal.value.visible = false }
const saveRulesetModal = async (data:ruleset) => {
  const list = [...rulesets.value]
  const place = rulesetModal.value.index == -1 ? -1 : list.findIndex(rs => rs.tag == rulesetModal.value.tag)
  if (rulesetModal.value.index >= 0 && place === -1) return
  if (place == -1) list.push(data)
  else list[place] = data
  if (await once(() => saveRulesets(list))) rulesetModal.value.visible = false
}
// Rules come with the rule-sets they match on, and sometimes a final outbound,
// which belong to the base config. They are saved together, in one step, so
// that no rule is ever stored naming a rule-set that is not there.
async function importRoute(mode: 'merge' | 'replace', rows: RuleEntry[], ruleSets: ruleset[], final?: string): Promise<boolean> {
  return commitPart((_, base) => Data().save('rules', 'import', {
    mode: mode,
    rules: rows.map(r => ({ name: '', rule: r })),
    rule_set: ruleSets,
    final: final ?? '',
  }, undefined, base))
}

const importRulesModal = ref({ visible: false })

function showImportRule() {
  importRulesModal.value.visible = true
}

function closeImportRule() {
  importRulesModal.value.visible = false
}

async function saveImportRule(block: ImportedRouteBlock, mode: 'merge' | 'replace', applyFinal: boolean) {
  const final = applyFinal ? block.final : undefined
  if (await once(() => importRoute(mode, block.rules ?? [], block.rule_set ?? [], final))) {
    importRulesModal.value.visible = false
  }
}

const importRulesetsModal = ref({ visible: false })

function showImportRulesets() {
  importRulesetsModal.value.visible = true
}

function closeImportRulesets() {
  importRulesetsModal.value.visible = false
}

async function saveImportRulesets(items: ruleset[]) {
  if (await once(() => saveRulesets([...rulesets.value, ...items]))) importRulesetsModal.value.visible = false
}

const presetRulesetsModal = ref({ visible: false })

async function savePresetRulesets(items: ruleset[], rule: RuleEntry | null) {
  if (await once(() => importRoute('merge', rule ? [rule] : [], items))) {
    presetRulesetsModal.value.visible = false
  }
}
</script>
