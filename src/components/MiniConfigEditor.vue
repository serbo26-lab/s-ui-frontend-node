<template>
  <section
    class="config-preview"
    :data-testid="testId"
  >
    <div class="config-heading">
      {{ label }}
    </div>
    <textarea
      class="config-input"
      :aria-label="label"
      :value="modelValue"
      :aria-invalid="!!error"
      spellcheck="false"
      autocomplete="off"
      dir="ltr"
      @input="emit('update:modelValue', ($event.target as HTMLTextAreaElement).value)"
      @blur="emit('blur')"
    />
    <div
      v-if="error"
      class="config-error"
      role="alert"
    >
      <span>{{ error }}</span>
      <v-btn
        variant="text"
        size="small"
        :data-testid="restoreTestId"
        @click="emit('restore')"
      >
        {{ restoreLabel }}
      </v-btn>
    </div>
  </section>
</template>
<script setup lang="ts">
defineProps<{ label: string; modelValue: string; error?: string; restoreLabel?: string; testId?: string; restoreTestId?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; blur: []; restore: [] }>()
</script>
<style scoped>
.config-preview {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 8px;
  padding: 12px;
  min-width: 0;
}
.config-heading {
  font-size: 13px;
  font-weight: 600;
  line-height: 20px;
  margin-bottom: 10px;
}
.config-input {
  margin: 0;
  padding: 10px 12px;
  border-radius: 6px;
  background: rgba(var(--v-theme-on-surface), 0.035);
  font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
  font-size: 12px;
  line-height: 1.55;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  user-select: text;
  min-width: 0;
  display: block;
  width: 100%;
  min-height: 66px;
  max-height: 300px;
  field-sizing: content;
  resize: vertical;
  box-sizing: border-box;
  color: rgb(var(--v-theme-on-surface));
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  outline: none;
  overflow: auto;
  tab-size: 2;
}
.config-input:focus { border-color: rgb(var(--v-theme-primary)); }
.config-input[aria-invalid='true'] { border-color: rgb(var(--v-theme-error)); }
.config-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  color: rgb(var(--v-theme-error));
  font-size: 12px;
  margin-top: 8px;
}
</style>
