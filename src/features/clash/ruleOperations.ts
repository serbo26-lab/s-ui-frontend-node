import { isAlias, isSeq, isScalar, type Document } from 'yaml'
import { edit, checkEditablePath, parseRule, formatRule, readConfig, asList, getValue, type Path } from './model'

function sequence(doc:Document,path:Path,create=false) {
  checkEditablePath(doc,path)
  if(create&&!doc.hasIn(path))doc.setIn(path,doc.createNode([]))
  const seq=doc.getIn(path,true)
  if(!isSeq(seq))throw new Error('Expected a rule sequence')
  return seq
}
function indexes(indices:number[],length:number){
  const values=[...new Set(indices)].sort((a,b)=>a-b)
  if(!values.length||values.some(i=>!Number.isInteger(i)||i<0||i>=length))throw new Error('Invalid rule selection')
  return values
}
function beforeMatch(values:unknown[]){
  const at=values.findIndex(v=>typeof v==='string'&&parseRule(v).type==='MATCH')
  return at<0?values.length:at
}
export function retargetRules(source:string,path:Path,indices:number[],target:string):string{
  if(!target.trim()||/[\r\n,]/.test(target))throw new Error('Invalid rule target')
  return edit(source,doc=>{
    const seq=sequence(doc,path)
    for(const i of indexes(indices,seq.items.length)){
      const node=seq.items[i]
      if(!isScalar(node)||typeof node.value!=='string')throw new Error('Selected rule requires raw editing')
      const r=parseRule(node.value)
      if(!r.structured||r.type==='SUB-RULE')throw new Error('Selected rule requires raw editing')
      if(r.target!==target)node.value=formatRule({...r,target})
    }
  })
}
export function transferRules(source:string,from:Path,to:Path,indices:number[],copy:boolean):string{
  if(JSON.stringify(from)===JSON.stringify(to))throw new Error('Choose a different rule list')
  const target=asList(getValue(readConfig(source),to))
  return edit(source,doc=>{
    const src=sequence(doc,from),dst=sequence(doc,to,true)
    const selection=indexes(indices,src.items.length)
    const moved=selection.map(i=>src.items[i])
    // Copying anchored/alias nodes can introduce duplicate anchors; refuse ambiguous copies.
    if(moved.some(n=>!isScalar(n)||isAlias(n)||typeof n.value!=='string'||(copy&&!!n.anchor)))
      throw new Error('Selected rule requires raw editing')
    if(!copy)for(const i of [...selection].reverse())src.items.splice(i,1)
    dst.items.splice(beforeMatch(target),0,...moved.map(n=>copy&&isScalar(n)?n.clone():n))
  })
}
export function parseImport(text:string):{rules:string[];invalid:number[]}{
  const rules:string[]=[],invalid:number[]=[]
  for(const [i,line] of text.split(/\r?\n/).entries()){
    const raw=line.trim()
    if(!raw||raw.startsWith('#'))continue
    // Deliberately plain rule lines; the original Editor is the full YAML import surface.
    if(!parseRule(raw).structured){invalid.push(i+1);continue}
    rules.push(raw)
  }
  return {rules,invalid}
}
function uniqueImports(existing:unknown[],rules:string[],deduplicate:boolean):string[]{
  const seen=new Set(existing)
  return rules.filter(rule=>{
    if(deduplicate&&seen.has(rule))return false
    seen.add(rule)
    return true
  })
}
export function countImportedRules(existing:unknown[],rules:string[],deduplicate:boolean):number{
  return uniqueImports(existing,rules,deduplicate).length
}
export function importRules(source:string,path:Path,rules:string[],deduplicate:boolean):string{
  if(!rules.length)return source
  if(rules.some(r=>!parseRule(r).structured||/[\r\n]/.test(r)))throw new Error('Invalid rule import')
  const existing=asList(getValue(readConfig(source),path))
  const added=uniqueImports(existing,rules,deduplicate)
  if(!added.length)return source
  // Preserve user order. Do not silently add or remove MATCH rules.
  return edit(source,doc=>{
    const seq=sequence(doc,path,true)
    seq.items.splice(beforeMatch(existing),0,...added.map(r=>doc.createNode(r)))
  })
}
