import type { Document } from 'yaml'
import { asList,asMap,readConfig,getValue,ruleLists,parseRule,parseChildren,parseCondition,formatChildren,formatCondition,formatRule,logicalTypes,edit,checkEditablePath,builtins, type Path,type Condition,type Mapping } from './model'

export type Entity = 'proxy-groups'|'proxies'|'rule-providers'|'proxy-providers'|'sub-rules'
export interface Reference { path:Path; replacement?:string; keyRename?:boolean }
const samePath=(a:Path,b:Path)=>JSON.stringify(a)===JSON.stringify(b)
export function entityName(config:Mapping,path:Path):string|undefined {
  if(path.length!==2)return
  if(path[0]==='proxy-groups'||path[0]==='proxies'){
    const name=asMap(getValue(config,path)).name
    return typeof name==='string'?name:undefined
  }
  if(['rule-providers','proxy-providers','sub-rules'].includes(String(path[0])))return String(path[1])
}
function rewriteCondition(c:Condition,old:string,next:string):Condition {
  if(c.type==='RULE-SET' && c.value.split(',')[0]?.trim()===old){
    return {...c,value:[next,...c.value.split(',').slice(1)].join(',')}
  }
  return {...c,children:c.children.map(child=>rewriteCondition(child,old,next))}
}
function providerRuleValue(rule: ReturnType<typeof parseRule>, old: string, next: string): string {
  if (rule.type === 'RULE-SET' && rule.value === old) return next
  if (logicalTypes.includes(rule.type)) {
    const children = parseChildren(rule.value)
    if (children) {
      const rewritten = formatChildren(children.map(c => rewriteCondition(c, old, next)))
      return rewritten === formatChildren(children) ? rule.value : rewritten
    }
  }
  if (rule.type === 'SUB-RULE') {
    const condition = parseCondition(rule.value)
    if (condition) {
      const rewritten = formatCondition(rewriteCondition(condition, old, next))
      return rewritten === formatCondition(condition) ? rule.value : rewritten
    }
  }
  return rule.value
}
function ruleReference(raw: string, entity: Entity, old: string, next: string): string | undefined {
  const rule = parseRule(raw)
  if (!rule.structured) return
  const before = formatRule(rule)
  const target = entity === 'proxy-groups' || entity === 'proxies'
  if (target && rule.type !== 'SUB-RULE' && rule.target === old) rule.target = next
  if (entity === 'sub-rules' && rule.type === 'SUB-RULE' && rule.target === old) rule.target = next
  if (entity === 'rule-providers') rule.value = providerRuleValue(rule, old, next)
  const after = formatRule(rule)
  if (before !== after) return after
}
class References {
  readonly values: Reference[] = []
  constructor(readonly config: Mapping, readonly old: string, readonly next: string) {}
  scalar(path: Path) {
    if (getValue(this.config, path) === this.old) this.values.push({ path, replacement: this.next })
  }
  sequence(path: Path) {
    asList(getValue(this.config, path)).forEach((value, i) => {
      if (value === this.old) this.values.push({ path: [...path, i], replacement: this.next })
    })
  }
  groupFields(entity: Entity, target: boolean) {
    for (const [i] of asList(this.config['proxy-groups']).entries()) {
      const path: Path = ['proxy-groups', i]
      if (target) { this.sequence([...path, 'proxies']); this.scalar([...path, 'default-selected']); this.scalar([...path, 'empty-fallback']); this.scalar([...path, 'dialer-proxy']) }
      if (entity === 'proxy-providers') this.sequence([...path, 'use'])
    }
  }
  policyFields() {
    for (const [i] of asList(this.config.proxies).entries()) this.scalar(['proxies', i, 'dialer-proxy'])
    for (const key of ['proxy-providers', 'rule-providers']) {
      for (const name of Object.keys(asMap(this.config[key]))) {
        this.scalar([key, name, 'proxy'])
        if (key === 'proxy-providers') this.scalar([key, name, 'override', 'dialer-proxy'])
      }
    }
    this.listener('proxy')
  }
  listener(key: string) {
    for (const [i] of asList(this.config.listeners).entries()) this.scalar(['listeners', i, key])
  }
  ruleList(entity: Entity, path: Path, rules: unknown[]) {
    for (const [i, value] of rules.entries()) {
      if (typeof value !== 'string') continue
      const name = this.next === this.old ? this.old + '__reference_probe__' : this.next
      const replacement = ruleReference(value, entity, this.old, name)
      if (replacement !== undefined) this.values.push({ path: [...path, i], replacement: this.next === this.old ? value : replacement })
    }
  }
  dnsName(value: string): string | undefined {
    if (!value.startsWith('rule-set:')) return
    const parts = value.slice(9).split(',')
    if (!parts.some(part => part.trim() === this.old)) return
    return 'rule-set:' + parts.map(part => part.trim() === this.old ? part.replace(this.old, this.next) : part).join(',')
  }
  dnsPolicy(section: string) {
    const path: Path = ['dns', section]
    for (const key of Object.keys(asMap(getValue(this.config, path)))) {
      const replacement = this.dnsName(key)
      if (replacement !== undefined) this.values.push({ path: [...path, key], replacement, keyRename: true })
    }
  }
  dnsFields() {
    for (const section of ['nameserver-policy', 'proxy-server-nameserver-policy']) this.dnsPolicy(section)
    for (const [i, value] of asList(asMap(this.config.dns)['fake-ip-filter']).entries()) {
      if (typeof value !== 'string') continue
      const replacement = this.dnsName(value)
      if (replacement !== undefined) this.values.push({ path: ['dns', 'fake-ip-filter', i], replacement })
    }
  }
}
// Only documented references are rewritten. Opaque extension data is retained.
export function references(config: Mapping, entity: Entity, old: string, next = old): Reference[] {
  const refs = new References(config, old, next)
  const target = entity === 'proxy-groups' || entity === 'proxies'
  refs.groupFields(entity, target)
  if (target) refs.policyFields()
  if (entity === 'sub-rules') refs.listener('rule')
  for (const { path, rules } of ruleLists(config)) refs.ruleList(entity, path, rules)
  if (entity === 'rule-providers') refs.dnsFields()
  return refs.values
}
function renameMapKey(doc:Document,path:Path,next:string){
  checkEditablePath(doc,path)
  const parent=doc.getIn(path.slice(0,-1),true)
  // YAMLMap API; the key's node is retained, including comments.
  if(!parent||typeof parent!=='object'||!('items' in parent)||!Array.isArray(parent.items))throw new Error('Expected mapping')
  const pairs=parent.items as {key?:{value?:unknown}}[]
  if(pairs.some(pair=>pair.key?.value===next))throw new Error('Name already exists: '+next)
  const pair=pairs.find(pair=>pair.key?.value===path.at(-1))
  if(!pair?.key)throw new Error('Key not found')
  pair.key.value=next
}
function assertUniquePolicy(config: Mapping, path: Path, old: string, next: string) {
  if (builtins.includes(old) || builtins.includes(next)) throw new Error('Reserved policy name')
  for (const key of ['proxy-groups', 'proxies']) {
    for (const [i, item] of asList(config[key]).entries()) {
      if (!samePath([key, i], path) && asMap(item).name === next) throw new Error('Name already exists: ' + next)
    }
  }
}
export function renameEntity(source:string,path:Path,next:string,previousName?:string):string {
  const config=readConfig(source)
  const entity=path[0] as Entity
  const old=previousName??entityName(config,path)
  if(old===undefined||!next.trim()||next!==next.trim()||/[\r\n,]/.test(next)||['__proto__','prototype','constructor'].includes(next))throw new Error('Invalid entity name')
  if(old===next)return source
  const target=entity==='proxy-groups'||entity==='proxies'
  if(target){
    assertUniquePolicy(config,path,old,next)
  }else if(Object.hasOwn(asMap(config[entity]),next))throw new Error('Name already exists: '+next)
  const refs=references(config,entity,old,next)
  return edit(source,doc=>{
    // Apply reference changes before a map-key rename moves their parent.
    for(const ref of refs){
      if(ref.keyRename)renameMapKey(doc,ref.path,ref.replacement!)
      else{checkEditablePath(doc,ref.path);doc.setIn(ref.path,ref.replacement)}
    }
    if(target){checkEditablePath(doc,[...path,'name']);doc.setIn([...path,'name'],next)}
    else renameMapKey(doc,path,next)
  })
}
export function entityReferences(config:Mapping,path:Path):Reference[]{
  const name=entityName(config,path)
  return name===undefined?[]:references(config,path[0] as Entity,name)
}
