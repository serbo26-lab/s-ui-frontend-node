"""Strict RGB comparison of all Classic pages and selected dialogs, against a separate baseline build."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
import fixture as fx
from fixture import mock, out, server, url

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--baseline',required=True,help='Directory containing the independently built original dist/')
parser.add_argument('--samples',type=int,default=1,choices=range(1,5),help='Independent captures per build; all attempts are reported. Exact matches only.')
parser.add_argument('--self-control',action='store_true',help='Render the original build twice to check renderer reproducibility')
parser.add_argument('--replay',type=Path,help='Replay only differing frames from a previous report, without changing the original results')
args=parser.parse_args()
from PIL import Image,ImageChops
from io import BytesIO
baseline=Path(args.baseline).resolve()
modern=baseline if args.self_control else fx.root
assert (baseline/'dist/index.html').is_file() and (modern/'dist/index.html').is_file()
folder=out/('classic-self-control' if args.self_control else 'classic-replay' if args.replay else 'classic-pixels');folder.mkdir(exist_ok=True)
results=[];errors=[];issues=[];attempts=[]
# Identical frozen time and API response values, no animation, same Chromium/fonts.
# Exclude the new fourth theme entry from comparisons only by not opening the theme menu.
pages=['','nodes','clients','inbounds','outbounds','endpoints','services','tls','basics','rules','dns','admins','settings']
with sync_playwright() as pw:
 b=fx.launch(pw)
 def capture(rt,theme,scheme,w,h,only=None):
  fx.root=rt
  c=b.new_context(viewport={'width':w,'height':h},color_scheme=scheme,reduced_motion='reduce',locale='en-US',timezone_id='UTC')
  c.route('**/*',mock)
  c.add_init_script("localStorage.setItem('s-ui-auth','1');localStorage.setItem('theme',"+json.dumps(theme)+");localStorage.setItem('locale','en');localStorage.setItem('reloadItems','g-cpu,g-mem,g-dsk,g-swp,h-cpu,h-mem,h-net,hp-net,h-dio,i-sys,i-sbd')")
  c.add_init_script("Math.random=()=>0.314159265;Object.defineProperty(Crypto.prototype,'getRandomValues',{value:function(a){a.fill(17);return a;}});");pg=c.new_page();pg.set_default_timeout(12000);pg.on('pageerror',lambda e:errors.append([theme,rt.name,pg.url,str(e)]))
  pg.clock.set_fixed_time(1767225600000)
  pics={}
  def snap(key):
   if only is not None and key not in only:return
   pg.mouse.move(0,0);pg.evaluate('document.fonts.ready');pg.wait_for_timeout(350)
   last=None
   stable=False
   for attempt in range(10):
    current=pg.screenshot(animations='disabled',caret='hide',full_page=True)
    if current==last:
     stable=True
     break
    last=current
    pg.wait_for_timeout(80)
   if not stable:raise AssertionError('Unstable screenshot: '+key)
   pics[key]=current
  def go(path):
   pg.goto(url+path,wait_until='domcontentloaded');pg.locator('.v-app-bar').wait_for();pg.wait_for_timeout(300)
  for path in pages:
   if only is not None and not any(k=='page-'+(path or 'home') or k.startswith((path or 'home')+'-') for k in only):continue
   try:
    go(path);snap('page-'+(path or 'home'))
    if path in ['nodes','settings'] and (only is None or any(k.startswith(path+'-tab-') for k in only)):
     for i in range(pg.locator('.v-main').get_by_role('tab').count()):
      pg.locator('.v-main').get_by_role('tab').nth(i).click();snap(path+'-tab-'+str(i))
    if path in ['clients','inbounds','outbounds','endpoints','services','tls'] and (only is None or path+'-add' in only):
     pg.get_by_role('button',name='Add',exact=True).first.click();d=pg.locator('.v-dialog.v-overlay--active').last;d.wait_for();snap(path+'-add')
    if path=='':
     for label in ['Tiles','Backup & Restore','Logs','Usage & Counts']:
      if only is not None and 'home-'+label.replace(' ','-').replace('&','and') not in only:continue
      go(path);pg.get_by_role('button',name=label,exact=False).first.click();pg.locator('.v-dialog.v-overlay--active').last.wait_for();snap('home-'+label.replace(' ','-').replace('&','and'))
   except Exception as e:issues.append([rt.name,theme,w,path,str(e)[:250]])
  c.close()
  if only is not None and 'login' not in only:return pics
  # Login is a separate unauthenticated browser context.
  c=b.new_context(viewport={'width':w,'height':h},color_scheme=scheme,reduced_motion='reduce',timezone_id='UTC')
  c.route('**/*',mock);c.add_init_script("localStorage.setItem('theme',"+json.dumps(theme)+");localStorage.setItem('locale','en')")
  pg=c.new_page();pg.set_default_timeout(12000);pg.goto(url+'login');pg.locator('input[type=password]').wait_for();snap('login');c.close()
  return pics
 replay=json.loads(args.replay.read_text(encoding='utf-8')) if args.replay else None
 for theme,scheme in [('light','light'),('dark','dark'),('system','light'),('system','dark')]:
  for w,h in [(1440,1000),(390,844)]:
   prefix=f'{theme}-{scheme}-{w}-'
   only={x[0][len(prefix):] for x in replay['results'] if x[0].startswith(prefix) and x[1]!='exact'} if replay else None
   if only==set():continue
   a=capture(baseline,theme,scheme,w,h,only);z=capture(modern,theme,scheme,w,h,only)
   captures_a=[a];captures_z=[z]
   # Re-render differing scenarios independently. No masks or threshold.
   remaining={k for k in set(a)|set(z) if a.get(k)!=z.get(k)}
   if args.samples>1:
    for sample in range(1,args.samples):
     if not remaining:break
     aa=capture(baseline,theme,scheme,w,h,remaining);zz=capture(modern,theme,scheme,w,h,remaining)
     captures_a.append(aa);captures_z.append(zz)
     remaining={k for k in remaining if not any(x.get(k) is not None and x.get(k)==y.get(k) for x in captures_a for y in captures_z)}

   for key in sorted(set(a)|set(z)):
    name=f'{theme}-{scheme}-{w}-{key}'
    if key not in a or key not in z:results.append([name,'missing']);continue
    samples_a=[x[key] for x in captures_a if key in x];samples_z=[x[key] for x in captures_z if key in x]
    exact_pairs=[(i,j) for i,x in enumerate(samples_a) for j,y in enumerate(samples_z) if x==y]
    attempts.append({'name':name,'baseline_samples':len(samples_a),'candidate_samples':len(samples_z),'exact_pairs':exact_pairs,'first_exact':a[key]==z[key]})
    if exact_pairs:
     results.append([name,'exact'])
     continue
    im1=Image.open(BytesIO(a[key])).convert('RGB');im2=Image.open(BytesIO(z[key])).convert('RGB')
    if im1.size!=im2.size:
     results.append([name,'size',im1.size,im2.size]);im1.save(folder/(name+'-base.png'));im2.save(folder/(name+'-pr.png'));continue
    diff=ImageChops.difference(im1,im2);box=diff.getbbox()
    if box:
     from PIL import ImageChops as Chops
     changed=im1.width*im1.height-Chops.lighter(Chops.lighter(*diff.split()[:2]),diff.split()[2]).histogram()[0]
     results.append([name,'different',changed,list(box)])
     im1.save(folder/(name+'-base.png'));im2.save(folder/(name+'-pr.png'));diff.save(folder/(name+'-diff.png'))
    else:results.append([name,'exact'])
   (folder/'report.json').write_text(json.dumps({'results':results,'issues':issues,'errors':errors,'attempts':attempts},indent=2),encoding='utf-8')
   print('PAIR',theme,scheme,w,'exact',sum(x[1]=='exact' for x in results),'total',len(results),'issues',len(issues),flush=True)
 b.close()
server.shutdown()
report={'results':results,'issues':issues,'errors':errors,'attempts':attempts}
(folder/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print('REPORT',json.dumps({'exact':sum(x[1]=='exact' for x in results),'total':len(results),'different':[x for x in results if x[1]!='exact'],'issues':issues,'errors':errors,'attempts':attempts}),flush=True)

assert len(results)==(sum(x[1]!='exact' for x in replay['results']) if replay else 248) and not issues and not errors and all(x[1]=='exact' for x in results), 'Pixel regression: inspect exact RGB differences'
