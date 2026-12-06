<template>
  <v-dialog
    :model-value="visible"
    width="760"
    scrollable
    @update:model-value="!$event && emit('close')"
  >
    <v-card class="rounded-lg">
      <v-card-title>{{ title ?? tr('rules') }}</v-card-title>
      <v-divider />
      <v-card-text class="clash-rule-form">
        <v-btn-toggle
          :model-value="mode"
          mandatory
          density="compact"
          color="primary"
          @update:model-value="changeMode"
        >
          <v-btn value="visual">
            {{ tr('visual') }}
          </v-btn>
          <v-btn value="raw">
            {{ tr('raw') }}
          </v-btn>
        </v-btn-toggle>
        <template v-if="mode === 'visual'">
          <v-select
            v-model="draft.type"
            :items="typeItems"
            :label="tr('type')"
            hide-details
            @update:model-value="changeType"
          />
          <template v-if="logicalTypes.includes(draft.type)">
            <ClashCondition
              :condition="logical"
              @update="setLogical"
            />
          </template>
          <ClashCondition
            v-else-if="draft.type === 'SUB-RULE'"
            :condition="predicate"
            @update="setPredicate"
          />
          <v-combobox
            v-else-if="draft.type === 'RULE-SET' || draft.type === 'NETWORK'"
            v-model="draft.value"
            :items="draft.type === 'RULE-SET' ? providers : ['tcp','udp']"
            :label="tr(conditionTerm(draft.type))"
            hide-details
          />
          <v-text-field
            v-else-if="draft.type !== 'MATCH'"
            v-model="draft.value"
            :label="tr(conditionTerm(draft.type))"
            hide-details
          />
          <v-combobox
            v-model="draft.target"
            :items="draft.type === 'SUB-RULE' ? subRules : targets"
            :label="tr('target')"
            hide-details
          />
          <v-select
            v-if="['IP-CIDR','IP-CIDR6','IP-SUFFIX','GEOIP','IP-ASN','RULE-SET'].includes(draft.type)"
            v-model="draft.options"
            :items="optionItems"
            :label="tr('options')"
            multiple
            chips
            closable-chips
            hide-details
          />
          <v-sheet
            class="clash-rule-preview pa-3"
            rounded
            border
          >
            {{ preview }}
          </v-sheet>
        </template>
        <v-textarea
          v-else
          v-model="rawDraft"
          :label="tr('raw')"
          rows="4"
          auto-grow
          hide-details
        />
        <v-text-field
          v-model.number="positionDraft"
          :label="tr('position')"
          type="number"
          min="1"
          :max="maxPosition"
          hide-details
        />
        <v-alert
          v-if="error"
          type="error"
          density="compact"
          variant="tonal"
        >
          {{ error }}
        </v-alert>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer />
        <v-btn
          variant="outlined"
          @click="emit('close')"
        >
          {{ tr('close') }}
        </v-btn>
        <v-btn
          variant="tonal"
          color="primary"
          @click="apply"
        >
          {{ $t('actions.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { formatRule, parseRule, parseChildren, parseCondition, formatChildren, formatCondition, logicalTypes, ruleTypes, type Condition } from './model'
import { useClashText } from './messages'
import ClashCondition from './ClashCondition.vue'
import { conditionTerm, ruleChoiceTerm } from './workflow'
const props=defineProps<{visible:boolean;raw:string;position:number;maxPosition:number;targets:string[];providers:string[];subRules:string[];title?:string}>()
const emit=defineEmits<{close:[];apply:[raw:string,position:number]}>()
const tr=useClashText()
const typeItems=computed(()=>ruleTypes.map(value=>{const key=ruleChoiceTerm(value);return {value,title:key ? tr(key)+' ('+value+')' : value}}))
const optionItems=computed(()=>[{value:'no-resolve',title:tr('noResolve')+' (no-resolve)'},{value:'src',title:tr('matchSource')+' (src)'}])
const mode=ref<'visual'|'raw'>('visual')
const rawDraft=ref('')
const draft=ref(parseRule('DOMAIN-SUFFIX,example.invalid,DIRECT'))
const positionDraft=ref(1)
const error=ref('')
const initial=():Condition=>({type:'DOMAIN-SUFFIX',value:'example.invalid',children:[]})
const logical=computed<Condition>(()=>({type:draft.value.type,value:'',children:parseChildren(draft.value.value)??[initial()]}))
const predicate=computed<Condition>(()=>parseCondition(draft.value.value)??initial())
const preview=computed(()=>{try{return formatRule(draft.value)}catch{return ''}})
watch(()=>props.visible,visible=>{
  if(!visible)return
  rawDraft.value=props.raw
  draft.value=parseRule(props.raw)
  mode.value=draft.value.structured?'visual':'raw'
  positionDraft.value=props.position
  error.value=''
})
function changeMode(value: 'visual'|'raw') {
  if(value===mode.value)return
  if(value==='raw')rawDraft.value=preview.value||rawDraft.value
  else{
    const parsed=parseRule(rawDraft.value)
    if(!parsed.structured){error.value='This rule cannot be safely represented visually.';return}
    draft.value=parsed
  }
  mode.value=value;error.value=''
}
function changeType(type:string) {
  draft.value.options=[]
  if(type==='MATCH')draft.value.value=''
  else if(logicalTypes.includes(type))draft.value.value=formatChildren([initial()])
  else if(type==='SUB-RULE'){draft.value.value=formatCondition(initial());draft.value.target=props.subRules[0]??''}
  else if(type==='NETWORK')draft.value.value='tcp'
  else if(type==='RULE-SET')draft.value.value=props.providers[0]??''
  else draft.value.value=''
}
function setLogical(value:Condition) {
  draft.value.type=value.type
  draft.value.value=logicalTypes.includes(value.type)?formatChildren(value.children):value.value
}
function setPredicate(value:Condition) {draft.value.value=formatCondition(value)}
function apply(){
  try{
    let raw=mode.value==='raw'?rawDraft.value:formatRule(draft.value)
    if(!raw.trim() || /[\r\n]/.test(raw))throw new Error('Expected one rule')
    // An untouched structured rule keeps the original formatting.
    if(mode.value==='visual' && parseRule(props.raw).structured && formatRule(parseRule(props.raw))===raw)raw=props.raw
    const position=Number(positionDraft.value)
    if(!Number.isInteger(position)||position<1||position>props.maxPosition)throw new Error('Invalid position')
    emit('apply',raw,position)
  }catch(e){error.value=String(e instanceof Error?e.message:e)}
}
</script>
<style scoped>
.clash-rule-form{display:grid;gap:12px;padding:16px;min-width:0;}
.clash-rule-preview{font-family:monospace;white-space:pre-wrap;overflow-wrap:anywhere;direction:ltr;}
</style>
