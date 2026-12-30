<template>
  <v-overlay
    :model-value="loading"
    persistent
    content-class="text-center"
    class="align-center justify-center"
  >
    <v-progress-circular
      indeterminate
      size="64"
    />
    <br>
    {{ $t('loading') }}
  </v-overlay>
  <Message />
  <router-view />
</template>

<script lang="ts" setup>
import Message from '@/components/message.vue'
import { inject, ref, Ref, watchEffect, onBeforeUnmount } from 'vue'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import '@/themes/nodes/index.css'
import { projectName } from '@/config/project'

const loading:Ref = inject('loading')?? ref(false)
const { isNodes } = useThemeSwitcher()
watchEffect(() => document.documentElement.toggleAttribute('data-sui-nodes', isNodes.value))
onBeforeUnmount(() => { delete document.documentElement.dataset.suiNodes })

// Change page title
document.title = projectName + ' ' + document.location.hostname
</script>

<style>
.v-overlay .v-list-item,
.v-field__input {
  direction: ltr;
}

/* Similar client and group names may differ only at the end. */
.client-name-list .v-list-item-title {
  white-space: normal;
  overflow-wrap: anywhere;
}

/* All fields of the row are switched off in the options menu. */
.v-row:empty {
  display: none;
}
</style>
