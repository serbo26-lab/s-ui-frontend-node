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
      v-if="!catalog"
      type="error"
      :text="$t('error.invalidData')"
    />
    <template v-else-if="enabled === 'true'">
      <div
        v-for="(name, app) in appNames"
        :key="app"
        class="mb-3"
      >
        <v-switch
          :model-value="!catalog[app].disabled"
          :label="name"
          :disabled="disabled"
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
                    :rules="field === 'launch' ? [] : [checkLink]"
                    :hint="field === 'launch' ? $t('setting.appLaunchHint') : ''"
                    :persistent-hint="field === 'launch'"
                    dir="ltr"
                    autocomplete="off"
                    clearable
                    @update:model-value="edit(app, field, $event)"
                  />
                </v-col>
              </v-row>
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
import { appNames, platforms, readImports, updateImport, validDownload, type AppKey, type LinkKey } from './subImport'

defineProps<{ disabled: boolean }>()
const source = defineModel<string>({ required: true })
const enabled = defineModel<string>('enabled', { required: true })
const { t } = useI18n()
const catalog = computed(() => readImports(source.value))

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

function checkLink(value: string | null) {
  return validDownload(value?.trim() ?? '') || t('setting.appInvalid')
}
</script>
