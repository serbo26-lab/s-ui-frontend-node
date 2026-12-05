<template>
  <v-main>
    <header
      v-if="isNodes"
      class="nodes-heading"
    >
      <h1>{{ $t(String(route.name)) }}</h1>
    </header>
    <router-view />
  </v-main>
</template>

<script lang="ts" setup>
import { useRoute } from 'vue-router'
import { useThemeSwitcher } from '@/composables/useThemeSwitcher'
const route = useRoute()
const { isNodes } = useThemeSwitcher()
</script>

<style>
.v-main {
  margin: 10px;
}
</style>