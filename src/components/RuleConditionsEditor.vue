<template>
  <v-row>
    <v-col cols="12">
      <!-- The panel keeps the name separately from the rule sent to the core. -->
      <v-text-field
        v-model="name"
        :label="$t('rule.name')"
        hide-details
        clearable
      />
    </v-col>
  </v-row>
  <v-row>
    <v-col
      cols="12"
      sm="6"
      md="4"
    >
      <v-switch
        v-model="logical"
        color="primary"
        :label="$t('rule.logical')"
        hide-details
      />
    </v-col>
    <v-spacer />
    <v-col
      v-if="logical"
      cols="auto"
      justify="center"
      align="center"
    >
      <v-btn
        color="primary"
        @click="$emit('add')"
      >
        {{ $t('actions.add') + " " + $t('objects.rule') }}
      </v-btn>
    </v-col>
  </v-row>
  <template v-if="logical">
    <v-card
      v-for="position in count"
      :key="position"
      style="background-color: inherit; margin-bottom: 5px;"
    >
      <v-card-subtitle>
        {{ $t('objects.rule') + ' ' + position }}
        <v-icon
          v-if="count > 1"
          :aria-label="$t('actions.del')"
          icon="mdi-delete"
          @click="$emit('remove', position - 1)"
        />
      </v-card-subtitle>
      <v-card-text style="padding: 0;">
        <slot :index="position - 1" />
      </v-card-text>
    </v-card>
  </template>
  <slot
    v-else
    :index="0"
  />
</template>

<script lang="ts" setup>
const name = defineModel<string>('name', { required: true })
const logical = defineModel<boolean>('logical', { required: true })
defineProps<{ count: number }>()
defineEmits<{ add: [], remove: [index: number] }>()
</script>
