<template>
  <v-dialog
    v-model="visible"
    width="880"
    scrollable
  >
    <v-card class="rounded-lg clash-subscription-settings">
      <v-card-title>{{ tr('clientSettings') }}</v-card-title>
      <v-divider />
      <v-tabs
        v-model="section"
        show-arrows
        color="primary"
      >
        <v-tab
          v-for="tab in sections"
          :key="tab"
          :value="tab"
        >
          {{ tr(tab) }}
        </v-tab>
      </v-tabs>
      <v-card-text :key="section">
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          density="compact"
          class="mb-3"
        >
          {{ error }}
        </v-alert>
        <div class="text-caption mb-3">
          {{ tr('subscriptionSettingsScope') }}
        </div>
        <template v-if="section === 'general'">
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>{{ tr('sUiFlags') }}</v-card-title>
            <v-card-text class="clash-grid">
              <v-switch
                v-for="flag in flags"
                :key="flag.key"
                :label="$t(flag.label)"
                :model-value="model[flag.key] === 'true'"
                hide-details
                density="compact"
                @update:model-value="model[flag.key] = $event ? 'true' : 'false'"
              />
            </v-card-text>
          </v-card>
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>{{ tr('general') }}</v-card-title>
            <v-card-text>
              <ClashTree
                :path="[]"
                :value="config"
                :fields="generalFields"
                only-fields
                :targets="targets"
                :context="config"
                @set="forwardSet"
                @remove="forwardRemove"
                @insert="forwardInsert"
                @move="forwardMove"
              />
            </v-card-text>
          </v-card>
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>TUN</v-card-title>
            <v-card-text>
              <ClashTree
                :path="['tun']"
                :value="config.tun ?? {}"
                :fields="schema.RawTun"
                :targets="targets"
                :context="config"
                @set="forwardSet"
                @remove="forwardRemove"
                @insert="forwardInsert"
                @move="forwardMove"
              />
            </v-card-text>
          </v-card>
        </template>
        <template v-else-if="section === 'providers' || section === 'sources'">
          <div class="clash-toolbar">
            <v-text-field
              v-model="query"
              :label="tr('search')"
              prepend-inner-icon="mdi-magnify"
              density="compact"
              hide-details
              clearable
            />
            <v-btn
              color="primary"
              variant="tonal"
              prepend-icon="mdi-plus"
              @click="emit('addProvider', providerKey)"
            >
              {{ tr('add') }}
            </v-btn>
          </div>
          <div class="clash-cards">
            <v-card
              v-for="[name,value] in visibleProviders"
              :key="name"
              variant="outlined"
              class="clash-tile"
            >
              <div class="clash-tile-title">
                <strong>{{ name }}</strong>
                <v-chip size="small">
                  {{ asMap(value).type ?? '—' }}
                </v-chip>
              </div>
              <div class="clash-facts">
                <div
                  v-for="key in ['behavior','format','interval','path']"
                  v-show="asMap(value)[key] !== undefined"
                  :key="key"
                >
                  <small>{{ key }}</small><span>{{ asMap(value)[key] }}</span>
                </div>
              </div>
              <div class="clash-tile-actions">
                <v-spacer />
                <v-btn
                  v-tooltip="tr('edit') + ' ' + name"
                  icon="mdi-pencil-outline"
                  variant="text"
                  size="small"
                  :aria-label="tr('edit') + ' ' + name"
                  @click="emit('inspect', [providerKey,name], providerFields, tr(section), true)"
                />
                <v-btn
                  v-tooltip="tr('remove') + ' ' + name"
                  icon="mdi-delete-outline"
                  variant="text"
                  size="small"
                  :aria-label="tr('remove') + ' ' + name"
                  @click="forwardRemove([providerKey,name])"
                />
              </div>
            </v-card>
          </div>
          <v-alert
            v-if="!visibleProviders.length"
            variant="tonal"
            density="compact"
          >
            {{ tr('noItems') }}
          </v-alert>
          <template v-if="section === 'sources'">
            <v-card
              variant="outlined"
              class="clash-panel"
            >
              <v-card-title>{{ tr('sources') }}</v-card-title>
              <v-card-text>
                <div
                  v-for="(proxy,index) in staticProxies"
                  :key="index"
                  class="clash-toolbar clash-proxy"
                >
                  <strong>{{ asMap(proxy).name ?? index + 1 }}</strong>
                  <v-chip size="small">
                    {{ asMap(proxy).type }}
                  </v-chip>
                  <v-spacer />
                  <v-btn
                    v-tooltip="tr('edit') + ' ' + String(asMap(proxy).name)"
                    icon="mdi-pencil-outline"
                    size="small"
                    variant="text"
                    :aria-label="tr('edit') + ' ' + String(asMap(proxy).name)"
                    @click="emit('inspect', ['proxies',index], [], tr('sources'), false)"
                  />
                  <v-btn
                    v-tooltip="tr('remove') + ' ' + String(asMap(proxy).name)"
                    icon="mdi-delete-outline"
                    size="small"
                    variant="text"
                    :aria-label="tr('remove') + ' ' + String(asMap(proxy).name)"
                    @click="forwardRemove(['proxies',index])"
                  />
                </div>
                <v-btn
                  variant="tonal"
                  prepend-icon="mdi-plus"
                  @click="emit('addProxy')"
                >
                  {{ tr('add') }}
                </v-btn>
              </v-card-text>
            </v-card>
          </template>
        </template>
        <template v-else-if="section === 'dns'">
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>DNS</v-card-title>
            <v-card-text>
              <ClashTree
                :path="['dns']"
                :value="config.dns ?? {}"
                :fields="schema.RawDNS"
                :targets="targets"
                :context="config"
                @set="forwardSet"
                @remove="forwardRemove"
                @insert="forwardInsert"
                @move="forwardMove"
              />
            </v-card-text>
          </v-card>
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>hosts</v-card-title>
            <v-card-text>
              <ClashTree
                :path="['hosts']"
                :value="config.hosts ?? {}"
                :targets="targets"
                :context="config"
                @set="forwardSet"
                @remove="forwardRemove"
                @insert="forwardInsert"
                @move="forwardMove"
              />
            </v-card-text>
          </v-card>
        </template>
        <template v-else-if="section === 'advanced'">
          <v-card
            variant="outlined"
            class="clash-panel"
          >
            <v-card-title>{{ tr('advanced') }}</v-card-title>
            <v-card-text>
              <ClashTree
                :path="[]"
                :value="advancedConfig"
                :fields="advancedFields"
                :blocked-keys="[...reservedKeys]"
                :targets="targets"
                :context="config"
                @set="forwardSet"
                @remove="forwardRemove"
                @insert="forwardInsert"
                @move="forwardMove"
              />
            </v-card-text>
          </v-card>
        </template>
      </v-card-text>
      <v-divider />
      <v-card-actions>
        <v-spacer /><v-btn
          variant="outlined"
          @click="visible=false"
        >
          {{ tr('close') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ClashTree from './ClashTree.vue'
import { asList, asMap, type Mapping, type Path, type Value } from './model'
import { schema, type Field } from './schema'
import { useClashText, type Term } from './messages'
import type { ClashSettings } from './settings'

const visible=defineModel<boolean>({required:true})
const model=defineModel<ClashSettings>('settings',{required:true})
const props=defineProps<{config:Mapping;targets:string[];error:string}>()
const emit=defineEmits<{
  set:[path:Path,value:Value]; remove:[path:Path]; insert:[path:Path,index:number,value:Value]; move:[path:Path,from:number,to:number];
  inspect:[path:Path,fields:Field[],title:string,map:boolean]; addProvider:[key:string]; addProxy:[];
}>()
const tr=useClashText()
const sections:Term[]=['general','dns','providers','sources','advanced']
const section=ref<Term>('general')
const query=ref('')
watch(section,()=>{query.value=''})
watch(visible,open=>{if(open){section.value='general';query.value=''}})
const flags=[
  {key:'subClashNoDefGrp',label:'setting.clashNoDefGrp'},
  {key:'subClashSprtAll',label:'setting.clashSprtAll'},
  {key:'subClashUdp',label:'setting.clashUdp'},
] as const
const generalKeys=['mixed-port','port','socks-port','redir-port','tproxy-port','allow-lan','bind-address','mode','log-level','ipv6','unified-delay','tcp-concurrent','find-process-mode','external-controller','secret','geo-auto-update','geo-update-interval','geodata-mode','geodata-loader','geosite-matcher','global-ua','profile','geox-url']
const generalKeySet=new Set(generalKeys)
const reservedKeys=new Set([...generalKeys,'tun','dns','hosts','rules','sub-rules','proxy-groups','proxy-providers','rule-providers','proxies'])
const generalFields=schema.RawConfig!.filter(f=>generalKeySet.has(f.key))
const advancedFields=schema.RawConfig!.filter(f=>!reservedKeys.has(f.key))
const advancedConfig=computed(()=>Object.fromEntries(Object.entries(props.config).filter(([k])=>!reservedKeys.has(k))) as Mapping)

const staticProxies=computed(()=>asList(props.config.proxies))
const providerKey=computed(()=>section.value==='providers'?'rule-providers':'proxy-providers')
const providerFields=computed(()=>section.value==='providers'?schema.RuleProvider!:schema.ProxyProvider!)
const visibleProviders=computed(()=>Object.entries(asMap(props.config[providerKey.value])).filter(([key,value])=>(key+' '+JSON.stringify(value)).toLowerCase().includes(String(query.value??'').toLowerCase())))
function forwardSet(path:Path,value:Value){emit('set',path,value)}
function forwardRemove(path:Path){emit('remove',path)}
function forwardInsert(path:Path,index:number,value:Value){emit('insert',path,index,value)}
function forwardMove(path:Path,from:number,to:number){emit('move',path,from,to)}
</script>

<style scoped>
.clash-panel{margin-bottom:12px;min-width:0}
.clash-grid,.clash-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:12px}
.clash-toolbar,.clash-tile-title,.clash-tile-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px;padding:10px;min-width:0}
.clash-toolbar>:deep(.v-input){flex:1 1 140px;min-width:120px}
.clash-facts{padding:10px;display:grid;gap:6px}
.clash-facts>div{display:grid;grid-template-columns:minmax(90px,1fr) 2fr;gap:8px;overflow-wrap:anywhere}
.clash-tile-actions{border-top:1px solid rgba(var(--v-border-color),var(--v-border-opacity))}
.clash-tile-title strong{overflow-wrap:anywhere}
:deep(.v-card-title){white-space:normal}
</style>
