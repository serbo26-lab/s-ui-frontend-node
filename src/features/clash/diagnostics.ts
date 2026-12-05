import { asList,asMap,strings,parseRule,parseCondition,parseChildren,logicalTypes,ruleLists,builtins, type Mapping,type Issue,type Condition,type Value } from './model'
import { proxyFields,protocolSchemas } from './schema'

export function detailedValidation(config:Mapping):Issue[]{
  const issues:Issue[]=[]
  const add=(level:Issue['level'],path:string,message:string)=>issues.push({level,path,message})
  const proxies=asList(config.proxies).map(asMap)
  const groups=asList(config['proxy-groups']).map(asMap)
  const groupNames=new Set(groups.map(g=>String(g.name??'')))
  const allNames=new Set<string>()
  const edges=new Map<string,string[]>()
  function entity(name:Value|undefined,path:string,group:boolean){
    if(typeof name!=='string'||!name.trim()){add('error',path,'Name is required');return}
    if(/[\r\n,]/.test(name))add('warning',path,'Comma or line break may make rule references ambiguous')
    if(allNames.has(name))add('error',path,'Duplicate proxy or group name: '+name)
    allNames.add(name)
    if(builtins.includes(name)&&!(group&&name==='GLOBAL'))add('error',path,'Name conflicts with built-in policy: '+name)
  }
  for(const [i,p] of proxies.entries()){
    const path='proxies['+i+']'
    entity(p.name,path,false)
    const type=String(p.type??'')
    if(!Object.hasOwn(protocolSchemas,type))add('warning',path+'.type','Unknown proxy protocol for cataloged Mihomo')
    else{
      for(const field of proxyFields(type)){
        if(field.required && (p[field.key]===undefined||p[field.key]===null||p[field.key]===''))
          add('error',path+'.'+field.key,'Missing required proxy field')
      }
    }
    if(typeof p.port==='number' && (!Number.isInteger(p.port)||p.port<1||p.port>65535))add('error',path+'.port','Proxy port must be 1–65535')
    if(p['skip-cert-verify']===true)add('warning',path,'TLS certificate verification disabled')
    const mux=asMap(p.smux)
    if(mux.enabled===true && Number(mux['max-streams'])>0 && (Number(mux['max-connections'])>0||Number(mux['min-streams'])>0))add('warning',path+'.smux','max-streams conflicts with max-connections/min-streams')
    if(typeof p.name==='string'&&typeof p['dialer-proxy']==='string')edges.set(p.name,[p['dialer-proxy']])
  }
  for(const [i,g] of groups.entries()){
    const path='proxy-groups['+i+']'
    entity(g.name,path,true)
    if(typeof g.name==='string')edges.set(g.name,strings(g.proxies))
    for(const key of ['interval','timeout','tolerance','max-failed-times']){
      const n=g[key]
      if(typeof n==='number' && (!Number.isInteger(n)||n<0))add('error',path+'.'+key,'Expected a non-negative integer')
    }
    if(g.type==='load-balance'&&g.strategy&&!['consistent-hashing','round-robin','sticky-sessions'].includes(String(g.strategy)))add('warning',path+'.strategy','Unknown balancing strategy')
  }
  // Existing group-only cycle diagnostics live in validate(); this adds mixed proxy/group dialer cycles.
  const active=new Set<string>(),done=new Set<string>()
  function visit(name:string,chain:string[]){
    if(active.has(name)){
      const cycle=chain.slice(chain.indexOf(name))
      if(cycle.some(x=>!groupNames.has(x)))add('error','proxies','Dialer dependency cycle: '+[...cycle,name].join(' → '))
      return
    }
    if(done.has(name))return
    active.add(name)
    for(const target of edges.get(name)??[])if(edges.has(target))visit(target,[...chain,name])
    active.delete(name);done.add(name)
  }
  for(const n of edges.keys())visit(n,[])
  const providers=asMap(config['rule-providers'])
  for(const [key,p] of Object.entries(asMap(config['proxy-providers']))){
    const provider=asMap(p),path='proxy-providers.'+key
    if(provider.type==='http'&&!provider.url)add('error',path,'HTTP provider requires URL')
    if(provider.type==='file'&&!provider.path)add('error',path,'File provider requires path')
    if(provider.type==='inline'&&!Array.isArray(provider.payload))add('error',path,'Inline provider requires payload sequence')
  }
  for(const [key,p] of Object.entries(providers)){
    const provider=asMap(p),path='rule-providers.'+key
    if(provider.type==='inline'&&!Array.isArray(provider.payload))add('error',path,'Inline provider requires payload sequence')
    if(!['domain','ipcidr','classical'].includes(String(provider.behavior)))add('warning',path+'.behavior','Unknown rule provider behavior')
    if(provider.format&&!['yaml','text','mrs'].includes(String(provider.format)))add('warning',path+'.format','Unknown provider format')
  }
  function inspectCondition(c:Condition,path:string){
    if(c.type==='NOT'&&c.children.length!==1)add('error',path,'NOT requires exactly one condition')
    if(['AND','OR'].includes(c.type)&&c.children.length<2)add('warning',path,c.type+' normally requires multiple conditions')
    if(c.type==='RULE-SET'&&!Object.hasOwn(providers,c.value.split(',')[0]?.trim()??''))add('error',path,'Unknown nested rule provider: '+c.value)
    for(const child of c.children)inspectCondition(child,path)
  }
  for(const {path,rules} of ruleLists(config)){
    const seen=new Map<string,number>()
    for(const [i,v] of rules.entries()){
      if(typeof v!=='string')continue
      const r=parseRule(v),loc=path.join('.')+'['+i+']'
      if(!r.structured)continue
      const matchKey=[r.type,r.value,...r.options].join(',')
      if(seen.has(matchKey)&&r.type!=='SUB-RULE')add('warning',loc,'Same condition already appears at #'+(seen.get(matchKey)!+1))
      else seen.set(matchKey,i)
      if(r.type==='NETWORK'&&!['tcp','udp'].includes(r.value.toLowerCase()))add('error',loc,'NETWORK expects tcp or udp')
      if(logicalTypes.includes(r.type)){
        const children=parseChildren(r.value)
        if(children)inspectCondition({type:r.type,value:'',children},loc)
      }
      if(r.type==='SUB-RULE'){const c=parseCondition(r.value);if(c)inspectCondition(c,loc)}
    }
  }
  const dns=asMap(config.dns)
  if(dns.enable===true&&!strings(dns.nameserver).length)add('warning','dns.nameserver','No primary DNS servers configured')
  if(dns['enhanced-mode']==='fake-ip'&&typeof dns['fake-ip-range']==='string'&&!dns['fake-ip-range'].includes('/'))add('error','dns.fake-ip-range','Expected a CIDR range')
  for(const section of ['nameserver-policy','proxy-server-nameserver-policy']){
    for(const key of Object.keys(asMap(dns[section])))if(key.startsWith('rule-set:')){
      for(const provider of key.slice(9).split(',').map(x=>x.trim()))if(!Object.hasOwn(providers,provider))add('error','dns.'+section,'Unknown DNS rule provider: '+provider)
    }
  }
  for(const key of ['port','socks-port','mixed-port','redir-port','tproxy-port']){
    const n=config[key]
    if(typeof n==='number'&&(!Number.isInteger(n)||n<0||n>65535))add('error',key,'Port must be 0–65535')
  }
  return issues
}
