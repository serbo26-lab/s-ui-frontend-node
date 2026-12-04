<template>
  <v-app-bar
    :elevation="isNodes ? 0 : 5"
    :order="isNodes ? 0 : undefined"
    :height="isNodes ? 50 : undefined"
    :class="{ 'nodes-header': isNodes, 'nodes-header--dock': showInlineDock }"
  >
    <v-btn
      v-if="isNodes"
      :aria-label="$t('a11y.menu')"
      :aria-expanded="displayDrawer"
      icon="mdi-menu"
      variant="text"
      @click="$emit('toggleDrawer')"
    />
    <v-icon
      v-else-if="isMobile"
      :aria-label="$t('a11y.menu')"
      icon="mdi-menu"
      @click="$emit('toggleDrawer')"
    />
    <span
      v-else
      style="width: 24px"
    />
    <v-app-bar-title
      :text="isNodes ? undefined : $t(<string>route.name)"
      class="align-center"
      :class="isNodes ? 'text-start' : 'text-center'"
    >
      <span
        v-if="isNodes"
        class="nodes-brand"
      ><v-icon
        icon="mdi-lan"
        size="20"
      /><strong>S-UI</strong><span> / sing-box</span></span>
    </v-app-bar-title>
    <NodesDock
      v-if="showInlineDock"
      :items="menu"
      class="nodes-dock-inline"
    />
    <!-- A stopped core is invisible from the panel otherwise, and the flag
         survives a reboot, so it has to be said on every page. -->
    <v-chip
      v-if="maintenance"
      v-tooltip="$t('setting.maintenanceOnHint')"
      color="warning"
      variant="flat"
      density="comfortable"
      prepend-icon="mdi-wrench"
      class="mr-2"
      :class="{ 'nodes-status-chip': isNodes }"
      :aria-label="$t('setting.maintenance')"
    >
      <span>{{ $t('setting.maintenance') }}</span>
    </v-chip>
    <v-chip
      v-if="update"
      v-tooltip="$t('update.hint', { current: update.current })"
      color="info"
      variant="flat"
      density="comfortable"
      prepend-icon="mdi-update"
      class="mr-2"
      :class="{ 'nodes-status-chip': isNodes }"
      :aria-label="$t('update.available', { version: update.latest })"
      @click="Data().updateVisible = true"
    >
      <span>{{ $t('update.available', { version: update.latest }) }}</span>
    </v-chip>
    <v-btn
      v-tooltip="$t('donate')"
      :aria-label="$t('donate')"
      icon
      variant="text"
      href="https://donate.alireza0.dev"
      target="_blank"
      rel="noopener"
      class="donate-btn"
    >
      <v-icon
        icon="mdi-heart"
        color="red"
        size="1.5em"
      />
    </v-btn>
    <v-menu>
      <template #activator="{ props }">
        <v-btn
          :aria-label="$t('a11y.language')"
          icon
          v-bind="props"
        >
          <v-icon>mdi-translate</v-icon>
        </v-btn>
      </template>
      <v-list>
        <v-list-item
          v-for="lang in languages"
          :key="lang.value"
          :active="isActiveLocale(lang.value)"
          @click="changeLocale(lang.value)"
        >
          <v-list-item-title>{{ lang.title }}</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-menu>
    <NodesPalette v-if="isNodes" />
    <v-menu>
      <template #activator="{ props }">
        <v-btn
          :aria-label="$t('a11y.theme')"
          icon
          v-bind="props"
        >
          <v-icon>mdi-theme-light-dark</v-icon>
        </v-btn>
      </template>
      <v-list>
        <v-list-item
          v-for="th in themes"
          :key="th.value"
          :prepend-icon="th.icon"
          :active="isActiveTheme(th.value)"
          @click="changeTheme(th.value)"
        >
          <v-list-item-title>{{ $t(`theme.${th.value}`) }}</v-list-item-title>
        </v-list-item>
      </v-list>
    </v-menu>
  </v-app-bar>
</template>

<script lang="ts" setup>
import { useLocale } from 'vuetify'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { languages } from '@/locales'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import NodesPalette from '@/themes/nodes/components/PaletteEditor.vue'
import NodesDock from '@/themes/nodes/components/Dock.vue'
import { menu } from './navigation'
import { computed } from 'vue'
import Data from '@/store/modules/data'

const barProps = defineProps<{ isMobile: boolean, displayDrawer: boolean, inlineDock: boolean }>()
defineEmits<{ toggleDrawer: [] }>()

const route = useRoute()
const { locale: i18nLocale } = useI18n()
const vuetifyLocale = useLocale()
const { themes, changeTheme, isActiveTheme, isNodes } = useThemeSwitcher()

const showInlineDock = computed(() => isNodes.value && !barProps.isMobile && !barProps.displayDrawer && barProps.inlineDock)

const changeLocale = (l: string) => {
  i18nLocale.value = l
  vuetifyLocale.current.value = l
  localStorage.setItem('locale', l)
  window.location.reload()
}
const isActiveLocale = (l: string) => i18nLocale.value === l
const maintenance = computed((): boolean => Data().maintenance)
const update = computed(() => Data().update)
</script>
