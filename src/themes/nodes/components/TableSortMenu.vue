<template>
  <v-menu :close-on-content-click="false">
    <template #activator="{ props }">
      <v-btn
        v-bind="props"
        variant="text"
        prepend-icon="mdi-sort"
        append-icon="mdi-chevron-down"
      >
        {{ $vuetify.locale.t('$vuetify.dataTable.sortBy') }}<template v-if="table.sortBy.length">
          · {{ table.columns.find(c=>c.key===table.sortBy[0]?.key)?.title }}
        </template>
      </v-btn>
    </template>
    <v-list density="compact">
      <v-list-item
        v-for="column in table.columns.filter(c=>c.sortable && c.title)"
        :key="column.key ?? column.title"
        :title="column.title"
        :active="table.isSorted(column)"
        @click="table.toggleSort(column)"
      >
        <template #append>
          <v-icon
            v-if="table.isSorted(column)"
            :icon="table.getSortIcon(column)"
          />
        </template>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import type { VDataTableHeaders } from 'vuetify/components'

type HeaderSlot = Parameters<NonNullable<InstanceType<typeof VDataTableHeaders>['$slots']['headers']>>[0]
type SortMenuProps = Pick<HeaderSlot, 'columns' | 'sortBy' | 'toggleSort' | 'isSorted' | 'getSortIcon'>

defineProps<{ table: SortMenuProps }>()
</script>
