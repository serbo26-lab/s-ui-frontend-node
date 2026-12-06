<template>
  <Editor
    v-model="editorOpen"
    :data="model.subClashExt"
    :visible="editorOpen"
    :title="$t('editor') + ' - ' + $t('setting.clashSub')"
    @close="editorOpen = false"
    @save="saveEditor"
  />
  <ClashRuleEditor
    :visible="ruleOpen"
    :title="tr(ruleIndex < 0 ? 'addRule' : 'editRule')"
    :raw="ruleRaw"
    :position="rulePosition"
    :max-position="rules.length + (ruleIndex === -1 ? 1 : 0)"
    :targets="targets"
    :providers="Object.keys(ruleProviders)"
    :sub-rules="subNames"
    @close="ruleOpen = false"
    @apply="applyRule"
  />
  <v-dialog
    v-model="inspectOpen"
    width="880"
    scrollable
  >
    <v-card class="rounded-lg">
      <v-card-title>{{ inspectTitle }}</v-card-title>
      <v-divider />
      <v-card-text class="clash-inspector">
        <v-text-field
          v-if="inspectMap"
          v-model="inspectName"
          :label="tr('name')"
          hide-details
        />
        <ClashGroupForm
          v-if="inspectPath[0] === 'proxy-groups' && inspectValue !== undefined && supportsGroupForm(inspectValue)"
          :key="inspectSerial"
          :path="inspectPath"
          :value="asMap(inspectValue)"
          :targets="draftTargets"
          :context="draftConfig"
          @set="draftGroupSet"
          @remove="draftRemove"
          @insert="draftInsert"
          @move="draftMove"
        />
        <ClashTree
          v-else-if="inspectValue !== undefined"
          :path="inspectPath"
          :value="inspectValue"
          :fields="effectiveInspectFields"
          :targets="draftTargets"
          :context="draftConfig"
          @set="draftSet"
          @remove="draftRemove"
          @insert="draftInsert"
          @move="draftMove"
        />
        <v-alert
          v-if="inspectError"
          type="error"
          density="compact"
          variant="tonal"
        >
          {{ inspectError }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="inspectOpen = false"
        >
          {{ tr('close') }}
        </v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          @click="applyInspect"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    v-model="previewOpen"
    max-width="900"
    scrollable
  >
    <v-card>
      <v-card-title>{{ tr('generated') }}</v-card-title>
      <v-card-text>
        <v-alert
          type="info"
          density="compact"
          variant="tonal"
          class="mb-3"
        >
          {{ tr('draftPreview') }}
        </v-alert>
        <v-autocomplete
          v-model="previewClient"
          :items="previewClients"
          :label="tr('subscriptionClient')"
          :disabled="previewBusy"
        />
        <v-btn
          color="primary"
          variant="tonal"
          :loading="previewBusy"
          :disabled="!previewClient"
          @click="generatePreview"
        >
          {{ tr('generate') }}
        </v-btn>
        <v-alert
          v-if="previewError"
          type="error"
          density="compact"
          class="mt-3"
        >
          {{ previewError }}
        </v-alert>
        <template v-if="previewYaml">
          <div class="text-caption mt-3">
            {{ tr('groups') }}: {{ previewCounts.groups }} · {{ tr('sources') }}: {{ previewCounts.proxies }}
          </div>
          <v-expansion-panels
            variant="accordion"
            class="mt-2"
          >
            <v-expansion-panel :title="tr('dependencies')">
              <v-expansion-panel-text>
                <v-alert
                  type="info"
                  density="compact"
                  variant="tonal"
                  class="mb-3"
                >
                  {{ tr('membershipNotice') }}
                </v-alert>
                <template v-if="inspectionAvailable">
                  <div
                    v-for="group in inspectedGroups"
                    :key="group.name"
                    class="clash-inspection-row"
                  >
                    <div class="clash-toolbar">
                      <strong>{{ group.name }}</strong><v-chip size="small">
                        {{ group.effective.length }}
                      </v-chip>
                    </div>
                    <div class="text-caption">
                      {{ tr('configuredMembers') }}
                    </div>
                    <div class="clash-toolbar">
                      <v-chip
                        v-for="(member,i) in group.configured"
                        :key="i"
                        size="small"
                      >
                        {{ member }}
                      </v-chip>
                      <span v-if="!group.configured.length">—</span>
                    </div>
                    <div class="text-caption mt-2">
                      {{ tr('effectiveMembers') }}
                    </div>
                    <div class="clash-toolbar">
                      <v-chip
                        v-for="(member,i) in group.effective"
                        :key="i"
                        size="small"
                      >
                        {{ member }}
                      </v-chip>
                      <span v-if="!group.effective.length">—</span>
                    </div>
                    <v-alert
                      v-if="group.duplicates.length"
                      type="warning"
                      density="compact"
                      variant="tonal"
                      class="mt-2"
                    >
                      {{ tr('duplicateMembers') }}: {{ group.duplicates.join(', ') }}
                    </v-alert>
                    <v-alert
                      v-if="group.excludedExplicit.length"
                      type="warning"
                      density="compact"
                      variant="tonal"
                      class="mt-2"
                    >
                      {{ tr('excludedMembers') }}: {{ group.excludedExplicit.join(', ') }}
                    </v-alert>
                    <v-alert
                      v-if="group.incomplete"
                      type="info"
                      density="compact"
                      variant="tonal"
                      class="mt-2"
                    >
                      {{ tr('membershipIncomplete') }}
                    </v-alert>
                    <v-alert
                      v-if="group.fallback"
                      type="warning"
                      density="compact"
                      variant="tonal"
                      class="mt-2"
                    >
                      {{ tr('emptyGroupFallback') }}
                    </v-alert>
                  </div>
                </template>
                <template v-else>
                  <v-alert
                    type="warning"
                    density="compact"
                    variant="tonal"
                  >
                    {{ tr('inspectionUnavailable') }}
                  </v-alert>
                  <div
                    v-for="group in actualGroups"
                    :key="group.name"
                    class="clash-toolbar"
                  >
                    <strong>{{ group.name }}</strong>
                    <v-chip
                      v-for="(member,i) in [...group.children,...group.members]"
                      :key="i"
                      size="small"
                    >
                      {{ member }}
                    </v-chip>
                  </div>
                </template>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
          <v-expansion-panels
            variant="accordion"
            class="mt-2"
          >
            <v-expansion-panel :title="tr('generatedValidation') + ' · ' + actualIssues.length">
              <v-expansion-panel-text>
                <div class="text-caption mb-2">
                  {{ tr('staticOnly') }}
                </div>
                <v-alert
                  v-for="(issue,i) in actualIssues.slice(0,30)"
                  :key="i"
                  :type="issue.level"
                  variant="tonal"
                  density="compact"
                  class="mb-2"
                >
                  <strong>{{ issue.path }}</strong> · {{ issueText(issue) }}
                </v-alert>
                <div
                  v-if="actualIssues.length>30"
                  class="text-caption"
                >
                  30 / {{ actualIssues.length }}
                </div>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
          <v-textarea
            :model-value="previewYaml"
            readonly
            rows="18"
            class="mt-2 clash-preview-code"
            hide-details
          />
          <v-alert
            type="warning"
            variant="tonal"
            density="compact"
            class="mt-3"
          >
            {{ tr('sensitiveYaml') }}
          </v-alert>
          <v-btn
            variant="outlined"
            prepend-icon="mdi-content-copy"
            class="mt-3"
            @click="copyPreview"
          >
            {{ tr('copy') }}
          </v-btn>
        </template>
      </v-card-text>
      <v-card-actions>
        <v-spacer /><v-btn @click="previewOpen=false">
          {{ tr('close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    :model-value="!!deletePath"
    max-width="560"
    @update:model-value="!$event && (deletePath=null)"
  >
    <v-card>
      <v-card-title>{{ tr('confirmRemove') }}</v-card-title>
      <v-card-text>
        <v-alert
          type="warning"
          variant="tonal"
          density="compact"
        >
          {{ tr('usedBy') }}: {{ deletionRefs.length }}. {{ tr('danglingWarning') }}
        </v-alert>
        <div
          v-for="reference in deletionRefs.slice(0,12)"
          :key="JSON.stringify(reference.path)"
          class="text-caption mt-2"
        >
          {{ reference.path.join(' / ') }}
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer /><v-btn @click="deletePath=null">
          {{ tr('close') }}
        </v-btn><v-btn
          color="error"
          @click="confirmDelete"
        >
          {{ tr('remove') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    v-model="bulkOpen"
    max-width="620"
    scrollable
  >
    <v-card>
      <v-card-title>{{ tr('bulkOperations') }} · {{ selected.length }}</v-card-title>
      <v-card-text class="clash-inspector">
        <v-select
          v-model="bulkAction"
          :items="[{title:tr('retarget'),value:'target'},{title:tr('copyTo'),value:'copy'},{title:tr('moveTo'),value:'move'}]"
          :label="tr('type')"
        />
        <v-combobox
          v-if="bulkAction==='target'"
          v-model="bulkTarget"
          :items="targets"
          :label="tr('target')"
        />
        <v-select
          v-else
          v-model="bulkList"
          :items="otherLists"
          :label="tr('subRules')"
        />
        <v-alert
          type="info"
          density="compact"
          variant="tonal"
        >
          {{ tr('bulkNotice') }}
        </v-alert>
      </v-card-text>
      <v-card-actions>
        <v-spacer /><v-btn @click="bulkOpen=false">
          {{ tr('close') }}
        </v-btn><v-btn
          color="primary"
          :disabled="!selected.length || (bulkAction==='target'?!bulkTarget:!otherLists.some(x=>x.value===bulkList))"
          @click="applyBulk"
        >
          {{ tr('apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    v-model="importOpen"
    max-width="760"
    scrollable
  >
    <v-card>
      <v-card-title>{{ tr('importRules') }}</v-card-title>
      <v-card-text class="clash-inspector">
        <v-textarea
          v-model="importText"
          :label="tr('ruleLines')"
          rows="8"
        />
        <v-checkbox
          v-model="importUnique"
          :label="tr('skipDuplicates')"
          hide-details
        />
        <div>{{ tr('rules') }}: {{ importPreview.rules.length }}</div>
        <v-alert
          v-if="importPreview.invalid.length"
          type="error"
          density="compact"
        >
          {{ tr('invalidLines') }}: {{ importPreview.invalid.slice(0,30).join(', ') }}
        </v-alert>
        <div
          v-for="(rule,i) in importPreview.rules.slice(0,10)"
          :key="i"
          class="clash-rule-value"
        >
          {{ rule }}
        </div>
      </v-card-text>
      <v-card-actions>
        <v-spacer /><v-btn @click="importOpen=false">
          {{ tr('close') }}
        </v-btn><v-btn
          color="primary"
          :disabled="!!importPreview.invalid.length || !importPreview.rules.length"
          @click="applyImport"
        >
          {{ tr('apply') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <v-dialog
    v-model="historyOpen"
    max-width="660"
    scrollable
  >
    <v-card>
      <v-card-title>{{ tr('history') }}</v-card-title>
      <v-card-text>
        <div class="text-caption mb-3">
          {{ tr('historyNotice') }}
        </div>
        <div
          v-for="change in historyChanges"
          :key="change.key"
          class="clash-toolbar"
        >
          <strong>{{ change.key }}</strong><v-spacer /><span v-if="change.before!==null || change.after!==null">{{ change.before ?? '—' }} → {{ change.after ?? '—' }}</span>
        </div>
        <v-alert
          v-if="!historyChanges.length"
          density="compact"
        >
          {{ tr('noItems') }}
        </v-alert>
        <v-btn
          class="mt-2"
          variant="outlined"
          @click="historyBaseline=source"
        >
          {{ tr('setBaseline') }}
        </v-btn>
        <v-btn
          class="mt-2 ms-2"
          variant="outlined"
          :disabled="source===historyBaseline"
          @click="commit(historyBaseline)"
        >
          {{ tr('restoreBaseline') }}
        </v-btn>
      </v-card-text>
      <v-card-actions>
        <v-spacer /><v-btn @click="historyOpen=false">
          {{ tr('close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
  <div class="clash-constructor">
    <v-card
      variant="outlined"
      class="clash-head"
    >
      <div class="clash-toolbar">
        <div class="clash-heading">
          <div class="text-h6">
            Clash / Mihomo
          </div>
          <div class="text-caption">
            {{ tr('template') }}
          </div>
        </div>
        <v-spacer />
        <v-btn
          v-tooltip="tr('history')"
          icon="mdi-history"
          size="small"
          variant="text"
          :aria-label="tr('history')"
          @click="historyOpen=true"
        />
        <v-btn
          v-tooltip="tr('undo')"
          icon="mdi-undo"
          variant="text"
          size="small"
          :aria-label="tr('undo')"
          :disabled="!undoStack.length"
          @click="undo"
        />
        <v-btn
          v-tooltip="tr('redo')"
          icon="mdi-redo"
          variant="text"
          size="small"
          :aria-label="tr('redo')"
          :disabled="!redoStack.length"
          @click="redo"
        />
        <v-btn
          variant="outlined"
          prepend-icon="mdi-eye-outline"
          :disabled="!!parseError"
          @click="previewOpen=true"
        >
          {{ tr('generated') }}
        </v-btn>
        <v-btn
          variant="outlined"
          prepend-icon="mdi-content-copy"
          @click="copyYaml"
        >
          {{ tr('copy') }}
        </v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          prepend-icon="mdi-code-tags"
          @click="editorOpen = true"
        >
          {{ $t('editor') }} · YAML
        </v-btn>
      </div>
      <div class="clash-navigation">
        <v-tabs
          v-model="mainTab"
          :mandatory="false"
          show-arrows
          color="primary"
          class="clash-tabs"
        >
          <v-tab
            v-for="tab in tabs"
            :key="tab"
            :value="tab"
          >
            {{ tab === 'rules' ? $t('pages.rules') : tr('groupTab') }}
          </v-tab>
        </v-tabs>
        <v-menu v-model="configMenu">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              variant="text"
              prepend-icon="mdi-cog-outline"
              append-icon="mdi-menu-down"
              :color="extraTabs.includes(section) ? 'primary' : undefined"
            >
              {{ tr(extraTabs.includes(section) ? section : 'clientSettings') }}
            </v-btn>
          </template>
          <v-list density="compact">
            <v-list-item
              v-for="tab in extraTabs"
              :key="tab"
              :title="tr(tab)"
              :active="section === tab"
              @click="selectSection(tab)"
            />
          </v-list>
        </v-menu>
        <v-btn
          v-tooltip="tr('validation')"
          icon="mdi-check-decagram-outline"
          variant="text"
          :aria-label="tr('validation')"
          :color="errorCount ? 'error' : undefined"
          @click="section='validation'"
        />
      </div>
    </v-card>
    <v-alert
      v-if="parseError"
      type="error"
      variant="tonal"
      density="compact"
    >
      {{ tr('invalid') }} {{ parseError }}
    </v-alert>
    <template v-else>
      <v-alert
        v-if="!model.subClashExt.trim()"
        type="info"
        variant="tonal"
        density="compact"
      >
        {{ tr('defaultTemplate') }}
      </v-alert>
      <template v-if="section === 'general'">
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>{{ tr('sUiFlags') }}</v-card-title>
          <v-card-text class="clash-grid">
            <v-switch
              v-for="flag in flags"
              :key="flag.key"
              :label="$t(flag.label)"
              :model-value="model[flag.key] === 'true'"
              hide-details
              density="compact"
              @update:model-value="model[flag.key] = $event ? 'true' : 'false'"
            />
          </v-card-text>
        </v-card>
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>{{ tr('general') }}</v-card-title>
          <v-card-text>
            <ClashTree
              :path="[]"
              :value="config"
              :fields="generalFields"
              only-fields
              :targets="targets"
              :context="config"
              @set="set"
              @remove="remove"
              @insert="insert"
              @move="move"
            />
          </v-card-text>
        </v-card>
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>TUN</v-card-title>
          <v-card-text>
            <ClashTree
              :path="['tun']"
              :value="config.tun ?? {}"
              :fields="schema.RawTun"
              :targets="targets"
              :context="config"
              @set="set"
              @remove="remove"
              @insert="insert"
              @move="move"
            />
          </v-card-text>
        </v-card>
      </template>
      <template v-else-if="section === 'groups'">
        <div class="clash-toolbar">
          <v-text-field
            v-model="query"
            :label="tr('search')"
            prepend-inner-icon="mdi-magnify"
            hide-details
            density="compact"
            clearable
          />
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-plus"
            @click="newGroup"
          >
            {{ tr('add') }}
          </v-btn>
        </div>
        <div class="clash-cards">
          <v-card
            v-for="{item,index} in visibleGroups"
            :key="index"
            variant="outlined"
            class="clash-tile"
          >
            <div class="clash-tile-title">
              <strong>{{ asMap(item).name ?? '#' + (index + 1) }}</strong>
              <v-chip
                size="small"
                variant="tonal"
              >
                {{ groupTitle(String(asMap(item).type)) }}
              </v-chip>
            </div>
            <div class="clash-group-members">
              <div v-if="strings(asMap(item).proxies).length">
                <span>{{ tr('members') }}</span><div>{{ strings(asMap(item).proxies).join(', ') }}</div>
              </div>
              <div v-if="strings(asMap(item).use).length">
                <span>{{ tr('providerMembers') }}</span><div>{{ strings(asMap(item).use).join(', ') }}</div>
              </div>
              <div v-if="asMap(item)['include-all'] || asMap(item)['include-all-proxies']">
                {{ tr('includeAll') }}
              </div>
              <div v-if="asMap(item).filter">
                <span>{{ tr('nameFilter') }}</span><div>{{ asMap(item).filter }}</div>
              </div>
            </div>
            <v-expansion-panels variant="accordion">
              <v-expansion-panel :title="tr('preview')">
                <v-expansion-panel-text>
                  <v-chip
                    v-for="member in previewGroup(item).members"
                    :key="member"
                    class="ma-1"
                    size="small"
                  >
                    {{ member }}
                  </v-chip>
                  <div class="text-caption">
                    {{ tr('approximate') }}
                  </div>
                </v-expansion-panel-text>
              </v-expansion-panel>
            </v-expansion-panels>
            <div class="clash-tile-actions">
              <v-btn
                v-tooltip="tr('up')"
                icon="mdi-chevron-up"
                size="small"
                variant="text"
                :aria-label="tr('up')"
                :disabled="index === 0"
                @click="move(['proxy-groups'],index,index-1)"
              />
              <v-btn
                v-tooltip="tr('down')"
                icon="mdi-chevron-down"
                size="small"
                variant="text"
                :aria-label="tr('down')"
                :disabled="index === groups.length-1"
                @click="move(['proxy-groups'],index,index+1)"
              />
              <v-spacer />
              <v-btn
                v-tooltip="tr('duplicate')"
                icon="mdi-content-copy"
                size="small"
                variant="text"
                :aria-label="tr('duplicate')"
                @click="cloneGroup(index)"
              />
              <v-btn
                v-tooltip="tr('edit') + ' ' + String(asMap(item).name)"
                icon="mdi-pencil-outline"
                size="small"
                variant="text"
                :aria-label="tr('edit') + ' ' + String(asMap(item).name)"
                @click="openInspect(['proxy-groups',index],schema.Group,tr('editGroup'))"
              />
              <v-btn
                v-tooltip="tr('remove') + ' ' + String(asMap(item).name)"
                icon="mdi-delete-outline"
                size="small"
                variant="text"
                :aria-label="tr('remove') + ' ' + String(asMap(item).name)"
                @click="remove(['proxy-groups',index])"
              />
            </div>
          </v-card>
        </div>
        <v-expansion-panels variant="accordion">
          <v-expansion-panel :title="tr('preview')">
            <v-expansion-panel-text>
              <v-textarea
                v-model="sampleNames"
                :label="tr('sampleNames')"
                rows="3"
                hide-details
              />
              <div class="text-caption mt-2">
                {{ tr('approximate') }}
              </div>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
        <v-expansion-panels variant="accordion">
          <v-expansion-panel :title="tr('dependencies')">
            <v-expansion-panel-text>
              <div
                v-for="group in graph"
                :key="group.name"
                class="clash-toolbar"
              >
                <strong>{{ group.name }}</strong><span>→</span>
                <v-chip
                  v-for="child in group.children"
                  :key="child"
                  size="small"
                >
                  {{ child }}
                </v-chip>
                <span class="text-caption">{{ group.members.length }} · {{ tr('sources') }} · {{ group.providers.length }} {{ group.dynamic ? ' + dynamic' : '' }}</span>
              </div>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
        <v-alert
          v-if="!visibleGroups.length"
          variant="tonal"
          density="compact"
        >
          {{ tr('noItems') }}
        </v-alert>
      </template>
      <template v-else-if="section === 'rules'">
        <v-dialog
          v-model="presetsOpen"
          width="760"
          scrollable
        >
          <v-card class="rounded-lg">
            <v-card-title>{{ tr('quickRules') }}</v-card-title>
            <v-divider />
            <v-card-text>
              <v-select
                v-model="presetSelection"
                :items="presets"
                multiple
                chips
                closable-chips
                :label="tr('quickRules')"
                hide-details
              />
              <v-btn
                class="mt-3"
                color="primary"
                variant="tonal"
                :disabled="!presetSelection.length"
                @click="addPresets(); presetsOpen=false"
              >
                {{ tr('add') }}
              </v-btn>
            </v-card-text>
            <v-card-actions>
              <v-spacer /><v-btn @click="presetsOpen=false">
                {{ tr('close') }}
              </v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
        <v-dialog
          v-model="subRulesOpen"
          width="760"
          scrollable
        >
          <v-card class="rounded-lg">
            <v-card-title>{{ tr('subRules') }}</v-card-title>
            <v-divider />
            <v-card-text>
              <div class="clash-toolbar">
                <v-select
                  v-model="subSelection"
                  :items="subOptions"
                  :label="tr('subRules')"
                  density="compact"
                  hide-details
                />
                <v-text-field
                  v-model="newSub"
                  :label="tr('name')"
                  density="compact"
                  hide-details
                />
                <v-btn
                  variant="outlined"
                  :disabled="!newSub.trim() || subNames.includes(newSub.trim())"
                  @click="addSub"
                >
                  {{ tr('add') }}
                </v-btn>
                <v-btn
                  v-if="subSelection"
                  v-tooltip="tr('remove')"
                  icon="mdi-delete-outline"
                  variant="text"
                  :aria-label="tr('remove')"
                  @click="removeSub"
                />
              </div>
            </v-card-text>
            <v-card-actions>
              <v-spacer /><v-btn @click="subRulesOpen=false">
                {{ tr('close') }}
              </v-btn>
            </v-card-actions>
          </v-card>
        </v-dialog>
        <v-select
          v-if="subNames.length"
          v-model="subSelection"
          :items="subOptions"
          :label="tr('subRules')"
          density="compact"
          hide-details
        />
        <div class="clash-toolbar">
          <v-text-field
            v-model="query"
            :label="tr('search')"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            hide-details
            clearable
          />
          <v-chip size="small">
            {{ filteredRules.length }} / {{ rules.length }}
          </v-chip>
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-plus"
            @click="openRule(-1)"
          >
            {{ tr('add') }}
          </v-btn>
        </div>
        <div class="clash-toolbar">
          <v-menu v-model="toolsMenu">
            <template #activator="{ props }">
              <v-btn
                v-tooltip="tr('ruleTools')"
                v-bind="props"
                icon="mdi-tools"
                variant="text"
                :aria-label="tr('ruleTools')"
              />
            </template>
            <v-list density="compact">
              <v-list-item
                :title="tr('quickRules')"
                @click="toolsMenu=false; presetsOpen=true"
              />
              <v-list-item
                :title="tr('subRules')"
                @click="toolsMenu=false; subRulesOpen=true"
              />
            </v-list>
          </v-menu>
          <v-btn
            variant="outlined"
            :disabled="!filteredRules.length"
            @click="selectFiltered"
          >
            {{ tr('selectFiltered') }}
          </v-btn>
          <v-btn
            v-if="selected.length"
            variant="text"
            @click="selected=[]"
          >
            {{ tr('clearSelection') }}
          </v-btn>
          <v-btn
            variant="outlined"
            prepend-icon="mdi-import"
            @click="importOpen=true"
          >
            {{ tr('importRules') }}
          </v-btn>
        </div>
        <div
          v-if="selected.length"
          class="clash-toolbar"
        >
          <v-chip>{{ tr('selected') }}: {{ selected.length }}</v-chip>
          <v-btn
            variant="outlined"
            @click="startBulk"
          >
            {{ tr('bulkOperations') }}
          </v-btn>
          <v-btn
            variant="outlined"
            @click="bulkRemove"
          >
            {{ tr('removeSelected') }}
          </v-btn>
          <v-text-field
            v-model.number="bulkPosition"
            :label="tr('position')"
            type="number"
            min="1"
            :max="rules.length-selected.length+1"
            density="compact"
            hide-details
          />
          <v-btn
            variant="outlined"
            @click="bulkMove"
          >
            {{ tr('moveSelected') }}
          </v-btn>
        </div>
        <v-table
          class="clash-rule-table"
          density="compact"
        >
          <thead>
            <tr>
              <th scope="col">
                #
              </th><th scope="col">
                {{ tr('type') }}
              </th><th scope="col">
                {{ tr('condition') }}
              </th><th scope="col">
                {{ tr('target') }}
              </th><th scope="col">
                {{ tr('actionsLabel') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="{item,index} in pagedRules"
              :key="index"
              class="clash-rule"
              @dragover.prevent
              @drop.prevent="dropRule(index)"
            >
              <td>
                <div class="clash-rule-index">
                  <v-icon
                    icon="mdi-drag-vertical"
                    size="small"
                    draggable="true"
                    @dragstart="dragIndex=index"
                    @dragend="dragIndex=-1"
                  />
                  <span>{{ index + 1 }}</span>
                  <v-checkbox-btn
                    :model-value="selected.includes(index)"
                    :aria-label="tr('selected') + ' ' + (index+1)"
                    density="compact"
                    @update:model-value="selectRule(index,Boolean($event))"
                  />
                </div>
              </td>
              <td
                class="clash-rule-type"
                :title="parsed(item).type"
              >
                {{ ruleTitle(parsed(item).type) }}
              </td>
              <td class="clash-rule-value">
                {{ parsed(item).structured ? parsed(item).value || '—' : String(item) }}
                <span
                  v-if="parsed(item).options.length"
                  class="text-caption"
                >{{ parsed(item).options.join(', ') }}</span>
              </td>
              <td class="clash-rule-target">
                {{ parsed(item).target || '—' }}
              </td>
              <td>
                <div class="clash-tile-actions">
                  <v-btn
                    v-tooltip="tr('up') + ' ' + (index+1)"
                    icon="mdi-chevron-up"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('up') + ' ' + (index+1)"
                    :disabled="index===0"
                    @click="move(rulePath,index,index-1)"
                  />
                  <v-btn
                    v-tooltip="tr('down') + ' ' + (index+1)"
                    icon="mdi-chevron-down"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('down') + ' ' + (index+1)"
                    :disabled="index===rules.length-1"
                    @click="move(rulePath,index,index+1)"
                  />
                  <v-btn
                    v-tooltip="tr('duplicate') + ' ' + (index+1)"
                    icon="mdi-content-copy"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('duplicate') + ' ' + (index+1)"
                    @click="insert(rulePath,index+1,item)"
                  />
                  <v-btn
                    v-tooltip="tr('edit') + ' ' + (index+1)"
                    icon="mdi-pencil-outline"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('edit') + ' ' + (index+1)"
                    @click="openRule(index)"
                  />
                  <v-btn
                    v-tooltip="tr('remove') + ' ' + (index+1)"
                    icon="mdi-delete-outline"
                    size="x-small"
                    variant="text"
                    :aria-label="tr('remove') + ' ' + (index+1)"
                    @click="remove([...rulePath,index])"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </v-table>
        <v-alert
          v-if="!pagedRules.length"
          variant="tonal"
          density="compact"
        >
          {{ tr('noItems') }}
        </v-alert>
        <v-pagination
          v-if="pageCount > 1"
          v-model="page"
          :length="pageCount"
          :total-visible="5"
          density="compact"
        />
      </template>
      <template v-else-if="section === 'providers' || section === 'sources'">
        <div class="clash-toolbar">
          <v-text-field
            v-model="query"
            :label="tr('search')"
            prepend-inner-icon="mdi-magnify"
            density="compact"
            hide-details
            clearable
          />
          <v-btn
            color="primary"
            variant="tonal"
            prepend-icon="mdi-plus"
            @click="newProvider"
          >
            {{ tr('add') }}
          </v-btn>
        </div>
        <div class="clash-cards">
          <v-card
            v-for="[name,value] in visibleProviders"
            :key="name"
            variant="outlined"
            class="clash-tile"
          >
            <div class="clash-tile-title">
              <strong>{{ name }}</strong>
              <v-chip size="small">
                {{ asMap(value).type ?? '—' }}
              </v-chip>
            </div>
            <div class="clash-facts">
              <div
                v-for="key in ['behavior','format','interval','path']"
                v-show="asMap(value)[key] !== undefined"
                :key="key"
              >
                <small>{{ key }}</small><span>{{ asMap(value)[key] }}</span>
              </div>
            </div>
            <div class="clash-tile-actions">
              <v-spacer />
              <v-btn
                v-tooltip="tr('edit') + ' ' + name"
                icon="mdi-pencil-outline"
                variant="text"
                size="small"
                :aria-label="tr('edit') + ' ' + name"
                @click="openInspect([providerKey,name],providerFields,tr(section),true)"
              />
              <v-btn
                v-tooltip="tr('remove') + ' ' + name"
                icon="mdi-delete-outline"
                variant="text"
                size="small"
                :aria-label="tr('remove') + ' ' + name"
                @click="remove([providerKey,name])"
              />
            </div>
          </v-card>
        </div>
        <v-alert
          v-if="!visibleProviders.length"
          variant="tonal"
          density="compact"
        >
          {{ tr('noItems') }}
        </v-alert>
        <template v-if="section === 'sources'">
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>{{ tr('sources') }}</v-card-title>
            <v-card-text>
              <div
                v-for="(proxy,index) in staticProxies"
                :key="index"
                class="clash-toolbar clash-proxy"
              >
                <strong>{{ asMap(proxy).name ?? index + 1 }}</strong>
                <v-chip size="small">
                  {{ asMap(proxy).type }}
                </v-chip>
                <v-spacer />
                <v-btn
                  v-tooltip="tr('edit') + ' ' + String(asMap(proxy).name)"
                  icon="mdi-pencil-outline"
                  size="small"
                  variant="text"
                  :aria-label="tr('edit') + ' ' + String(asMap(proxy).name)"
                  @click="openInspect(['proxies',index],[],tr('sources'))"
                />
                <v-btn
                  v-tooltip="tr('remove') + ' ' + String(asMap(proxy).name)"
                  icon="mdi-delete-outline"
                  size="small"
                  variant="text"
                  :aria-label="tr('remove') + ' ' + String(asMap(proxy).name)"
                  @click="remove(['proxies',index])"
                />
              </div>
              <v-btn
                variant="tonal"
                prepend-icon="mdi-plus"
                @click="newProxy"
              >
                {{ tr('add') }}
              </v-btn>
            </v-card-text>
          </v-card>
        </template>
      </template>
      <template v-else-if="section === 'dns'">
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>DNS</v-card-title>
          <v-card-text>
            <ClashTree
              :path="['dns']"
              :value="config.dns ?? {}"
              :fields="schema.RawDNS"
              :targets="targets"
              :context="config"
              @set="set"
              @remove="remove"
              @insert="insert"
              @move="move"
            />
          </v-card-text>
        </v-card>
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>hosts</v-card-title>
          <v-card-text>
            <ClashTree
              :path="['hosts']"
              :value="config.hosts ?? {}"
              :targets="targets"
              :context="config"
              @set="set"
              @remove="remove"
              @insert="insert"
              @move="move"
            />
          </v-card-text>
        </v-card>
      </template>
      <template v-else-if="section === 'advanced'">
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>{{ tr('advanced') }}</v-card-title>
          <v-card-text>
            <ClashTree
              :path="[]"
              :value="advancedConfig"
              :fields="advancedFields"
              :blocked-keys="[...reservedKeys]"
              :targets="targets"
              :context="config"
              @set="set"
              @remove="remove"
              @insert="insert"
              @move="move"
            />
          </v-card-text>
        </v-card>
      </template>
      <template v-else>
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>{{ tr('validation') }}</v-card-title>
          <v-card-text>
            <v-select
              v-model="client"
              :items="['Mihomo','Clash Mi','Clash Mi iOS','Clash Mi Android']"
              :label="tr('client')"
              hide-details
              class="mb-3"
            />
            <v-alert
              v-if="client.startsWith('Clash Mi')"
              type="info"
              variant="tonal"
              density="compact"
              class="mb-3"
            >
              {{ tr('forkCompatibility') }}
              <div
                v-if="client==='Clash Mi iOS'"
                class="mt-1"
              >
                {{ tr('iosCompatibility') }}
              </div>
            </v-alert>
            <v-alert
              v-if="!issues.length"
              type="success"
              variant="tonal"
              density="compact"
            >
              {{ tr('noIssues') }}
            </v-alert>
            <v-alert
              v-for="(issue,index) in displayedIssues"
              :key="index"
              :type="issue.level"
              variant="tonal"
              density="compact"
              class="mb-2"
            >
              <strong>{{ issue.path }}</strong> · {{ issueText(issue) }}
            </v-alert>
            <v-pagination
              v-if="issuePages>1"
              v-model="issuePage"
              :length="issuePages"
              :total-visible="5"
              density="compact"
            />
          </v-card-text>
        </v-card>
        <v-card
          variant="outlined"
          class="clash-panel"
        >
          <v-card-title>{{ tr('ruleTest') }}</v-card-title>
          <v-card-text class="clash-grid">
            <v-text-field
              v-model="testDomain"
              :label="tr('domain')"
              hide-details
            />
            <v-select
              v-model="testNetwork"
              :label="tr('network')"
              :items="['tcp','udp']"
              hide-details
            />
            <v-text-field
              v-model="testIP"
              :label="tr('destinationIP')"
              hide-details
            />
            <v-checkbox
              v-model="testUnresolved"
              :label="tr('unresolvedIP')"
              :disabled="!!testIP"
              hide-details
            />
            <v-checkbox
              v-model="testGeoKnown"
              :label="tr('knownGeoIP')"
              hide-details
            />
            <v-text-field
              v-if="testGeoKnown"
              v-model="testGeoCodes"
              :label="tr('geoCodes')"
              placeholder="US, private"
              hide-details
            />
            <v-checkbox
              v-model="testGeoSiteKnown"
              :label="tr('knownGeoSite')"
              hide-details
            />
            <v-text-field
              v-if="testGeoSiteKnown"
              v-model="testGeoSites"
              :label="tr('geoSiteCodes')"
              placeholder="category-ru"
              hide-details
            />
            <div
              v-if="testGeoKnown || testGeoSiteKnown || testUnresolved"
              class="text-caption"
            >
              {{ tr('geoAssumption') }}
            </div>
            <v-text-field
              v-model="testSourceIP"
              :label="tr('sourceIP')"
              hide-details
            />
            <v-text-field
              v-model="testPort"
              :label="tr('destinationPort')"
              type="number"
              min="0"
              max="65535"
              hide-details
            />
            <v-text-field
              v-model="testSourcePort"
              :label="tr('sourcePort')"
              type="number"
              min="0"
              max="65535"
              hide-details
            />
            <v-text-field
              v-model="testInPort"
              label="IN-PORT"
              type="number"
              min="0"
              max="65535"
              hide-details
            />
            <div class="clash-toolbar">
              <v-btn
                variant="outlined"
                :loading="geoBusy"
                :disabled="!canLookupGeo || (!testIP && !testSourceIP && !testDomain)"
                @click="lookupGeo"
              >
                {{ tr('lookupGeo') }}
              </v-btn>
              <v-btn
                v-if="geoResult"
                variant="text"
                @click="clearGeo"
              >
                {{ tr('clearSelection') }}
              </v-btn>
            </div>
            <div class="text-caption">
              {{ tr('localGeoNotice') }}
            </div>
            <v-alert
              v-if="geoMessage"
              :type="geoResult?.ipAvailable || geoResult?.siteAvailable ? 'info' : 'warning'"
              density="compact"
              variant="tonal"
            >
              {{ geoMessage }}
              <div v-if="geoResult?.ipCodes">
                GEOIP: {{ geoResult.ipCodes.join(', ') || '—' }}
              </div>
              <div v-if="geoResult?.sourceIPCodes">
                SRC-GEOIP: {{ geoResult.sourceIPCodes.join(', ') || '—' }}
              </div>
              <div
                v-for="(match,site) in geoResult?.sites"
                :key="site"
              >
                GEOSITE {{ site }}: {{ match ? '✓' : '✗' }}
              </div>
            </v-alert>
            <v-alert
              v-if="simulation.status === 'match'"
              type="success"
              density="compact"
              variant="tonal"
            >
              {{ simulation.list || tr('mainRules') }} · #{{ (simulation.index ?? 0) + 1 }} · {{ simulation.target }}
              <div class="text-caption">
                {{ simulation.raw }}
              </div>
            </v-alert>
            <v-alert
              v-else-if="simulation.status === 'unknown'"
              type="warning"
              density="compact"
              variant="tonal"
            >
              {{ tr('unknownMatch') }}
              <div class="text-caption">
                {{ simulation.raw }}
              </div>
            </v-alert>
            <v-alert
              v-else
              density="compact"
              variant="tonal"
            >
              {{ tr('noMatch') }}
            </v-alert>
          </v-card-text>
        </v-card>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import Data from '@/store/modules/data'
import HttpUtils from '@/plugins/httputil'
import { push } from 'notivue'
import Editor from '@/components/Editor.vue'
import ClashTree from './ClashTree.vue'
import ClashGroupForm from './ClashGroupForm.vue'
import { newGroupValue, setGroupMembers, supportsGroupForm } from './groupForm'
import ClashRuleEditor from './ClashRuleEditor.vue'
import { choiceTerm, ruleChoiceTerm } from './workflow'
import { useClashText, type Term } from './messages'
import { schema, proxyFields, type Field } from './schema'
import { defaultConfig } from './defaults'
import { validate } from './validation'
import { scalarText } from './validationUtils'
import { checkRawYaml, type ClashSettings } from './settings'
import { entityName, entityReferences, renameEntity } from './references'
import { detailedValidation } from './diagnostics'
import { useIssueText } from './presentation'
import { retargetRules, transferRules, parseImport, importRules } from './ruleOperations'
import { simulatePacket, groupGraph, extraDiagnostics, geoSiteCategories } from './analysis'
import {
  asList, asMap, strings, readConfig, readDocument, getValue, setValue, deleteValue, insertValue, moveValue,
  parseRule, names, groupPreview, moveSelected, deleteSelected,
  type Mapping, type Path, type Value,
} from './model'

const model = defineModel<ClashSettings>('settings',{required:true})
const tr=useClashText()
const issueText=useIssueText()
function ruleTitle(value:string){const term=ruleChoiceTerm(value);return term ? tr(term) : value}
function groupTitle(value:string){const term=choiceTerm(['proxy-groups'],'type',value);return term ? tr(term) : value}
const tabs=new Set<Term>(['rules','groups'])
const extraTabs:Term[]=['general','dns','providers','sources','advanced']
const section=ref<Term>('rules')
const configMenu=ref(false)
const toolsMenu=ref(false)
function selectSection(value:Term){configMenu.value=false;toolsMenu.value=false;section.value=value}
const mainTab=computed({get:()=>tabs.has(section.value)?section.value:null,set:(value:Term|null)=>{if(value)selectSection(value)}})
const subRulesOpen=ref(false)
const presetsOpen=ref(false)
const editorOpen=ref(false)
const previewOpen=ref(false)
const previewClient=ref<string|null>(null)
const previewClients=computed(()=>Data().clients.filter(c=>c.enable).map(c=>c.name))
interface GroupInspection {name:string;configured:string[];effective:string[];duplicates:string[];excludedExplicit:string[];incomplete:boolean;fallback:boolean}
const previewYaml=ref('')
const inspectedGroups=ref<GroupInspection[]>([])
const inspectionAvailable=ref(false)
const previewError=ref('')
const previewBusy=ref(false)
let previewSerial=0
function clearPreview(){
  previewSerial++
  previewYaml.value=''
  inspectedGroups.value=[]
  inspectionAvailable.value=false
  previewError.value=''
  previewBusy.value=false
}
watch(previewOpen,open=>{if(!open){clearPreview();previewClient.value=null}})
watch(previewClient,()=>clearPreview())
watch(() => [model.value.subClashExt, model.value.subClashNoDefGrp, model.value.subClashSprtAll, model.value.subClashUdp], clearPreview)
onBeforeUnmount(clearPreview)
const previewCounts=computed(()=>{
  try{const c=readConfig(previewYaml.value);return {groups:asList(c['proxy-groups']).length,proxies:asList(c.proxies).length}}
  catch{return {groups:0,proxies:0}}
})
async function generatePreview(){
  if(!previewClient.value)return
  clearPreview()
  const serial=previewSerial
  previewBusy.value=true
  try{
    const res=await HttpUtils.post<{yaml:string;groups?:GroupInspection[];inspectionAvailable?:boolean}>('api/clash-preview',{
      client:previewClient.value,template:source.value,
      noDefaultGroups:model.value.subClashNoDefGrp==='true',
      supportAll:model.value.subClashSprtAll==='true',
      defaultUDP:model.value.subClashUdp==='true',
    }, { headers: { 'Content-Type': 'application/json' } })
    if(serial!==previewSerial)return
    if(!res.success||typeof res.obj?.yaml!=='string')throw new Error(res.msg||tr('previewUnavailable'))
    previewYaml.value=res.obj.yaml
    inspectedGroups.value=Array.isArray(res.obj.groups)?res.obj.groups:[]
    inspectionAvailable.value=res.obj.inspectionAvailable===true&&Array.isArray(res.obj.groups)
  }catch(e){if(serial===previewSerial)previewError.value=message(e)}
  finally{if(serial===previewSerial)previewBusy.value=false}
}
async function copyPreview(){
  try{await navigator.clipboard.writeText(previewYaml.value);push.success({message:tr('copied')})}
  catch(e){notify(e)}
}
const source=computed(()=>model.value.subClashExt)
const parsedConfig=computed(()=>{
  try{return {data:readConfig(source.value),error:''}}
  catch(e){return {data:{} as Mapping,error:message(e)}}
})
const config=computed(()=>parsedConfig.value.data)
const parseError=computed(()=>parsedConfig.value.error)
const noDefault=computed(()=>model.value.subClashNoDefGrp==='true')
const targets=computed(()=>names(config.value,noDefault.value))
const client=ref('Mihomo')
const issues=computed(()=>parseError.value?[]:[...validate(config.value,noDefault.value,client.value.startsWith('Clash Mi')),...detailedValidation(config.value),...extraDiagnostics(config.value,client.value)])
const errorCount=computed(()=>issues.value.filter(x=>x.level==='error').length)
const issuePage=ref(1)
const issuePages=computed(()=>Math.max(1,Math.ceil(issues.value.length/30)))
const displayedIssues=computed(()=>issues.value.slice((issuePage.value-1)*30,issuePage.value*30))
watch(issuePages,n=>issuePage.value=Math.min(issuePage.value,n))
const undoStack=ref<string[]>([])
const redoStack=ref<string[]>([])
const flags=[
  {key:'subClashNoDefGrp',label:'setting.clashNoDefGrp'},
  {key:'subClashSprtAll',label:'setting.clashSprtAll'},
  {key:'subClashUdp',label:'setting.clashUdp'},
] as const
const generalKeys=['mixed-port','port','socks-port','redir-port','tproxy-port','allow-lan','bind-address','mode','log-level','ipv6','unified-delay','tcp-concurrent','find-process-mode','external-controller','secret','geo-auto-update','geo-update-interval','geodata-mode','geodata-loader','geosite-matcher','global-ua','profile','geox-url']
const generalKeySet=new Set(generalKeys)
const reservedKeys=new Set([...generalKeys,'tun','dns','hosts','rules','sub-rules','proxy-groups','proxy-providers','rule-providers','proxies'])
const generalFields=schema.RawConfig!.filter(f=>generalKeySet.has(f.key))
const advancedFields=schema.RawConfig!.filter(f=>!reservedKeys.has(f.key))
const advancedConfig=computed(()=>Object.fromEntries(Object.entries(config.value).filter(([k])=>!reservedKeys.has(k))) as Mapping)
const query=ref('')
const groups=computed(()=>asList(config.value['proxy-groups']))
const staticProxies=computed(()=>asList(config.value.proxies))
const ruleProviders=computed(()=>asMap(config.value['rule-providers']))
const providerKey=computed(()=>section.value==='providers'?'rule-providers':'proxy-providers')
const providerFields=computed(()=>section.value==='providers'?schema.RuleProvider!:schema.ProxyProvider!)
const visibleProviders=computed(()=>Object.entries(asMap(config.value[providerKey.value])).filter(([k,v])=>contains(k+' '+JSON.stringify(v))))
const visibleGroups=computed(()=>groups.value.map((item,index)=>({item,index})).filter(x=>contains(JSON.stringify(x.item))))
const sampleNames=ref('')
const subSelection=ref('')
const newSub=ref('')
const subNames=computed(()=>Object.keys(asMap(config.value['sub-rules'])))
const subOptions=computed(()=>[{title:tr('mainRules'),value:''},...subNames.value.map(x=>({title:x,value:x}))])
const presets=['Private','LAN','Ads','CN','CATEGORY-IR','CATEGORY-VN','JP'].flatMap(region=>['DIRECT','REJECT'].map(policy=>({title:region+' → '+policy,value:'GEOIP,'+region+','+policy})))
const presetSelection=ref<string[]>([])
function addPresets(){
  try{
    let next=source.value
    const existing=new Set(strings(rules.value))
    const match=rules.value.findIndex(x=>typeof x==='string'&&parseRule(x).type==='MATCH')
    let index=match<0?rules.value.length:match
    for(const value of presetSelection.value)if(!existing.has(value)){
      next=insertValue(next,rulePath.value,index++,value);existing.add(value)
    }
    commit(next);presetSelection.value=[]
  }catch(e){notify(e)}
}
const rulePath=computed<Path>(()=>subSelection.value?['sub-rules',subSelection.value]:['rules'])
const rules=computed(()=>asList(getValue(config.value,rulePath.value)))
const filteredRules=computed(()=>rules.value.map((item,index)=>({item,index})).filter(x=>contains(String(x.item))))
const page=ref(1)
const pageSize=50
const pageCount=computed(()=>Math.max(1,Math.ceil(filteredRules.value.length/pageSize)))
const pagedRules=computed(()=>filteredRules.value.slice((page.value-1)*pageSize,page.value*pageSize))
const selected=ref<number[]>([])
const bulkPosition=ref(1)
const dragIndex=ref(-1)
const ruleOpen=ref(false)
const ruleIndex=ref(-1)
const ruleRaw=ref('')
const ruleBaseline=ref('')
const rulePosition=ref(1)
const inspectOpen=ref(false)
const inspectSerial=ref(0)
const inspectPath=ref<Path>([])
const inspectTitle=ref('')
const inspectFields=ref<Field[]>([])
const inspectDraft=ref('')
const inspectBaseline=ref('')
const inspectMap=ref(false)
const inspectName=ref('')
const inspectError=ref('')
const inspectOriginalName=ref<string|undefined>()
const deletePath=ref<Path|null>(null)
const deletionRefs=computed(()=>deletePath.value?entityReferences(config.value,deletePath.value):[])
const draftConfig=computed(()=>{try{return readConfig(inspectDraft.value)}catch{return {} as Mapping}})
const inspectValue=computed(()=>getValue(draftConfig.value,inspectPath.value))
const effectiveInspectFields=computed(()=>inspectPath.value[0]==='proxies'?proxyFields(asMap(inspectValue.value).type):inspectFields.value)
const draftTargets=computed(()=>names(draftConfig.value,noDefault.value))
const testDomain=ref('example.com')
const testNetwork=ref('tcp')
const testIP=ref('')
const testUnresolved=ref(false)
const testGeoKnown=ref(false)
const testGeoCodes=ref('')
const testGeoSiteKnown=ref(false)
const testGeoSites=ref('')
const testSourceIP=ref('')
const testPort=ref('')
const testSourcePort=ref('')
const testInPort=ref('')
interface GeoLookup {ipCodes?:string[];sourceIPCodes?:string[];sites:Record<string,boolean>;ipAvailable:boolean;siteAvailable:boolean}
const geoResult=ref<GeoLookup|null>(null)
const geoBusy=ref(false)
const geoMessage=ref('')
let geoSerial=0
function clearGeo(){geoSerial++;geoResult.value=null;geoBusy.value=false;geoMessage.value=''}
watch([testIP,testSourceIP,testDomain,source,client],clearGeo)
onBeforeUnmount(clearGeo)
async function lookupGeo(){
  clearGeo()
  const serial=geoSerial
  geoBusy.value=true
  try{
    const sites=geoSiteCategories(config.value)
    const result=await HttpUtils.post<GeoLookup>('api/clash-geo',{ip:testIP.value,sourceIP:testSourceIP.value,domain:testDomain.value,sites:sites.slice(0,32)},{headers:{'Content-Type':'application/json'}})
    if(serial!==geoSerial)return
    if(!result.success||!result.obj)throw new Error(tr('geoUnavailable'))
    geoResult.value=result.obj
    geoMessage.value=!result.obj.ipAvailable&&!result.obj.siteAvailable?tr('geoUnavailable'):tr('geoLoaded')
  }catch(e){if(serial===geoSerial)geoMessage.value=message(e)}
  finally{if(serial===geoSerial)geoBusy.value=false}
}
const canLookupGeo=computed(()=>client.value==='Mihomo' && (config.value['geodata-mode']===undefined || config.value['geodata-mode']===false))
const destinationGeoCodes = computed(() => {
  if (testGeoKnown.value) return testGeoCodes.value.split(',').map(x => x.trim()).filter(Boolean)
  if (canLookupGeo.value) return geoResult.value?.ipCodes
  return undefined
})
const destinationGeoSites = computed(() => {
  if (testGeoSiteKnown.value) return testGeoSites.value.split(',').map(x => x.trim()).filter(Boolean)
  return undefined
})
const simulation = computed(() => simulatePacket(config.value, {
  domain: testDomain.value, network: testNetwork.value, ip: testIP.value,
  unresolvedIP: testUnresolved.value && !testIP.value,
  geoIP: destinationGeoCodes.value, geoSite: destinationGeoSites.value,
  sourceGeoIP: canLookupGeo.value ? geoResult.value?.sourceIPCodes : undefined,
  siteMatches: canLookupGeo.value ? geoResult.value?.sites : undefined,
  sourceIP: testSourceIP.value,
  port: testPort.value === '' ? undefined : Number(testPort.value),
  sourcePort: testSourcePort.value === '' ? undefined : Number(testSourcePort.value),
  inPort: testInPort.value === '' ? undefined : Number(testInPort.value),
}))
const graph=computed(()=>groupGraph(config.value))
const bulkOpen=ref(false)
const bulkAction=ref('target')
const bulkTarget=ref('')
const bulkList=ref('')
const importOpen=ref(false)
const importText=ref('')
const importUnique=ref(true)
const importPreview=computed(()=>parseImport(importText.value))
const otherLists=computed(()=>subOptions.value.filter(x=>x.value!==subSelection.value))
const historyOpen=ref(false)
const historyBaseline=ref(source.value)
const historyChanges=computed(()=>{
  try{
    const before=readConfig(historyBaseline.value),after=config.value
    return [...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k])).map(k=>({key:k,before:Array.isArray(before[k])?before[k].length:null,after:Array.isArray(after[k])?after[k].length:null}))
  }catch{return []}
})
function applyBulk(){
  try{
    const destination: Path = bulkList.value ? ['sub-rules', bulkList.value] : ['rules']
    const next=bulkAction.value==='target'?retargetRules(source.value,rulePath.value,selected.value,bulkTarget.value):transferRules(source.value,rulePath.value,destination,selected.value,bulkAction.value==='copy')
    commit(next);bulkOpen.value=false
  }catch(e){notify(e)}
}
function applyImport(){
  if(importPreview.value.invalid.length)return
  try{commit(importRules(source.value,rulePath.value,importPreview.value.rules,importUnique.value));importOpen.value=false;importText.value=''}catch(e){notify(e)}
}
function startBulk(){bulkAction.value='target';bulkTarget.value='';bulkList.value=otherLists.value[0]?.value??'';bulkOpen.value=true}
function selectFiltered(){selected.value=filteredRules.value.map(x=>x.index)}
const generatedConfig=computed(()=>{try{return previewYaml.value?readConfig(previewYaml.value):null}catch{return null}})
const actualGroups=computed(()=>generatedConfig.value?groupGraph(generatedConfig.value):[])
const actualIssues=computed(()=>generatedConfig.value?[...validate(generatedConfig.value,true,client.value.startsWith('Clash Mi')),...detailedValidation(generatedConfig.value),...extraDiagnostics(generatedConfig.value,client.value)]:[])


watch(section,()=>{query.value='';selected.value=[];page.value=1})
watch([query,subSelection],()=>{selected.value=[];page.value=1})
watch(pageCount,x=>{page.value=Math.min(page.value,x)})
watch(subNames,list=>{if(subSelection.value&&!list.includes(subSelection.value))subSelection.value=''})
function message(e:unknown){return e instanceof Error?e.message:String(e)}
function notify(e:unknown){push.error({message:message(e),duration:5000})}
function contains(text:string){return text.toLowerCase().includes(String(query.value??'').toLowerCase())}
function commit(next:string) {
  if(next===source.value)return
  undoStack.value.push(source.value)
  if(undoStack.value.length>60)undoStack.value.shift()
  redoStack.value=[]
  model.value.subClashExt=next
  selected.value=[]
}
function mutate(op:(s:string)=>string) {try{commit(op(source.value))}catch(e){notify(e)}}
function set(path:Path,value:Value){mutate(s=>setValue(s,path,value))}
function remove(path:Path){
  if(entityName(config.value,path)!==undefined && entityReferences(config.value,path).length){deletePath.value=path;return}
  mutate(s=>deleteValue(s,path))
}
function confirmDelete(){
  const path=deletePath.value
  deletePath.value=null
  if(path)mutate(s=>deleteValue(s,path))
}
function insert(path:Path,index:number,value:Value){mutate(s=>insertValue(s,path,index,value))}
function move(path:Path,from:number,to:number){mutate(s=>moveValue(s,path,from,to))}
function undo(){
  const old=undoStack.value.pop()
  if(old===undefined)return
  redoStack.value.push(source.value);model.value.subClashExt=old;selected.value=[]
}
function redo(){
  const next=redoStack.value.pop()
  if(next===undefined)return
  undoStack.value.push(source.value);model.value.subClashExt=next;selected.value=[]
}
function saveEditor(text:string) {
  try{checkRawYaml(text);commit(text);editorOpen.value=false}catch(e){notify(e)}
}
async function copyYaml(){
  try{await navigator.clipboard.writeText(source.value||defaultConfig);push.success({message:tr('copied')})}
  catch(e){notify(e)}
}
function uniqueName(base:string,existing:string[]){
  if(!existing.includes(base))return base
  let i=2
  while(existing.includes(base+' '+i))i++
  return base+' '+i
}
function previewGroup(item:Value){return groupPreview(config.value,asMap(item),model.value.subClashSprtAll==='true',sampleNames.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean))}
const parsedVisible=computed(()=>new Map(pagedRules.value.map(({item})=>[item,parseRule(typeof item==='string'?item:'')])))
function parsed(item:Value){return parsedVisible.value.get(item)??parseRule(typeof item==='string'?item:'')}
function openInspect(path:Path,fields:Field[]|undefined,title:string,map=false,draft=source.value){
  inspectSerial.value++
  inspectBaseline.value=source.value
  inspectOriginalName.value=entityName(readConfig(draft),path)
  inspectDraft.value=draft
  inspectPath.value=path
  inspectFields.value=fields??[]
  inspectTitle.value=title
  inspectMap.value=map
  inspectName.value=map?String(path.at(-1)):''
  inspectError.value=''
  inspectOpen.value=true
}
function draftChange(op:(s:string)=>string){try{inspectDraft.value=op(inspectDraft.value);inspectError.value=''}catch(e){inspectError.value=message(e)}}
function draftSet(path:Path,value:Value){draftChange(s=>setValue(s,path,value))}
function draftGroupSet(path:Path,value:Value){
  if (['proxies','use'].includes(String(path.at(-1))) && Array.isArray(value) && value.every(item=>typeof item==='string')) {
    draftChange(s=>setGroupMembers(s,path,value as string[]))
  } else draftSet(path,value)
}
function draftRemove(path:Path){draftChange(s=>deleteValue(s,path))}
function draftInsert(path:Path,index:number,value:Value){draftChange(s=>insertValue(s,path,index,value))}
function draftMove(path:Path,from:number,to:number){draftChange(s=>moveValue(s,path,from,to))}
function applyInspect(){
  try{
    if (source.value !== inspectBaseline.value) throw new Error(tr('draftChanged'))
    let next=inspectDraft.value
    const name=inspectMap.value?inspectName.value.trim():entityName(readConfig(next),inspectPath.value)
    if(name!==undefined && name!==inspectOriginalName.value)next=renameEntity(next,inspectPath.value,name,inspectOriginalName.value)
    else if(name===undefined && inspectOriginalName.value!==undefined)throw new Error('Entity name is required')
    readDocument(next)
    commit(next)
    inspectOpen.value=false
  }catch(e){inspectError.value=message(e)}
}
function newGroup(){
  try{
    const index=groups.value.length
    const name=uniqueName('Group',targets.value)
    const draft=insertValue(source.value,['proxy-groups'],index,newGroupValue(name))
    openInspect(['proxy-groups',index],schema.Group,tr('addGroup'),false,draft)
  }catch(e){notify(e)}
}
function cloneGroup(index:number){
  const g=asMap(groups.value[index])
  const name=uniqueName(scalarText(g.name,'Group')+' copy',targets.value)
  insert(['proxy-groups'],index+1,{...g,name})
}
function newProvider(){
  try{
    const key=providerKey.value
    const name=uniqueName('provider',Object.keys(asMap(config.value[key])))
    const value:Mapping=key==='rule-providers'?{type:'http',behavior:'domain',format:'mrs',url:'',interval:86400}:{type:'http',url:'',interval:3600}
    const draft=setValue(source.value,[key,name],value)
    openInspect([key,name],providerFields.value,tr(section.value),true,draft)
  }catch(e){notify(e)}
}
function newProxy(){
  try{
    const i=staticProxies.value.length
    const draft=insertValue(source.value,['proxies'],i,{name:uniqueName('proxy',targets.value),type:'socks5',server:'',port:1080})
    openInspect(['proxies',i],[],tr('sources'),false,draft)
  }catch(e){notify(e)}
}
function addSub(){
  const name=newSub.value.trim()
  if(!name||subNames.value.includes(name))return
  try{commit(setValue(source.value,['sub-rules',name],[]));subSelection.value=name;newSub.value=''}
  catch(e){notify(e)}
}
function removeSub(){remove(['sub-rules',subSelection.value])}
function openRule(index:number){
  ruleBaseline.value=source.value
  ruleIndex.value=index
  const match=rules.value.findIndex(x=>typeof x==='string'&&parseRule(x).type==='MATCH')
  let position=rules.value.length+1
  if(match>=0) position=match+1
  if(index>=0) position=index+1
  rulePosition.value=position
  ruleRaw.value=index>=0?String(rules.value[index]):'DOMAIN-SUFFIX,example.invalid,DIRECT'
  ruleOpen.value=true
}
function applyRule(raw:string,position:number){
  try{
    if (source.value !== ruleBaseline.value) throw new Error(tr('draftChanged'))
    let next=source.value
    if(ruleIndex.value===-1)next=insertValue(next,rulePath.value,position-1,raw)
    else{
      next=setValue(next,[...rulePath.value,ruleIndex.value],raw)
      next=moveValue(next,rulePath.value,ruleIndex.value,position-1)
    }
    commit(next);ruleOpen.value=false
  }catch(e){notify(e)}
}
function selectRule(index:number,value:boolean){selected.value=value?[...new Set([...selected.value,index])]:selected.value.filter(i=>i!==index)}
function bulkRemove(){mutate(s=>deleteSelected(s,rulePath.value,selected.value))}
function bulkMove(){mutate(s=>moveSelected(s,rulePath.value,selected.value,Number(bulkPosition.value)-1))}
function dropRule(index:number){
  if(dragIndex.value>=0) move(rulePath.value,dragIndex.value,index)
  dragIndex.value=-1
}
</script>

<style scoped>
.clash-constructor { display: grid; grid-template-columns:minmax(0,1fr); gap: 12px; min-width: 0; }
.clash-head,.clash-panel,.clash-tile,.clash-rule { min-width:0; overflow:hidden; }
.clash-toolbar { display:flex; align-items:center; flex-wrap:wrap; gap:8px; padding:10px; min-width:0; }
.clash-heading { flex:1 1 155px; }
.clash-toolbar > :deep(.v-input) { flex:1 1 140px; min-width:120px; }
.clash-toolbar > :deep(.v-btn) { max-width:100%; }
.clash-toolbar > :deep(.v-btn .v-btn__content) { white-space:normal; }
.clash-tabs { border-top: 1px solid rgba(var(--v-border-color),var(--v-border-opacity)); }
.clash-grid,.clash-cards { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr)); gap:12px; }
.clash-panel :deep(.v-card-text) { min-width:0; }
.clash-tile { padding:12px; display:grid; gap:9px; align-content:start; }
.clash-tile-title { display:flex; align-items:center; flex-wrap:wrap; gap:8px; overflow-wrap:anywhere; }
.clash-facts { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:6px; }
.clash-facts > div { padding:8px; border-radius:6px; background:rgba(var(--v-theme-on-surface),.045); min-width:0; display:grid; gap:4px; overflow-wrap:anywhere; }
.clash-facts small { opacity:.65; font-size:.72rem; }
.clash-tile-actions { display:flex; align-items:center; flex-wrap:wrap; gap:2px; min-width:0; }
.clash-navigation { display:flex; align-items:center; gap:4px; flex-wrap:wrap; }
.clash-navigation .clash-tabs { flex:1 1 200px; min-width:0; border-top:0; }
.clash-navigation > :deep(.v-btn) { max-width:100%; height:auto; min-height:36px; }
.clash-navigation :deep(.v-btn__content) { white-space:normal; }
.clash-rule-table { width:100%; max-width:100%; min-width:0; }
.clash-rule-table :deep(table) { min-width:780px; }
.clash-rule-index { display:flex; align-items:center; gap:4px; font-variant-numeric:tabular-nums; white-space:nowrap; }
.clash-rule-index :deep([draggable=true]) { cursor:grab; }
.clash-rule-type { min-width:115px; }
.clash-rule-value { min-width:220px; max-width:460px; overflow-wrap:anywhere; font-family:monospace; }
.clash-rule-value .text-caption { display:block; }
.clash-rule-target { min-width:120px; max-width:200px; overflow-wrap:anywhere; }
.clash-rule-table .clash-tile-actions { flex-wrap:nowrap; }
.clash-group-members { display:grid; gap:8px; overflow-wrap:anywhere; }
.clash-group-members span { opacity:.65; font-size:.8rem; }
.clash-proxy { border-bottom:1px solid rgba(var(--v-border-color),var(--v-border-opacity)); margin-bottom:5px; }
.clash-inspector { padding:16px; display:grid; gap:12px; }
html[data-sui-nodes] .clash-tile { border-inline-start:3px solid var(--nodes-accent); border-radius:5px 12px 12px 5px; }
html[data-sui-nodes] .clash-facts > div { background:var(--nodes-bg); }
@media(max-width:480px) {
  .clash-toolbar { padding:8px 0; }
  .clash-head .clash-toolbar { padding:8px; }
}
.clash-inspection-row { border-bottom: 1px solid rgba(var(--v-border-color),var(--v-border-opacity)); padding-block: 12px; overflow-wrap:anywhere; }
</style>
