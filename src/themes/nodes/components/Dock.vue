<template>
  <nav
    class="nodes-dock"
    :aria-label="$t('a11y.menu')"
  >
    <router-link
      v-for="item in items"
      :key="item.path"
      v-tooltip:bottom="$t(item.title)"
      :to="item.path"
      :aria-label="$t(item.title)"
      :aria-current="route.path === item.path ? 'page' : undefined"
      class="nodes-dock-item"
      :class="{ 'nodes-dock-item--active': route.path === item.path }"
    >
      <v-icon
        :icon="item.icon"
        size="21"
      />
    </router-link>
    <span
      class="nodes-dock-divider"
      aria-hidden="true"
    />
    <button
      v-tooltip:bottom="$t('menu.logout')"
      type="button"
      class="nodes-dock-item"
      :aria-label="$t('menu.logout')"
      @click="logout()"
    >
      <v-icon
        icon="mdi-logout"
        size="21"
      />
    </button>
  </nav>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { logout } from '@/plugins/httputil'

import type { NavigationItem } from '@/layouts/default/navigation'

defineProps<{ items: NavigationItem[] }>()
const route = useRoute()
</script>
