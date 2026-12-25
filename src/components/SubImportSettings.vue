<template>
  <div class="mt-6">
    <v-divider />
    <v-switch
      v-model="enabled"
      true-value="true"
      false-value="false"
      :label="$t('setting.appImport')"
      color="primary"
      :disabled="disabled"
      hide-details
    />
    <div class="text-body-2 mb-3">
      {{ $t('setting.appImportHint') }}
    </div>
    <v-alert
      v-if="invalid.length"
      type="error"
      class="mb-3"
    >
      {{ $t('setting.appCheck') }} {{ invalid.map(key => appNames[key]).join(', ') }}
    </v-alert>
    <v-alert
      v-if="!catalog"
      type="error"
    >
      {{ $t('error.invalidData') }}
      <v-btn
        v-if="original"
        :disabled="disabled"
        @click="source = defaults"
      >
        {{ $t('setting.appRestore') }}
      </v-btn>
    </v-alert>
    <template v-else-if="enabled === 'true' || invalid.length">
      <div
        v-for="app in availableApps(catalog)"
        :key="app"
        :data-testid="'import-' + app"
        class="mb-3"
      >
        <v-switch
          :model-value="!catalog[app]?.disabled"
          :label="appNames[app]"
          :disabled="disabled || enabled !== 'true'"
          color="primary"
          hide-details
          @update:model-value="source = updateImport(source, app, { disabled: !$event }, defaults)"
        />
        <p
          v-if="app === 'shadowrocket'"
          class="text-body-2 mb-2"
        >
          {{ $t('setting.srImportHint') }}
        </p>
        <v-expansion-panels variant="accordion">
          <v-expansion-panel :title="$t('setting.appLinks')">
            <v-expansion-panel-text>
              <p class="mb-4 text-body-2">
                {{ $t('setting.appLinksHint') }}
              </p>
              <v-row dense>
                <v-col
                  v-for="(label, field) in fields(app)"
                  :key="field"
                  cols="12"
                  :md="field === 'launch' ? 12 : 6"
                >
                  <v-select
                    v-if="app === 'shadowrocket' && field === 'launch'"
                    data-testid="sr-launch-mode"
                    :model-value="catalog[app]?.launch"
                    :label="$t('setting.srLaunch')"
                    :items="launchChoices"
                    :disabled="disabled"
                    :error-messages="errorFor(app, field)"
                    :hint="$t('setting.srLaunchHint')"
                    persistent-hint
                    @update:model-value="edit(app, field, $event)"
                  />
                  <v-text-field
                    v-else
                    :model-value="catalog[app]?.[field] ?? ''"
                    :label="label"
                    :disabled="disabled"
                    :error-messages="errorFor(app, field)"
                    :clearable="field !== 'launch'"
                    hide-details="auto"
                    :hint="field === 'launch' ? launchHint(app) : ''"
                    :persistent-hint="field === 'launch'"
                    dir="ltr"
                    autocomplete="off"
                    @update:model-value="edit(app, field, $event)"
                  />
                </v-col>
              </v-row>
              <v-btn
                v-if="original?.[app]"
                class="mt-3"
                variant="outlined"
                :disabled="disabled"
                @click="source = restoreApp(source, defaults, app)"
              >
                {{ $t('setting.appRestore') }}
              </v-btn>
            </v-expansion-panel-text>
          </v-expansion-panel>
        </v-expansion-panels>
      </div>
    </template>
  </div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { appNames, availableApps, importView, platforms, readImports, shadowrocketLaunch, updateImport, restoreApp, validLaunch, validDownload, type AppKey, type LinkKey } from './subImport'

const props = defineProps<{ disabled: boolean; defaults: string; invalid: AppKey[] }>()
const source = defineModel<string>({ required: true })
const enabled = defineModel<string>('enabled', { required: true })
const { t } = useI18n()
const original = computed(() => readImports(props.defaults))
const catalog = computed(() => importView(source.value, props.defaults))
const launchChoices = computed(() => [
  { title: t('setting.srDirect'), value: shadowrocketLaunch.direct },
  { title: t('setting.srJune'), value: shadowrocketLaunch.june },
])

function launchHint(app: AppKey) {
  const pattern = original.value?.[app]?.launch
  return [t('setting.appLaunchHint'), pattern].filter(Boolean).join(' ')
}

function fields(app: AppKey): Partial<Record<LinkKey, string>> {
  return {
    ...platforms,
    more: t('setting.appMore'),
    ...(app !== 'clash' ? { us: 'App Store (US)', kz: 'App Store (KZ)' } : {}),
    launch: t('setting.appLaunch'),
  }
}

function edit(app: AppKey, field: LinkKey, value: string | null) {
  source.value = updateImport(source.value, app, { [field]: value?.trim() ?? '' }, props.defaults)
}

function errorFor(app: AppKey, field: LinkKey) {
  const value = catalog.value?.[app]?.[field] ?? ''
  if (field === 'launch') return validLaunch(app, value) ? '' : t('setting.appBadLaunch')
  return validDownload(value) ? '' : t('setting.appInvalid')
}
</script>
