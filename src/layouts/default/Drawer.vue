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
    :expand-on-hover="!isMobile && !isNodes"
    :rail="!isMobile && (!isNodes || !displayDrawer)"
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
        v-for="(item, index) in menu"
        :key="item.title"
      >
        <v-list-subheader
          v-if="isNodes && (isMobile || displayDrawer) && sectionStarts[index]"
          class="nodes-nav-section"
        >
          {{ $t(sectionStarts[index]) }}
        </v-list-subheader>
        <v-list-item
          link
          :to="item.path"
          :active="router.currentRoute.value.path == item.path"
        >
          <template #prepend>
            <v-icon :icon="isNodes ? (nodesIcons[item.path] ?? item.icon) : item.icon" />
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
import { menu } from './navigation'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
import NodesNavigation from '@/themes/nodes/components/Navigation.vue'

const { isNodes } = useThemeSwitcher()

const props = defineProps<{ isMobile: boolean, displayDrawer: boolean, inlineDock: boolean }>()
defineEmits<{ toggleDrawer: [] }>()

const showDrawer = computed((): boolean => {
  return isNodes.value && !props.isMobile ? true : props.displayDrawer
})



// Section boundaries use the existing navigation list, not a second menu.
const sectionStarts = Object.fromEntries(menu.map((item, index) => [index, ({
  '/': 'nodesTheme.overview',
  '/inbounds': 'nodesTheme.infrastructure',
  '/tls': 'nodesTheme.configuration',
  '/admins': 'nodesTheme.administration',
} as Record<string, string>)[item.path]]).filter(([, label]) => label)) as Record<number, string>

const nodesIcons: Record<string, string> = {
  '/': 'mdi-home-outline',
  '/inbounds': 'mdi-arrow-down-box',
  '/nodes': 'mdi-server-network-outline',
  '/clients': 'mdi-account-multiple-outline',
  '/outbounds': 'mdi-arrow-up-box',
  '/endpoints': 'mdi-lan-connect',
  '/services': 'mdi-server',
  '/tls': 'mdi-shield-lock-outline',
  '/basics': 'mdi-tune-variant',
  '/rules': 'mdi-routes',
  '/dns': 'mdi-dns-outline',
  '/admins': 'mdi-account-cog-outline',
  '/settings': 'mdi-cog-outline',
}

const Logout = async () => {
  logout()
}
</script>
