<template>
  <span
    class="panel-brand"
    dir="ltr"
    :aria-label="projectName"
  >
    <span
      class="panel-brand__symbol"
      :style="{ '--panel-logo': logoMask }"
      aria-hidden="true"
    >
      <img
        :src="logo"
        width="46"
        height="47"
        alt=""
      >
    </span>
    <span
      v-if="!markOnly"
      class="panel-brand__name"
    ><span class="panel-brand__prefix">S-UI </span><strong>Nodes</strong></span>
  </span>
</template>

<script setup lang="ts">
import logo from '@/assets/logo.svg'
import { projectName } from '@/config/project'

const logoMask = `url("${logo}")`
defineProps<{ markOnly?: boolean }>()
</script>

<style scoped>
.panel-brand {
  display: inline-flex;
  align-items: center;
  gap: .5em;
  max-width: 100%;
  vertical-align: middle;
  white-space: nowrap;
}
.panel-brand__symbol {
  display: block;
  flex: 0 0 auto;
  width: 1.8em;
  aspect-ratio: 46 / 47;
}
.panel-brand__symbol img {
  display: block;
  width: 100%;
  height: 100%;
}
.panel-brand__name {
  font-weight: 400;
}
.panel-brand__name strong {
  font-weight: inherit;
}
</style>

<style>
.panel-login-brand {
  padding: 20px 20px 0;
  font-size: 20px;
}
.dashboard-brand {
  padding-block: 16px;
  font-size: clamp(24px, 4vw, 40px);
}
</style>
