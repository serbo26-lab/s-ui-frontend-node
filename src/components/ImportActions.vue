<template>
  <v-card-actions class="pa-3">
    <v-btn
      variant="tonal"
      prepend-icon="mdi-magnify"
      :disabled="saving || !text.trim()"
      @click="$emit('parse')"
    >
      {{ $t('rule.import.parse') }}
    </v-btn>
    <v-spacer />
    <v-btn
      variant="text"
      @click="$emit('close')"
    >
      {{ $t('actions.close') }}
    </v-btn>
    <v-btn
      color="primary"
      variant="flat"
      :loading="saving"
      :disabled="!count"
      @click="$emit('save')"
    >
      {{ $t('actions.save') }}
    </v-btn>
  </v-card-actions>
</template>

<script lang="ts" setup>
defineProps<{ text: string, count: number, saving: boolean }>()
defineEmits<{ parse: [], close: [], save: [] }>()
</script>
