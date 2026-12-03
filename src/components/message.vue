<template>
  <Notivue v-slot="item">
    <NotivueSwipe :item="item">
      <Notification
        :item="item"
        :theme="theme"
        :dir="direction"
        :icons="outlinedIcons"
        :hide-close="!isModern"
        :close-aria-label="isModern ? $t('actions.close') : undefined"
        @click="!isModern && item.clear()"
      />
    </NotivueSwipe>
  </Notivue>
</template>

<script lang="ts" setup>
import { Notivue, Notification, NotivueSwipe, outlinedIcons, pastelTheme, darkTheme, useNotivue } from 'notivue'
import { computed, watch, onMounted } from 'vue'
import { useTheme, useDisplay } from 'vuetify'
import vuetify from '@/plugins/vuetify'

const Theme = useTheme()
const isModern = computed(() => Theme.global.name.value === 'modern')
const notificationConfig = useNotivue()
const { width } = useDisplay()
const classicLimit = notificationConfig.limit.value
const classicEnqueue = notificationConfig.enqueue.value
const modernLimit = computed(() => width.value < 600 ? 1 : 2)
const classicErrorDuration = notificationConfig.notifications.value.error.duration
const classicRejectDuration = notificationConfig.notifications.value['promise-reject'].duration
// Long diagnostics must remain readable until explicitly dismissed.
function applyNotificationConfig(modern: boolean) {
  notificationConfig.limit.value = modern ? modernLimit.value : classicLimit
  notificationConfig.enqueue.value = modern ? true : classicEnqueue
  notificationConfig.notifications.value = {
    ...notificationConfig.notifications.value,
    error: {
      ...notificationConfig.notifications.value.error,
      duration: modern ? Infinity : classicErrorDuration,
    },
    'promise-reject': {
      ...notificationConfig.notifications.value['promise-reject'],
      duration: modern ? Infinity : classicRejectDuration,
    },
  }
}
onMounted(() => applyNotificationConfig(isModern.value))
watch([isModern, modernLimit], ([modern]) => applyNotificationConfig(modern), { flush: 'post' })

const theme = computed(() =>{
  let currenTheme = Theme.global.name.value == "light" ? pastelTheme : darkTheme
  currenTheme = {
    ...currenTheme,
    '--nv-width': 'auto',
  }
  if (isModern.value) {
    return {
      ...currenTheme,
      '--nv-width': 'min(560px, calc(100vw - 40px))',
      '--nv-radius': '10px',
      '--nv-border-width': '1px',
      '--nv-global-bg': '#191c22',
      '--nv-global-fg': '#e1e2e8',
      '--nv-global-border': '#363b46',
      '--nv-error-bg': '#261d25',
      '--nv-error-fg': '#f4d7da',
      '--nv-error-accent': '#ef8c94',
      '--nv-error-border': '#62404a',
      '--nv-success-bg': '#192722',
      '--nv-success-fg': '#d7eae2',
      '--nv-success-accent': '#63c9a0',
      '--nv-success-border': '#36564a',
    }
  }
  return currenTheme
})

const direction = computed(() => {
  return vuetify.locale.isRtl ? 'rtl' : 'ltr'
})
</script>

<style>
:root {
  --nv-z: 10020;
}

</style>