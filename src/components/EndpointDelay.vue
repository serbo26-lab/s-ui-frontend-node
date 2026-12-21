<template>
  <v-progress-circular
    v-if="result?.loading"
    indeterminate
    size="20"
  />
  <v-icon
    v-else
    :aria-label="$t('actions.test')"
    icon="mdi-speedometer"
    @click="emit('check')"
  >
    <v-tooltip
      activator="parent"
      location="top"
      :text="$t('actions.test')"
    />
  </v-icon>
  <template v-if="result?.loading === false">
    <v-chip
      v-if="result.success"
      density="compact"
      size="small"
      color="success"
      variant="flat"
    >
      {{ result.data?.Delay + $t('date.ms') }}
    </v-chip>
    <v-tooltip
      v-else
      location="top"
      :text="result.errorMessage || $t('failed')"
    >
      <template #activator="{ props }">
        <v-icon
          v-bind="props"
          role="img"
          :aria-hidden="false"
          :aria-label="result.errorMessage || $t('failed')"
          size="small"
          color="error"
          icon="mdi-close-circle"
        />
      </template>
    </v-tooltip>
  </template>
</template>

<script setup lang="ts">
export interface CheckReply {
  OK: boolean
  Delay?: number
  Error?: string
}

export interface CheckResult {
  loading?: boolean
  success: boolean
  data?: CheckReply | null
  errorMessage?: string
}

defineProps<{ result?: CheckResult }>()
const emit = defineEmits<{ check: [] }>()
</script>
