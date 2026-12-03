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
import { inject, onBeforeUnmount, onMounted, ref, Ref, watchEffect } from 'vue'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import '@/themes/modern.css'
import '@/themes/modern-visual.css'
import { activateModernIcon } from '@/themes/modernKeyboard'

const loading:Ref = inject('loading')?? ref(false)
const { isModern } = useThemeSwitcher()

// Include teleported dialogs, menus and the login route in the same scope.
watchEffect(() => document.documentElement.toggleAttribute('data-sui-modern', isModern.value))
onMounted(() => document.addEventListener('keydown', activateModernIcon))
onBeforeUnmount(() => {
  document.removeEventListener('keydown', activateModernIcon)
  document.documentElement.removeAttribute('data-sui-modern')
})

// Change page title
document.title = "S-UI " + document.location.hostname
</script>

<style>
.v-overlay .v-list-item,
.v-field__input {
  direction: ltr;
}
</style>