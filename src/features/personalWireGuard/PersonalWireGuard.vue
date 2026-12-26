<template>
  <section class="wg my-4">
    <v-divider class="mb-3" />
    <v-btn
      v-if="!saved"
      variant="tonal"
      prepend-icon="mdi-shield-key-outline"
      :loading="pending"
      data-testid="wg-open"
      @click="load"
    >
      {{ t('personalWG.title') }}
    </v-btn>
    <template v-else>
      <div class="d-flex align-center flex-wrap ga-2">
        <h3 class="text-subtitle-1 font-weight-medium">
          {{ t('personalWG.title') }}
        </h3>
        <v-spacer />
        <v-btn
          v-if="!draft"
          variant="tonal"
          size="small"
          color="primary"
          prepend-icon="mdi-plus"
          data-testid="wg-add"
          @click="edit('add')"
        >
          {{ t('actions.add') }}
        </v-btn>
      </div>
      <p class="text-body-2 text-medium-emphasis my-2">
        {{ t('personalWG.scope') }}
      </p>
      <template v-if="!draft">
        <article
          v-for="profile in saved.profiles"
          :key="profile.id"
          class="border rounded pa-3 my-2"
        >
          <strong><bdi>#{{ profile.id }} · {{ profile.name }}</bdi></strong>
          <div
            class="text-body-2 mt-1"
            dir="ltr"
          >
            <div>Endpoint · {{ profile.endpoint }}</div>
            <div>Address · {{ profile.addresses.join(', ') }}</div>
            <div>AllowedIPs · {{ profile.allowedIPs.join(', ') }}</div>
            <div v-if="profile.dns.length">
              DNS · {{ profile.dns.join(', ') }}
            </div>
            <div class="d-flex flex-wrap ga-3">
              <span>PSK · <bdi>{{ t(profile.hasPSK ? 'yes' : 'no') }}</bdi></span>
              <span v-if="profile.mtu != null">MTU · {{ profile.mtu }}</span>
              <span v-if="profile.keepalive != null">PersistentKeepalive · {{ profile.keepalive }}</span>
            </div>
            <div v-if="profile.options.length">
              {{ profile.options.join(' · ') }}
            </div>
          </div>
          <div class="d-flex flex-wrap ga-1 mt-2">
            <v-btn
              v-for="action in actions"
              :key="action"
              size="small"
              variant="text"
              :color="action === 'delete' ? 'error' : 'primary'"
              :data-testid="'wg-' + action + '-' + profile.id"
              @click="edit(action, profile)"
            >
              {{ t(action === 'delete' ? 'actions.del' : 'personalWG.' + action) }}
            </v-btn>
          </div>
        </article>
      </template>
      <div
        v-else
        class="border rounded pa-3"
      >
        <bdi v-if="draft.profile">#{{ draft.profile.id }} · {{ draft.profile.name }}</bdi>
        <p
          v-if="draft.mode === 'delete'"
          class="text-body-2 mt-1"
        >
          {{ t('personalWG.confirm') }}
        </p>
        <template v-else>
          <v-text-field
            v-model="draft.name"
            :label="t('personalWG.name')"
            class="mt-3"
            density="compact"
            hide-details
            autocomplete="off"
            :disabled="pending"
            data-testid="wg-name"
          />
          <template v-if="needsFile">
            <v-file-input
              v-model="draft.file"
              accept=".conf,.ini,.txt"
              :label="t('personalWG.file')"
              class="mt-3"
              density="compact"
              hide-details
              :disabled="pending"
              data-testid="wg-file"
            />
            <p class="text-body-2 mt-2">
              {{ t('personalWG.upload') }}
              {{ t('personalWG.experimentalAWG') }}
            </p>
          </template>
        </template>
        <div class="d-flex justify-end flex-wrap ga-2 mt-3">
          <v-btn
            variant="text"
            size="small"
            :disabled="pending"
            data-testid="wg-cancel"
            @click="edit()"
          >
            {{ t('actions.close') }}
          </v-btn>
          <v-btn
            variant="tonal"
            size="small"
            :color="draft.mode === 'delete' ? 'error' : 'primary'"
            :disabled="!ready"
            :loading="pending"
            data-testid="wg-submit"
            @click="submit"
          >
            {{ t(draft.mode === 'delete' ? 'actions.del' : 'personalWG.save') }}
          </v-btn>
        </div>
      </div>
    </template>
    <v-alert
      v-if="problem"
      type="warning"
      variant="tonal"
      density="compact"
      class="mt-2"
      data-testid="wg-error"
    >
      {{ t('personalWG.' + problem) }}
    </v-alert>
  </section>
</template>

<script lang="ts" setup>
import { useI18n } from 'vue-i18n'
import { useProfiles } from './useProfiles'

const props = defineProps<{ clientId: number; createdAt?: number }>()
const emit = defineEmits<{ changed: [] }>()
const { t } = useI18n()
const actions = ['rename', 'replace', 'delete'] as const
const { saved, pending, problem, draft, needsFile, ready, edit, load, submit } = useProfiles(props, () => emit('changed'))
</script>

<style scoped>
.wg { overflow-wrap: anywhere; }
.wg :deep(.v-btn) { max-width: 100%; height: auto; min-height: 36px; }
.wg :deep(.v-btn__content) { white-space: normal; }
</style>
