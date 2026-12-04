<template>
  <v-app-bar
    :order="1"
    :height="compact ? 50 : 112"
    flat
    class="nodes-shelf"
    :class="{ 'nodes-shelf--compact': compact }"
  >
    <NodesDock
      v-if="compact"
      :items="items"
    />
    <nav
      v-else
      class="nodes-index"
      :aria-label="$t('a11y.menu')"
    >
      <section
        v-for="group in groups"
        :key="group.label"
        class="nodes-nav-group"
      >
        <div class="nodes-nav-label">
          {{ $t(group.label) }}
        </div>
        <div class="nodes-nav-links">
          <router-link
            v-for="item in group.items"
            :key="item.path"
            :to="item.path"
            class="nodes-link"
            :class="{ 'nodes-link-active': route.path === item.path }"
            :aria-current="route.path === item.path ? 'page' : undefined"
          >
            <v-icon
              :icon="item.icon"
              size="17"
            /><span>{{ $t(item.title) }}</span>
          </router-link>
          <v-btn
            v-if="group.label === 'nodesTheme.administration'"
            variant="text"
            class="nodes-exit"
            prepend-icon="mdi-logout"
            @click="$emit('logout')"
          >
            {{ $t('menu.logout') }}
          </v-btn>
        </div>
      </section>
    </nav>
  </v-app-bar>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import NodesDock from './Dock.vue'

type Item = { path: string, title: string, icon: string }
const props = defineProps<{ compact: boolean, items: Item[] }>()
defineEmits<{ logout: [] }>()
const route = useRoute()
const groupStarts: Record<string, string> = {
  '/': 'nodesTheme.overview', '/inbounds': 'nodesTheme.infrastructure',
  '/tls': 'nodesTheme.configuration', '/admins': 'nodesTheme.administration',
}
const groups = computed(() => {
  const result: { label: string, items: Item[] }[] = []
  for (const item of props.items) {
    const label = groupStarts[item.path]
    if (label || !result.length) result.push({ label: label || 'nodesTheme.overview', items: [] })
    result.at(-1)?.items.push(item)
  }
  return result
})
</script>
