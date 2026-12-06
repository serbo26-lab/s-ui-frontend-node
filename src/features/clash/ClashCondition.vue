<template>
  <div class="clash-condition">
    <v-combobox
      :model-value="condition.type"
      :items="typeItems"
      :return-object="false"
      :label="tr('type')"
      density="compact"
      hide-details
      @update:model-value="changeType"
    />
    <template v-if="logicalTypes.includes(condition.type)">
      <div
        v-for="(child,index) in condition.children"
        :key="index"
        class="clash-condition-child"
      >
        <ClashCondition
          :condition="child"
          @update="replaceChild(index,$event)"
        />
        <v-btn
          v-tooltip="tr('remove')"
          icon="mdi-delete-outline"
          size="x-small"
          variant="text"
          :aria-label="tr('remove')"
          :disabled="condition.children.length <= 1"
          @click="emit('update',{...condition,children:condition.children.filter((_,i)=>i!==index)})"
        />
      </div>
      <v-btn
        v-if="condition.type !== 'NOT' || !condition.children.length"
        prepend-icon="mdi-plus"
        variant="tonal"
        size="small"
        @click="emit('update',{...condition,children:[...condition.children,initial()]})"
      >
        {{ tr('condition') }}
      </v-btn>
    </template>
    <v-text-field
      v-else
      :model-value="condition.value"
      :label="tr('condition')"
      density="compact"
      hide-details
      @update:model-value="emit('update',{...condition,value:String($event ?? '')})"
    />
  </div>
</template>
<script setup lang="ts">
import { computed } from 'vue'
import { logicalTypes, ruleTypes, type Condition } from './model'
import { ruleChoiceTerm } from './workflow'
import { useClashText } from './messages'
import { scalarText } from './validationUtils'
const props = defineProps<{condition:Condition}>()
const emit = defineEmits<{update:[condition:Condition]}>()
const tr = useClashText()
const types = ruleTypes.filter(t=>!['MATCH','SUB-RULE'].includes(t))
const typeItems = computed(()=>types.map(value=>{const key=ruleChoiceTerm(value);return {value,title:key ? tr(key)+' ('+value+')' : value}}))
const initial = ():Condition=>({type:'DOMAIN-SUFFIX',value:'example.invalid',children:[]})
function changeType(value:unknown) {
  const type = scalarText(value)
  emit('update', {...props.condition,type,children:logicalTypes.includes(type)?[initial()]:[]})
}
function replaceChild(index:number,child:Condition) {
  emit('update',{...props.condition,children:props.condition.children.map((c,i)=>i===index?child:c)})
}
</script>
<style scoped>
.clash-condition { display:grid; gap:8px; min-width:0; }
.clash-condition-child { display:grid; grid-template-columns:minmax(0,1fr) auto; gap:6px; border-inline-start:2px solid rgb(var(--v-theme-primary)); padding-inline-start:8px; align-items:start; }
</style>
