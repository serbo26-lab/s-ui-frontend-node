import { asList,asMap,strings,parseRule,parseCondition,parseChildren,logicalTypes,ruleLists,type Mapping,type Condition,type Issue } from './model'

// Conservative evaluation. No DNS resolution, arbitrary regular expressions, external data fetch or core execution.
export interface Packet { domain:string;network:string;ip?:string;sourceIP?:string;port?:number;sourcePort?:number;inPort?:number;unresolvedIP?:boolean;geoIP?:string[];sourceGeoIP?:string[];geoSite?:string[];siteMatches?:Record<string,boolean> }
type Truth = boolean|undefined
export interface Trace { status:'match'|'unknown'|'none'; index?:number;raw?:string;target?:string;list?:string }
function ipv4(value:string):bigint|undefined{
  const parts=value.split('.')
  if(parts.length!==4||parts.some(x=>!/^\d{1,3}$/.test(x)||Number(x)>255))return
  return parts.reduce((n,x)=>(n<<8n)+BigInt(x),0n)
}
function ip(value:string):{n:bigint;bits:number}|undefined{
  if(!value.includes(':')){const n=ipv4(value);return n===undefined?undefined:{n,bits:32}}
  let text=value.toLowerCase()
  if(text.includes(':::') || (text.startsWith(':')&&!text.startsWith('::')) || (text.endsWith(':')&&!text.endsWith('::')))return
  if(text.includes('.')){
    const i=text.lastIndexOf(':');const n=ipv4(text.slice(i+1))
    if(n===undefined)return
    text=text.slice(0,i+1)+(n>>16n).toString(16)+':'+(n&65535n).toString(16)
  }
  const split=text.split('::')
  if(split.length>2)return
  const head=split[0]?.split(':').filter(Boolean)??[]
  const tail=split[1]?.split(':').filter(Boolean)??[]
  if((split.length===1&&head.length!==8)||(split.length===2&&head.length+tail.length>=8))return
  const parts=split.length===1?head:[...head,...Array(8-head.length-tail.length).fill('0'),...tail]
  if(parts.some(x=>!/^[0-9a-f]{1,4}$/.test(x)))return
  return {n:parts.reduce((n,x)=>(n<<16n)+BigInt('0x'+x),0n),bits:128}
}
export function cidrMatch(address:string|undefined,range:string):Truth{
  if(!address)return
  const [addr,len,...extra]=range.split('/')
  if(!addr||len===undefined||!/^\d+$/.test(len)||extra.length)return
  const a=ip(address),b=ip(addr),mask=Number(len)
  if(!a||!b||mask>b.bits)return
  if(a.bits!==b.bits)return false
  const shift=BigInt(a.bits-mask)
  return (a.n>>shift)===(b.n>>shift)
}
function portMatch(port:number|undefined,value:string):Truth{
  if(port===undefined||!Number.isInteger(port)||port<0||port>65535)return
  const m=/^(\d+)(?:-(\d+))?$/.exec(value)
  if(!m)return
  const a=Number(m[1]),b=Number(m[2]??m[1])
  if(a>b||b>65535)return
  return port>=a&&port<=b
}
function match(c:Condition,p:Packet):Truth{
  const v=c.value.toLowerCase(),d=p.domain.toLowerCase().replace(/\.$/,'')
  if(c.type==='DOMAIN')return d?d===v:undefined
  if(c.type==='DOMAIN-SUFFIX')return d?d===v||d.endsWith('.'+v):undefined
  if(c.type==='DOMAIN-KEYWORD')return d?d.includes(v):undefined
  if(c.type==='NETWORK')return p.network.toLowerCase()===v
  if(c.type==='MATCH')return true
  if(c.type==='GEOSITE'){if(!d)return;return p.geoSite!==undefined?p.geoSite.some(x=>x.toLowerCase()===v):(p.siteMatches&&Object.hasOwn(p.siteMatches,v)?p.siteMatches[v]:undefined)}
  if(['GEOIP','SRC-GEOIP'].includes(c.type)){
    const parts=v.split(',').map(x=>x.trim())
    const country=parts[0]??''
    if(parts.slice(1).some(x=>!['src','no-resolve'].includes(x)))return
    const source=c.type==='SRC-GEOIP'||parts.includes('src')
    const address=source?p.sourceIP:p.ip
    if(!address && !source && p.unresolvedIP && parts.includes('no-resolve'))return false
    if(!address||!ip(address))return
    if(country==='lan'){
      const ranges=['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16','0.0.0.0/32','127.0.0.0/8','224.0.0.0/4','169.254.0.0/16','fc00::/7','::/128','::1/128','ff00::/8','fe80::/10']
      return ranges.some(range=>cidrMatch(address,range)===true)
    }
    const codes=source?p.sourceGeoIP:p.geoIP
    return codes?.some(x=>x.toLowerCase()===country)
  }
  if(['IP-CIDR','IP-CIDR6','SRC-IP-CIDR'].includes(c.type)){
    const parts=c.value.split(',')
    if(parts.slice(1).some(x=>!['src','no-resolve'].includes(x.trim())))return
    const source=c.type==='SRC-IP-CIDR'||parts.slice(1).includes('src')
    if(!source&&!p.ip&&p.unresolvedIP&&parts.slice(1).includes('no-resolve'))return false
    return cidrMatch(source?p.sourceIP:p.ip,parts[0]??'')
  }
  if(c.type==='DST-PORT')return portMatch(p.port,c.value)
  if(c.type==='SRC-PORT')return portMatch(p.sourcePort,c.value)
  if(c.type==='IN-PORT')return portMatch(p.inPort,c.value)
  const children=c.children.map(x=>match(x,p))
  if(c.type==='AND'&&children.length)return children.includes(false)?false:children.every(x=>x===true)?true:undefined
  if(c.type==='OR'&&children.length)return children.includes(true)?true:children.every(x=>x===false)?false:undefined
  if(c.type==='NOT'&&children.length===1)return children[0]===undefined?undefined:!children[0]
}
export function simulatePacket(config:Mapping,p:Packet):Trace{
  const sub=asMap(config['sub-rules'])
  const active=new Set<string>()
  function visit(list:string):Trace{
    if(active.has(list)||active.size>=64)return {status:'unknown',list}
    active.add(list)
    try{
      const rules=asList(list===''?config.rules:sub[list])
      for(const [index,raw] of rules.entries()){
        const loc={index,list}
        if(typeof raw!=='string')return {status:'unknown',...loc}
        const r=parseRule(raw)
        const row={...loc,raw}
        if(!r.structured)return {status:'unknown',...row}
        if(r.type==='SUB-RULE'){
          const condition=parseCondition(r.value)
          const result=condition?match(condition,p):undefined
          if(result===undefined)return {status:'unknown',...row}
          if(!result)continue
          if(!Object.hasOwn(sub,r.target))return {status:'unknown',...row}
          const child=visit(r.target)
          if(child.status!=='none')return child
          continue
        }
        const children=logicalTypes.includes(r.type)?parseChildren(r.value):[]
        if(!children)return {status:'unknown',...row}
        // Options are significant for source IP matching, and otherwise conservatively unknown.
        if(r.options.some(x=>x!=='no-resolve'&&!(x==='src'&&['IP-CIDR','IP-CIDR6','SRC-IP-CIDR','GEOIP','SRC-GEOIP'].includes(r.type))))return {status:'unknown',...row}
        const value=['IP-CIDR','IP-CIDR6','SRC-IP-CIDR','GEOIP','SRC-GEOIP'].includes(r.type)?[r.value,...r.options].join(','):r.value
        const result=match({type:r.type,value,children},p)
        if(result===undefined)return {status:'unknown',...row}
        if(result&&r.target==='PASS')continue
        if(result)return {status:'match',...row,target:r.target}
      }
      return {status:'none'}
    }finally{active.delete(list)}
  }
  return visit('')
}
export function geoSiteCategories(config:Mapping):string[]{
  const result=new Set<string>()
  const add=(c:Condition)=>{
    if(c.type==='GEOSITE')result.add(c.value.toLowerCase())
    for(const child of c.children)add(child)
  }
  for(const {rules} of ruleLists(config))for(const raw of strings(rules)){
    const r=parseRule(raw)
    if(!r.structured)continue
    if(r.type==='GEOSITE')result.add(r.value.toLowerCase())
    if(logicalTypes.includes(r.type))for(const child of parseChildren(r.value)??[])add(child)
    if(r.type==='SUB-RULE'){const c=parseCondition(r.value);if(c)add(c)}
  }
  return [...result]
}
export function groupGraph(config:Mapping){
  const groups=asList(config['proxy-groups']).map(asMap)
  const names=new Set(groups.map(g=>String(g.name??'')))
  return groups.map(g=>({name:String(g.name??''),type:String(g.type??''),children:strings(g.proxies).filter(x=>names.has(x)),members:strings(g.proxies).filter(x=>!names.has(x)),providers:strings(g.use),dynamic:!!(g['include-all']||g['include-all-proxies']||g['include-all-providers']||g.filter)}))
}
export function extraDiagnostics(config:Mapping,platform:string):Issue[]{
  const issues:Issue[]=[]
  const warn=(path:string,message:string)=>issues.push({level:'warning',path,message})
  for(const {path,rules} of ruleLists(config)){
    // Linear-time index of preceding suffix conditions, not an O(n²) rule comparison.
    const suffixes=new Map<string,number>(),domains=new Map<string,number>()
    for(const [i,v] of rules.entries()){
      if(typeof v!=='string')continue
      const r=parseRule(v),loc=path.join('.')+'['+i+']'
      if(!r.structured)continue
      if(['DOMAIN','DOMAIN-SUFFIX'].includes(r.type)&&r.options.length===0){
        const d=r.value.toLowerCase()
        let earlier=r.type==='DOMAIN'?domains.get(d):undefined
        const parts=d.split('.')
        for(let j=0;j<parts.length;j++){
          const hit=suffixes.get(parts.slice(j).join('.'))
          if(hit!==undefined&&(earlier===undefined||hit<earlier))earlier=hit
        }
        if(earlier!==undefined)warn(loc,'Domain condition is covered by earlier rule #'+(earlier+1))
        const map=r.type==='DOMAIN'?domains:suffixes
        if(r.target!=='PASS'&&!map.has(d))map.set(d,i)
      }
      if(platform==='Clash Mi iOS'&&/^(SRC-)?IP-ASN$/.test(r.type))warn(loc,'Clash Mi iOS: ASN rules may be ignored by the studied fork')
    }
  }
  const used=new Set<string>()
  const dns=asMap(config.dns)
  // Advisory only. Opaque configurations and core/client-generated references are not enumerable.
  for(const {rules} of ruleLists(config))for(const raw of strings(rules)){
    const r=parseRule(raw)
    if(r.type==='RULE-SET')used.add(r.value)
    for(const m of raw.matchAll(/\(RULE-SET,([^,)]+)/g))used.add(m[1]!.trim())
  }
  for(const key of ['nameserver-policy','proxy-server-nameserver-policy'])for(const name of Object.keys(asMap(dns[key])))if(name.startsWith('rule-set:'))for(const v of name.slice(9).split(','))used.add(v.trim())
  for(const v of strings(dns['fake-ip-filter']))if(v.startsWith('rule-set:'))used.add(v.slice(9))
  for(const name of Object.keys(asMap(config['rule-providers'])))if(!used.has(name))warn('rule-providers.'+name,'No known reference found; check raw rules and client overrides')
  return issues
}
