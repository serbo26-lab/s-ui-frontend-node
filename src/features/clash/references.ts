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
function ruleReference(raw:string,entity:Entity,old:string,next:string):string|undefined{
  const r=parseRule(raw)
  if(!r.structured)return
  let changed=false
  if((entity==='proxy-groups'||entity==='proxies')&&r.type!=='SUB-RULE'&&r.target===old){r.target=next;changed=true}
  if(entity==='sub-rules'&&r.type==='SUB-RULE'&&r.target===old){r.target=next;changed=true}
  if(entity==='rule-providers'){
    if(r.type==='RULE-SET'&&r.value===old){r.value=next;changed=true}
    else if(logicalTypes.includes(r.type)){
      const children=parseChildren(r.value)
      if(children){const v=formatChildren(children.map(c=>rewriteCondition(c,old,next)));if(v!==formatChildren(children)){r.value=v;changed=true}}
    }else if(r.type==='SUB-RULE'){
      const c=parseCondition(r.value)
      if(c){const v=formatCondition(rewriteCondition(c,old,next));if(v!==formatCondition(c)){r.value=v;changed=true}}
    }
  }
  return changed?formatRule(r):undefined
}
// Only rewrite references whose semantics are known. Opaque extension keys and raw rules are not guessed.
export function references(config:Mapping,entity:Entity,old:string,next=old):Reference[]{
  const refs:Reference[]=[]
  const scalar=(path:Path)=>{if(getValue(config,path)===old)refs.push({path,replacement:next})}
  const seq=(path:Path)=>asList(getValue(config,path)).forEach((v,i)=>{if(v===old)refs.push({path:[...path,i],replacement:next})})
  const target=entity==='proxy-groups'||entity==='proxies'
  for(const [i] of asList(config['proxy-groups']).entries()){
    const path:Path=['proxy-groups',i]
    if(target){seq([...path,'proxies']);scalar([...path,'empty-fallback']);scalar([...path,'dialer-proxy'])}
    if(entity==='proxy-providers')seq([...path,'use'])
  }
  if(target){
    for(const [i] of asList(config.proxies).entries())scalar(['proxies',i,'dialer-proxy'])
    for(const key of ['proxy-providers','rule-providers'])for(const name of Object.keys(asMap(config[key]))){
      scalar([key,name,'proxy'])
      if(key==='proxy-providers')scalar([key,name,'override','dialer-proxy'])
    }
    for(const [i] of asList(config.listeners).entries())scalar(['listeners',i,'proxy'])
  }
  if(entity==='sub-rules')for(const [i] of asList(config.listeners).entries())scalar(['listeners',i,'rule'])
  for(const {path,rules} of ruleLists(config))for(const [i,v] of rules.entries()){
    if(typeof v!=='string')continue
    // A distinct placeholder detects references even in a deletion query.
    const replacement=ruleReference(v,entity,old,next===old?old+'__reference_probe__':next)
    if(replacement!==undefined)refs.push({path:[...path,i],replacement:next===old?v:replacement})
  }
  if(entity==='rule-providers'){
    // DNS policy map keys and fake-ip-filter rule-set entries use documented prefixes.
    for(const section of ['nameserver-policy','proxy-server-nameserver-policy']){
      const path:Path=['dns',section]
      for(const key of Object.keys(asMap(getValue(config,path)))){
        if(key==='rule-set:'+old)refs.push({path:[...path,key],replacement:'rule-set:'+next,keyRename:true})
      }
    }
    for(const [i,v] of asList(asMap(config.dns)['fake-ip-filter']).entries()){
      if(v==='rule-set:'+old)refs.push({path:['dns','fake-ip-filter',i],replacement:'rule-set:'+next})
    }
  }
  return refs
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
export function renameEntity(source:string,path:Path,next:string,previousName?:string):string {
  const config=readConfig(source)
  const entity=path[0] as Entity
  const old=previousName??entityName(config,path)
  if(old===undefined||!next.trim()||next!==next.trim()||/[\r\n,]/.test(next)||['__proto__','prototype','constructor'].includes(next))throw new Error('Invalid entity name')
  if(old===next)return source
  const target=entity==='proxy-groups'||entity==='proxies'
  if(target){
    if(builtins.includes(old)||builtins.includes(next))throw new Error('Reserved policy name')
    for(const key of ['proxy-groups','proxies'])for(const [i,item] of asList(config[key]).entries()){
      if(!samePath([key,i],path)&&asMap(item).name===next)throw new Error('Name already exists: '+next)
    }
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
