<template>
  <v-col class="text-center">
    <v-chip>{{ label }}</v-chip><br>
    <QrcodeVue
      v-if="fitsQR(address)"
      :value="address"
      :size="size"
      :margin="1"
      class="subscription-qr"
      style="border-radius: 1rem; cursor: copy;"
      role="button"
      tabindex="0"
      :aria-label="t('sr.copy')"
      :data-testid="'sr-qr-' + kind"
      @click="emit('copy')"
      @keydown.enter.prevent="emit('copy')"
      @keydown.space.prevent="emit('copy')"
    />
    <p
      v-else
      class="text-body-2"
    >
      {{ t('sr.qrSize') }}
    </p>
    <v-text-field
      v-if="manual || !fitsQR(address)"
      :model-value="address"
      :label="label"
      :data-testid="'sr-url-' + kind"
      readonly
      hide-details
      dir="ltr"
      density="compact"
      class="mt-2"
      @focus="selectText"
    />
    <div class="d-flex justify-center flex-wrap ga-2">
      <v-btn
        variant="text"
        :data-testid="'sr-copy-' + kind"
        @click="emit('copy')"
      >
        {{ t('sr.copy') }}
      </v-btn>
    </div>
    <output
      class="copy-feedback text-body-2"
      aria-live="polite"
      :data-testid="'sr-feedback-' + kind"
    >
      {{ feedback }}
    </output>
  </v-col>
</template>

<script setup lang="ts">
import QrcodeVue from 'qrcode.vue'
import { useI18n } from 'vue-i18n'
import { fitsQR } from './urls'

defineProps<{ address: string; label: string; kind: string; size: number; manual: boolean; feedback: string }>()
const emit = defineEmits<{ copy: [] }>()
const { t } = useI18n()

function selectText(event: FocusEvent) {
  if (event.target instanceof HTMLInputElement) event.target.select()
}
</script>

<style scoped>
.subscription-qr {
  max-width: 100%;
  height: auto !important;
}
.copy-feedback:empty { display: none; }
.copy-feedback { display: block; }
</style>
