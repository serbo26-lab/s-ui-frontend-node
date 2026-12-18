<template>
  <v-alert
    type="warning"
    variant="tonal"
    class="mb-4"
    role="alert"
  >
    {{ $t('savedRefresh.conflict') }}
    <v-btn
      variant="text"
      @click="$emit('reload')"
    >
      {{ $t('savedRefresh.discard') }}
    </v-btn>
  </v-alert>
</template>

<script lang="ts" setup>
defineEmits<{ reload: [] }>()
</script>
