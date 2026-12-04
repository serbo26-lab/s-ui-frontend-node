<template>
  <template v-if="isNodes && !isMobile">
    <NodesNavigation
      v-if="displayDrawer || !inlineDock"
      :compact="!displayDrawer"
      :items="menu"
      @logout="Logout"
    />
  </template>
  <v-navigation-drawer
    v-else
    v-model="showDrawer"
    :temporary="isMobile"
    :expand-on-hover="!isMobile"
    :rail="!isMobile"
    :width="isNodes ? 232 : undefined"
    :permanent="!isMobile"
    @click="isMobile ? $emit('toggleDrawer') : null"
  >
    <v-list-item
      height="63"
      prepend-avatar="@/assets/logo.svg"
      title="S-UI"
    >
      <template
        v-if="isMobile"
        #append
      >
        <v-icon icon="mdi-close" />
      </template>
    </v-list-item>

    <v-divider />

    <v-list
      density="compact"
      nav
    >
      <template
        v-for="item in menu"
        :key="item.title"
      >
        <v-list-subheader
          v-if="isNodes && nodesSectionStarts[item.path]"
          class="nodes-nav-section"
        >
          {{ $t(nodesSectionStarts[item.path] ?? '') }}
        </v-list-subheader>
        <v-list-item
          link
          :to="item.path"
          :active="router.currentRoute.value.path == item.path"
        >
          <template #prepend>
            <v-icon :icon="isNodes ? (nodesMobileIcons[item.path] ?? item.icon) : item.icon" />
          </template>
          <v-list-item-title>{{ $t(item.title) }}</v-list-item-title>
        </v-list-item>
      </template>
    </v-list>
    <template #append>
      <v-list-item
        prepend-icon="mdi-logout"
        :title="$t('menu.logout')"
        @click="Logout"
      />
    </template>
  </v-navigation-drawer>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import router from '@/router'
import { logout } from '@/plugins/httputil'
import { menu, nodesSectionStarts, nodesMobileIcons } from './navigation'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import NodesNavigation from '@/themes/nodes/components/Navigation.vue'

const { isNodes } = useThemeSwitcher()

const props = defineProps<{ isMobile: boolean, displayDrawer: boolean, inlineDock: boolean }>()
defineEmits<{ toggleDrawer: [] }>()

const showDrawer = computed(() => props.displayDrawer)

const Logout = async () => {
  logout()
}
</script>
