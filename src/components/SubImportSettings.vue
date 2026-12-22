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
        v-if="defaults"
        :disabled="disabled"
        @click="source = defaults"
      >
        {{ $t('setting.appRestore') }}
      </v-btn>
    </v-alert>
    <template v-else-if="enabled === 'true' || invalid.length">
      <div
        v-for="(name, app) in appNames"
        :key="app"
        class="mb-3"
      >
        <v-switch
          :model-value="!catalog[app].disabled"
          :label="name"
          :disabled="disabled || enabled !== 'true'"
          color="primary"
          hide-details
          @update:model-value="source = updateImport(source, app, { disabled: !$event })"
        />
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
                  <v-text-field
                    :model-value="catalog[app][field] ?? ''"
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
                v-if="defaults"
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
import { appNames, platforms, readImports, updateImport, restoreApp, validLaunch, validDownload, type AppKey, type LinkKey } from './subImport'

const props = defineProps<{ disabled: boolean; defaults: string; invalid: AppKey[] }>()
const source = defineModel<string>({ required: true })
const enabled = defineModel<string>('enabled', { required: true })
const { t } = useI18n()
const catalog = computed(() => readImports(source.value))

function launchHint(app: AppKey) {
  const pattern = readImports(props.defaults)?.[app].launch
  return [t('setting.appLaunchHint'), pattern].filter(Boolean).join(' ')
}

function fields(app: AppKey): Partial<Record<LinkKey, string>> {
  return {
    ...platforms,
    more: t('setting.appMore'),
    ...(app === 'happ' ? { us: 'App Store (US)', kz: 'App Store (KZ)' } : {}),
    launch: t('setting.appLaunch'),
  }
}

function edit(app: AppKey, field: LinkKey, value: string | null) {
  source.value = updateImport(source.value, app, { [field]: value?.trim() ?? '' })
}

function errorFor(app: AppKey, field: LinkKey) {
  const value = catalog.value?.[app][field] ?? ''
  if (field === 'launch') return validLaunch(app, value) ? '' : t('setting.appBadLaunch')
  return validDownload(value) ? '' : t('setting.appInvalid')
}
</script>
