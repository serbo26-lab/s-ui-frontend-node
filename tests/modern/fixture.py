from pathlib import Path
import tempfile,threading,functools,http.server,json,time,urllib.parse
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[2]
out=Path(os.environ.get('SUI_TEST_OUTPUT', str(Path(tempfile.gettempdir())/'sui-modern-regression')))
out.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
 def translate_path(self,path):
  path=urllib.parse.urlsplit(path).path
  path=path.removeprefix('/app/').removeprefix('/')
  dist=(root/'dist').resolve()
  target=(dist/path).resolve()
  return str(target if target.is_relative_to(dist) and target.is_file() else dist/'index.html')
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)+'/app/'
settings={'webListen':'','webDomain':'','webPort':'2095','webCertFile':'','webKeyFile':'','webPath':'/app/','webURI':'','sessionMaxAge':'0','trafficAge':'30','statsBucketSeconds':'60','timeLocation':'UTC','subListen':'','subPort':'2096','subPath':'/sub/','subDomain':'','subCertFile':'','subKeyFile':'','subUpdates':'12','subEncode':'true','subShowInfo':'false','subRemarkPrefix':'true','subURI':'','subCustomHeaders':'','subJsonExt':'','subClashExt':'','subClashNoDefGrp':'false','subClashSprtAll':'false','subClashUdp':'false','globalReset':''}
fixture={'config':{'log':{'level':'info'},'route':{'rules':[],'rule_set':[]},'dns':{'servers':[],'rules':[]}},'clients':[{'id':1,'enable':True,'name':'fixture-client','config':{},'inbounds':[],'nodes':[],'direct_nodes':[],'links':[],'volume':10737418240,'expiry':0,'up':1024,'down':2048,'desc':'Synthetic fixture','group':'fixture'}],'inbounds':[],'outbounds':[],'endpoints':[],'services':[],'tls':[],'onlines':{'inbound':[],'outbound':[],'user':[]},'maintenance':False,'enableTraffic':True,'os':'linux'}
status={'cpu':23,'mem':{'current':1073741824,'total':4294967296},'dsk':{'current':4294967296,'total':85899345920},'swp':{'current':0,'total':1073741824},'net':{'recv':100000,'sent':200000,'precv':100,'psent':200},'dio':{'read':1024,'write':2048},'sys':{'hostName':'fixture','cpuType':'Fixture CPU','cpuCount':4,'ipv4':['192.0.2.10'],'ipv6':['2001:db8::10'],'appVersion':'1.0.0','coreVersion':'1.0.0','bootTime':1767225600-86400},'sbd':{'running':True,'maintenance':False,'stats':{'Alloc':50331648,'NumGoroutine':32,'Uptime':10000}},'db':{'clients':1,'inbounds':0,'outbounds':0,'endpoints':0,'services':0}}
nodes={'nodes':[],'agentupdates':[],'nodetemplates':[{'id':1,'name':'fixture-hy2','kind':'inbound','scope':'shared','protocol':'hysteria2','version':1,'config':{}}],'tls_profiles':[],'nodeinbounds':[],'installations':[],'nodejobs':[],'nodeaccess':[]}
resources={'dnsprofiles':[],'domains':[],'certificates':[],'dnsrecords':[]}
def mock(route):
 u=urllib.parse.urlsplit(route.request.url)
 if u.scheme!='http' or u.netloc!=urllib.parse.urlsplit(url).netloc:
  route.abort();return
 if '/api/' not in u.path:
  route.continue_();return
 name=u.path.rsplit('/',1)[-1]
 response={'load':fixture,'status':status,'settings':settings,'checkUpdate':{'hasUpdate':False,'current':'1.0.0','latest':'1.0.0','url':'','method':'manual'},'nodes':nodes,'node-resources':resources,'node-template-version':{'spec':{'schema_version':1,'config':{},'entries':[{'enable':True,'protocol':'hysteria2','sources':{'tls':{'kind':'node_certificate'}}}]}},'users':[],'tokens':[],'keypairs':['PrivateKey: fixture-only','PublicKey: fixture-only'],'clients':{'clients':fixture['clients']},'inbounds':{'inbounds':[]},'outbounds':{'outbounds':[]},'stats':{'stats':{'0':[1234,5678],'1':[5678,9101],'2':[2048,4096]},'startTime':1767225600-3600,'bucketSpan':60,'numBuckets':60},'sessions':[],'logs':[],'events':[],'groups':[]}.get(name,{})
 if '/api/antiabuse/' in u.path:
  response={'settings':{'revision':1,'enabled':True,'default_limit':4,'activity_seconds':600,'transition_seconds':360,'trusted_proxies':[],'groups':[]},'groups':['fixture'],'events':[],'clients':{'scope':'fixture','enabled':True,'clients':[]}}.get(name,{})
 route.fulfill(status=200,content_type='application/json',body=json.dumps({'success':True,'msg':'','obj':response}))




