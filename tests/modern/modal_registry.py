"""Exercise the existing modal registry in the real frontend."""
import re, json, traceback
from playwright.sync_api import sync_playwright
from fixture import launch, session, server, url, out, root
# Current build only; all requests intercepted, synthetic fixtures.
results=[];issues=[];errors=[];geometry=[]
with sync_playwright() as pw:
 b=launch(pw)
 for w,h in [(390,844),(1440,1000)]:
  c,pg=session(b,'modern',w,h);pg.set_default_timeout(8000);pg.on('pageerror',lambda e:errors.append({'page':pg.url,'error':str(e)}));pg.on('console',lambda m:errors.append({'page':pg.url,'error':m.text[:300]}) if m.type=='error' else None)
  def go(path):
   pg.goto(url+path);pg.locator('.v-app-bar').wait_for();pg.wait_for_timeout(200)
  def dialog():
   d=pg.locator('.v-dialog.v-overlay--active').last;d.wait_for();pg.wait_for_timeout(150);return d
  def choose(sel,label):
   sel.click();m=pg.locator('.v-menu.v-overlay--active').last;m.wait_for()
   item=m.get_by_text(re.compile('^'+re.escape(label)+'$',re.I)).first
   for i in range(18):
    if item.count():
     try:
      if item.evaluate("e=>{let b=e.getBoundingClientRect();return b.width&&b.height&&e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}"):break
     except:pass
    m.evaluate("m=>{let e=[...m.querySelectorAll('.v-overlay__content,.v-list,.v-virtual-scroll')].find(e=>e.scrollHeight>e.clientHeight+5&&getComputedStyle(e).overflowY!=='visible');if(e)e.scrollTop+=100}")
    pg.wait_for_timeout(100)
   item.click();pg.wait_for_timeout(130)
  def inspect(d,name):
   a=d.evaluate("""d=>{let e=d.querySelector('.v-overlay__content'),b=e.getBoundingClientRect();return {bounds:[b.x,b.y,b.width,b.height],fields:d.querySelectorAll('input,textarea,button').length,overflow:[...d.querySelectorAll('.v-card-text,.v-card,.v-btn-toggle,.v-input,.v-field')].filter(e=>e.getClientRects().length&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+4).map(e=>[e.className,e.clientWidth,e.scrollWidth,e.innerText.slice(0,80)])}}""")
   geometry.append({'width':w,'name':name,**a})
   b=a['bounds'];assert b[0]>=-2 and b[1]>=-2 and b[0]+b[2]<=w+2 and b[1]+b[3]<=h+2,a
   assert not a['overflow'],a['overflow']
   assert a['fields']>0 or name in ['wireguard-qr','update']
   pg.screenshot(path=str(out/('acceptance-'+str(w)+'-'+name+'.png')))
  def check(name,fn):
   try:fn();results.append([w,name]);print('PASS',w,name,flush=True)
   except Exception as e:issues.append([w,name,traceback.format_exc()[-1200:]]);print('FAIL',w,name,str(e)[:250],flush=True)
  def dns():
   go('dns');pg.locator('.v-main button').filter(has_text=re.compile('^Add.*Server$',re.I)).first.click();d=dialog();sel=d.locator('.v-select').first
   for t in ['Local','MDNS','Hosts','TCP','UDP','TLS','QUIC','HTTPS','HTTP3','DHCP','FakeIP','Tailscale','Resolved']:
    if t.lower()!=sel.inner_text().splitlines()[-1].lower():choose(sel,t)
    assert t.lower() in sel.inner_text().lower()
    inspect(d,'dns-'+t)
   pg.keyboard.press('Escape')
  def modal(path,button,name,index=0):
   go(path)
   if path=='basics':pg.locator('.v-expansion-panel-title').filter(has_text=re.compile('HTTP Client',re.I)).first.click()
   pg.locator('.v-main').get_by_role('button',name=re.compile('^'+button+'$',re.I)).nth(index).click();d=dialog();inspect(d,name)
   for i,t in enumerate(d.get_by_role('tab').all()):
    t.click();pg.wait_for_timeout(130);inspect(d,name+'-tab'+str(i))
   pg.keyboard.press('Escape')
  def ruletools():
   for i,name in enumerate(['rule-import','ruleset-import','ruleset-preset']):
    go('rules');pg.get_by_role('button',name='Tools',exact=True).click();m=pg.locator('.v-menu.v-overlay--active').last;m.locator('.v-list-item').nth(i).click();d=dialog();inspect(d,name)
    for j,t in enumerate(d.get_by_role('tab').all()):
     t.click();pg.wait_for_timeout(130);inspect(d,name+'-tab'+str(j))
    pg.keyboard.press('Escape')
  def edit(path,tag):
   go(path)
   card=pg.locator('.v-main .v-card').filter(has=pg.locator('.v-card-title').filter(has_text=re.compile('^'+re.escape(tag)+'$'))).first
   card.get_by_role('button',name='Edit',exact=True).click();d=dialog()
   assert d.locator('input').count()>0
   inspect(d,path+'-edit')
   for i,t in enumerate(d.get_by_role('tab').all()):
    t.click();pg.wait_for_timeout(150);inspect(d,path+'-edit-tab'+str(i))
   pg.keyboard.press('Escape')
  def overrides():
   go('nodes');pg.get_by_role('button',name='Open node fixture-node',exact=True).click();d=dialog()
   d.locator('button:has(.mdi-file-edit)').last.click();x=dialog()
   assert x.locator('input').count()>0
   inspect(x,'node-override')
   pg.keyboard.press('Escape');pg.wait_for_timeout(200)
   assert d.is_visible()
  def keyboard():
   go('settings');tabs=pg.locator('.v-main').get_by_role('tab');tabs.first.focus();pg.keyboard.press('ArrowRight');pg.keyboard.press('Enter');pg.wait_for_timeout(200)
   assert tabs.nth(1).get_attribute('aria-selected')=='true'
   pg.keyboard.press('Tab');assert pg.evaluate('document.activeElement!==document.body')
   go('clients');pg.get_by_role('button',name='Add',exact=True).focus();pg.keyboard.press('Enter');d=dialog()
   pg.keyboard.press('Escape');pg.wait_for_timeout(200);assert not d.is_visible()
  def open_modal(path,label,index=0):
   go(path);pg.locator('.v-main').get_by_role('button',name=re.compile('^'+label+'$',re.I)).nth(index).click();return dialog()
  def tools_modal(path,i):
   go(path);pg.get_by_role('button',name='Tools',exact=True).click();pg.locator('.v-menu.v-overlay--active').last.locator('.v-list-item').nth(i).click();return dialog()
  def icon_modal(path,selector):
   go(path);pg.locator('.v-main '+selector).first.click();return dialog()
  def home_modal(label):
   go('');pg.get_by_role('button',name=label,exact=False).first.click();return dialog()
  def http_modal():
   go('basics');pg.locator('.v-expansion-panel-title').filter(has_text=re.compile('HTTP Client',re.I)).first.click();pg.locator('.v-main').get_by_role('button',name='Add',exact=True).first.click();return dialog()
  def sessions_modal():
   go('clients');pg.locator('.v-main .v-chip').filter(has_text=re.compile('Online',re.I)).first.click();return dialog()
  def update_modal():
   go('');pg.locator('.v-app-bar .v-chip').filter(has_text=re.compile('1.0.1')).first.click();return dialog()
  cases={
   'Admin':lambda:open_modal('admins','Edit'),
   'Backup':lambda:home_modal('Backup & Restore'),
   'CertProvider':lambda:open_modal('tls','Add',1),
   'Changes':lambda:open_modal('admins','Changes'),
   'Client':lambda:open_modal('clients','Add'),
   'ClientAddBulk':lambda:tools_modal('clients',0),
   'ClientEditBulk':lambda:tools_modal('clients',1),
   'Dns':lambda:open_modal('dns','Add.*Server'),
   'DnsRule':lambda:open_modal('dns','Add.*Rule'),
   'Endpoint':lambda:open_modal('endpoints','Add'),
   'HttpClient':http_modal,
   'Inbound':lambda:open_modal('inbounds','Add'),
   'Logs':lambda:home_modal('Logs'),
   'Outbound':lambda:open_modal('outbounds','Add'),
   'OutboundBulk':lambda:open_modal('outbounds','Add Bulk'),
   'QrCode':lambda:icon_modal('clients','.mdi-qrcode'),
   'Rule':lambda:open_modal('rules','Add Rule'),
   'RuleImport':lambda:tools_modal('rules',0),
   'Ruleset':lambda:open_modal('rules','Add Ruleset'),
   'RulesetImport':lambda:tools_modal('rules',1),
   'RulesetPreset':lambda:tools_modal('rules',2),
   'Service':lambda:open_modal('services','Add'),
   'Sessions':sessions_modal,
   'Stats':lambda:icon_modal('clients','.mdi-chart-line'),
   'Tls':lambda:open_modal('tls','Add'),
   'Token':lambda:open_modal('admins','Token'),
   'Update':update_modal,
   'UsageStats':lambda:home_modal('Usage & Counts'),
   'WgQrCode':lambda:icon_modal('endpoints','.mdi-qrcode')}
  def traverse(name,fn):
   d=fn();pg.wait_for_timeout(200)
   focusable=d.evaluate("""d=>[...d.querySelectorAll('button,input,textarea,a[href],[tabindex]')].filter(e=>e.tabIndex>=0&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[aria-hidden=true]')).length""")
   seen=[];suspects=d.evaluate("""d=>[...d.querySelectorAll('[role=button],a[href],.v-chip--link,.v-icon--clickable')].filter(e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.disabled&&e.getAttribute('aria-disabled')!=='true').filter(e=>e.tabIndex<0||(!e.getAttribute('aria-label')&&!e.textContent.trim()&&!e.getAttribute('title'))).map(e=>[e.tagName,e.className,e.tabIndex,e.outerHTML.slice(0,200)])""")
   geometry.append({'width':w,'name':name,'focusable':focusable,'suspect':suspects})
   assert focusable>0,name
   for i in range(min(65,focusable+3)):
    pg.keyboard.press('Tab')
    v=pg.evaluate("""()=>{let e=document.activeElement;return {inside:!!e.closest('.v-dialog.v-overlay--active'),disabled:e.disabled||e.getAttribute('aria-disabled')==='true',tag:e.tagName}}""")
    seen.append(v);assert v['inside'] and not v['disabled'],v
   for i in range(3):
    pg.keyboard.press('Shift+Tab');assert pg.evaluate("!!document.activeElement.closest('.v-dialog.v-overlay--active')")
   pg.keyboard.press('Escape');pg.wait_for_timeout(200);assert not d.is_visible()
  assert set(cases)=={f.stem for f in (root/'src/layouts/modals').glob('*.vue')}
  for name,fn in cases.items():check(name,lambda name=name,fn=fn:traverse(name,fn))
  c.close()
 b.close()
server.shutdown()
report={'passed':results,'issues':issues,'errors':errors,'geometry':geometry}
(out/'modal-keyboard-registry.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print('REPORT',json.dumps({'passed':len(results),'issues':issues,'errors':errors,'geometry':len(geometry)},ensure_ascii=True),flush=True)

assert len(results)==58 and not issues and not errors
