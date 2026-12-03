<template>
  <v-navigation-drawer
    :model-value="showDrawer"
    :temporary="isMobile"
    :expand-on-hover="!isMobile && !isModern"
    :rail="!isMobile && (!isModern || !displayDrawer)"
    :width="isModern ? 232 : undefined"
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
          v-if="isModern && (isMobile || displayDrawer) && sectionStarts[index]"
          class="modern-nav-section"
        >
          {{ $t(sectionStarts[index]) }}
        </v-list-subheader>
        <v-list-item
          link
          :to="item.path"
          :active="router.currentRoute.value.path == item.path"
        >
          <template #prepend>
            <v-icon :icon="isModern ? (modernIcons[item.path] ?? item.icon) : item.icon" />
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
import { nodeNavigation } from '@/features/nodes/navigation'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'

const { isModern } = useThemeSwitcher()

const props = defineProps<{ isMobile: boolean, displayDrawer: boolean }>()
defineEmits<{ toggleDrawer: [] }>()

const showDrawer = computed((): boolean => {
  return isModern.value && !props.isMobile ? true : props.displayDrawer
})

const menu = [
  { title: 'pages.home', icon: 'mdi-home',  path: '/' },
  { title: 'pages.inbounds', icon: 'mdi-cloud-download',  path: '/inbounds' },
  nodeNavigation,
  { title: 'pages.clients', icon: 'mdi-account-multiple',  path: '/clients' },
  { title: 'pages.outbounds', icon: 'mdi-cloud-upload',  path: '/outbounds' },
  { title: 'pages.endpoints', icon: 'mdi-cloud-tags',  path: '/endpoints' },
  { title: 'pages.services', icon: 'mdi-server',  path: '/services' },
  { title: 'pages.tls', icon: 'mdi-certificate',  path: '/tls' },
  { title: 'pages.basics', icon: 'mdi-application-cog',  path: '/basics' },
  { title: 'pages.rules', icon: 'mdi-routes',  path: '/rules' },
  { title: 'pages.dns', icon: 'mdi-dns',  path: '/dns' },
  { title: 'pages.admins', icon: 'mdi-account-tie',  path: '/admins' },
  { title: 'pages.settings', icon: 'mdi-cog',  path: '/settings' },
]

// Section boundaries use the existing navigation list, not a second menu.
const sectionStarts = Object.fromEntries(menu.map((item, index) => [index, ({
  '/': 'modern.overview',
  '/inbounds': 'modern.infrastructure',
  '/tls': 'modern.configuration',
  '/admins': 'modern.administration',
} as Record<string, string>)[item.path]]).filter(([, label]) => label)) as Record<number, string>

const modernIcons: Record<string, string> = {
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
