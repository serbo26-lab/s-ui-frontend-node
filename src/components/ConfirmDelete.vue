<template>
  <v-card
    rounded="lg"
    :title="title ?? $t('actions.del')"
  >
    <v-divider />
    <v-card-text>{{ $t('confirm') }}</v-card-text>
    <v-card-actions>
      <v-btn
        variant="outlined"
        color="error"
        @click="$emit('confirm')"
      >
        {{ $t('yes') }}
      </v-btn>
      <v-btn
        variant="outlined"
        color="success"
        @click="$emit('cancel')"
      >
        {{ $t('no') }}
      </v-btn>
    </v-card-actions>
  </v-card>
</template>

<script lang="ts" setup>
defineProps<{ title?: string }>()
defineEmits<{ confirm: [], cancel: [] }>()
</script>