import re,copy,traceback
writes=[]
original_mock=mock
nodes['nodes']=[{'id':1,'name':'fixture-node','enable':True,'address':'192.0.2.10','linkaddress':'node.example.test','inbound_template_ids':[],'desired_revision':2,'applied_revision':2,'settings_version':3,'last_seen':1767225600,'last_error':'','usage':{'clients':1,'groups':1},'assignment_mode':'node','agent_protocol':2,'template_target_version':1,'agent_running':True,'agent_traffic_available':True}]
fixture['inbounds']=[{'id':1,'tag':'fixture-in','type':'vless','listen':'::','listen_port':443,'options':{}}]
fixture['outbounds']=[{'id':1,'tag':'direct','type':'direct','options':{}}]
fixture['config']['dns']['servers']=[{'tag':'fixture-dns','type':'local'}]
def mock(route):
 u=urllib.parse.urlsplit(route.request.url)
 if u.scheme!='http' or u.netloc!=urllib.parse.urlsplit(url).netloc:route.abort();return
 name=u.path.rsplit('/',1)[-1]
 if name=='save' or (name.startswith('node-') and route.request.method=='POST'):
  raw=route.request.post_data or '{}'
  try: data=json.loads(raw)
  except: data={k:v[-1] for k,v in urllib.parse.parse_qs(raw).items()}
  try: data['data']=json.loads(data['data']) if isinstance(data.get('data'),str) else data.get('data')
  except:pass
  writes.append({'endpoint':name,'body':data})
  # Never forward a mutation, even if the request shape is unexpected.
  response=copy.deepcopy(nodes if data.get('object') in ['nodes','nodetemplates'] or name.startswith('node-') else fixture)
  if data.get('object')=='config':response['config']=data['data']
  route.fulfill(status=200,content_type='application/json',body=json.dumps({'success':True,'msg':'','obj':response}));return
 if name=='node-workspace':
  response={'spec':{'entries':[]},'tasks':[],'connections':[],'overrides':[],'events':[],'problems':[]}
  route.fulfill(status=200,content_type='application/json',body=json.dumps({'success':True,'msg':'','obj':response}));return
 if route.request.method not in ['GET','HEAD'] and '/api/' in u.path:
  # Permit existing read-style POST endpoints only through the fixture.
  original_mock(route);return
 original_mock(route)


# Populated, synthetic fixtures matching the source DTOs.
fixture['inbounds']=[{'id':1,'tag':'fixture-in','type':'vless','enable':True,'listen':'::','listen_port':443,'tls_id':1,'users':[],'addrs':[],'out_json':{}}]
fixture['outbounds']=[{'id':1,'tag':'fixture-out','type':'direct'}]
fixture['endpoints']=[{'id':1,'tag':'fixture-endpoint','type':'wireguard','address':['192.0.2.10/32'],'peers':[],'private_key':'fixture-only'}]
fixture['services']=[{'id':1,'tag':'fixture-service','type':'resolved','listen':'::','listen_port':53,'tls_id':0}]
fixture['tls']=[{'id':1,'name':'fixture-tls','server':{'enabled':True,'server_name':'fixture.example.test'},'client':{}}]
fixture['config']['route']={'rules':[{'action':'route','outbound':'fixture-out','domain':['example.test']}],'rule_set':[{'type':'local','tag':'fixture-set','format':'source','path':'fixture.json'}]}
fixture['config']['dns']['servers']=[{'tag':'fixture-dns','type':'local'}]
fixture['config']['dns']['rules']=[{'action':'route','server':'fixture-dns','domain':['example.test']}]
old_mock=mock
entry={'connection_key':'fixture-entry','name':'fixture-hy2','protocol':'hysteria2','enable':True,'options':{'type':'hysteria2','tag':'fixture-hy2','listen':'::','listen_port':443,'tls':{'enabled':True}},'sources':{},'client_options':{},'client_tls':{}}
workspace={'spec':{'schema_version':1,'config':{},'entries':[entry]},'tasks':[],'connections':[{'id':1,'connection_key':'fixture-entry','display_name':'fixture-hy2','type':'hysteria2','enable':True,'retired':False,'options':entry['options']}],'overrides':[{'connection_key':'fixture-entry','path':'/listen_port','operation':'set','source':{'kind':'literal','value':8443}}]}
def mock(route):
 u=urllib.parse.urlsplit(route.request.url)
 if u.scheme!='http' or u.netloc!=urllib.parse.urlsplit(url).netloc:route.abort();return
 name=u.path.rsplit('/',1)[-1]
 response={
  'changes':[{'id':1,'dateTime':1767225600,'actor':'fixture','key':'route','action':'edit','obj':{'fixture':'X'*600},'index':1}],
  'users':[{'id':1,'username':'fixture-admin','lastLogin':'2026-01-01 12:00:00 192.0.2.10'}],
  'inbounds':{'inbounds':fixture['inbounds']},
  'outbounds':{'outbounds':fixture['outbounds']},
  'endpoints':{'endpoints':fixture['endpoints']},
  'services':{'services':fixture['services']},
  'tls':{'tls':fixture['tls']},
  'node-workspace':workspace,
 }
 if '/api/' in u.path and name in response and route.request.method=='GET':
  route.fulfill(status=200,content_type='application/json',body=json.dumps({'success':True,'msg':'','obj':response[name]}));return
 old_mock(route)

fixture['onlines']['user']=['fixture-client']
fixture['endpoints'][0].update({'listen_port':51820,'peers':[{'public_key':'fixture-peer-public','allowed_ips':['192.0.2.11/32']}],'ext':{'public_key':'fixture-interface-public','keys':[{'public_key':'fixture-peer-public','private_key':'fixture-placeholder'}],'server':'fixture.example.test'}})
nodes['installations']=[{'node_id':1,'ip':'192.0.2.10','ssh_port':22,'ssh_user':'fixture','ready':True,'domain':'fixture.example.test','protocols':['hysteria2'],'control_port':12345,'host_protocol':2}]
previous=mock
def mock(route):
 u=urllib.parse.urlsplit(route.request.url)
 if u.scheme!='http' or u.netloc!=urllib.parse.urlsplit(url).netloc:route.abort();return
 name=u.path.rsplit('/',1)[-1]
 if '/api/' in u.path:
  if name=='sessions':obj=[{'id':'fixture-session','inbound':'fixture-in','user':'fixture-client','outbound':'fixture-out','network':'tcp','source':'192.0.2.10:12345','destination':'192.0.2.11:443','domain':'fixture.example.test','createdAt':1767225600-60,'up':1024,'down':2048}]
  elif name=='checkUpdate':obj={'current':'1.0.0','latest':'1.0.1','hasUpdate':True,'url':'https://example.test','method':'manual'}
  elif name=='closeSessions':obj={};writes.append({'endpoint':name})
  else:previous(route);return
  route.fulfill(status=200,content_type='application/json',body=json.dumps({'success':True,'msg':'','obj':obj}));return
 previous(route)

# Browser only talks to this local server. All API responses are synthetic.
import os
def launch(pw):
    return pw.chromium.launch(executable_path=os.environ.get('SUI_TEST_CHROME') or None,headless=True,args=['--disable-gpu','--disable-lcd-text','--disable-font-subpixel-positioning','--force-device-scale-factor=1'])
def session(b,theme,width,height,scheme='dark'):
    ctx=b.new_context(viewport={'width':width,'height':height},color_scheme=scheme,locale='en-US',timezone_id='UTC',reduced_motion='reduce')
    ctx.route('**/*',mock)
    ctx.add_init_script("localStorage.setItem('s-ui-auth','1');localStorage.setItem('theme',"+json.dumps(theme)+");localStorage.setItem('locale','en');localStorage.setItem('reloadItems','g-cpu,g-mem,g-dsk,g-swp,h-cpu,h-mem,h-net,hp-net,h-dio,i-sys,i-sbd')")
    ctx.add_init_script("Math.random=()=>0.314159265;Object.defineProperty(Crypto.prototype,'getRandomValues',{value:function(a){a.fill(17);return a;}})")
    page=ctx.new_page()
    page.clock.set_fixed_time(1767225600000)
    page.set_default_timeout(10000)
    return ctx,page
