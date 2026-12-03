"""Finite modal configuration matrix, using the real compiled frontend."""
import itertools
import os
import json
import re
import traceback
from playwright.sync_api import sync_playwright
from fixture import launch, session, server, url, out, root, fixture

results = []
errors = []
failures = []

def run(browser, width, height):
    ctx, page = session(browser, 'modern', width, height)
    page.on('pageerror', lambda e: errors.append(str(e)))

    def go(path):
        page.goto(url + path, wait_until='domcontentloaded')
        page.locator('.v-app-bar').wait_for()

    def dialog():
        d = page.locator('.v-dialog.v-overlay--active').last
        d.wait_for()
        return d

    def open_form(path, label='Add', index=0):
        go(path)
        page.locator('.v-main').get_by_role('button', name=label, exact=True).nth(index).click()
        return dialog()

    def choose(select, text):
        select.click()
        menu = page.locator('.v-menu.v-overlay--active').last
        menu.wait_for()
        page.wait_for_timeout(120)
        menu.evaluate("m=>{for(let e of m.querySelectorAll('.v-overlay__content,.v-list,.v-virtual-scroll'))if(e.scrollHeight>e.clientHeight+5)e.scrollTop=0}")
        page.wait_for_timeout(100)
        item = menu.get_by_text(re.compile('^' + re.escape(text) + '$', re.I)).first
        for _ in range(24):
            if item.count() and item.evaluate("""e=>{let b=e.getBoundingClientRect();return b.width&&b.height&&e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}"""):
                break
            menu.evaluate("""m=>{let e=[...m.querySelectorAll('.v-overlay__content,.v-list,.v-virtual-scroll')].find(e=>e.scrollHeight>e.clientHeight+5&&getComputedStyle(e).overflowY!=='visible');if(e)e.scrollTop+=100}""")
            page.wait_for_timeout(70)
        item.click()
        page.wait_for_timeout(150)
        if select.locator('.v-select__selection-text').count()==1:assert select.locator('.v-select__selection-text').inner_text().strip().casefold()==text.casefold(),text

    def toggle(d, label, value):
        x = d.get_by_label(label, exact=True).first
        assert x.count(), label
        if x.is_checked() != value:
            x.click()
        assert x.is_checked() == value

    def verify(d, name):
        state = d.evaluate("""d=>{let e=d.querySelector('.v-overlay__content'),b=e.getBoundingClientRect();let visible=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[aria-hidden=true]');return {bounds:[b.x,b.y,b.width,b.height],overflow:[...d.querySelectorAll('.v-card-text,.v-card,.v-btn-toggle,.v-input,.v-field')].filter(e=>visible(e)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+4).map(e=>[e.className,e.clientWidth,e.scrollWidth,e.innerText.slice(0,100)]),controls:[...d.querySelectorAll('input,textarea,button,[role=tab]')].filter(visible).length}}""")
        b = state['bounds']
        assert b[0]>=-2 and b[1]>=-2 and b[0]+b[2]<=width+2 and b[1]+b[3]<=height+2, state
        assert not state['overflow'], state['overflow']
        assert state['controls']>0
        results.append({'width':width,'scenario':name,'controls':state['controls']})

    def test(name, fn):
        selected=os.environ.get("SUI_MATRIX_ONLY", "").split(",")
        if selected!=[""] and name not in selected:return
        before=len(results)
        try:
            fn()
            print('PASS',width,name,len(results)-before,flush=True)
        except Exception:
            failures.append({'width':width,'scenario':name,'error':traceback.format_exc()[-2000:]})
            print('FAIL',width,name,failures[-1]['error'],flush=True)

    def client(bulk=False):
        if bulk:
            go('clients')
            page.get_by_role('button',name='Tools',exact=True).click()
            page.locator('.v-menu.v-overlay--active').last.get_by_text('Add Bulk',exact=True).click()
            d=dialog()
        else:
            d=open_form('clients')
        for delay,reset in itertools.product([False,True],repeat=2):
            toggle(d,'Delay Start',delay)
            toggle(d,'Auto Reset',reset)
            assert d.get_by_label('Reset Days',exact=True).is_visible()==(delay or reset)
            verify(d,f'{"bulk-add" if bulk else "client"}/delay={delay}/reset={reset}')

    def rules(dns=False):
        d=open_form('dns' if dns else 'rules','Add Dns Rule' if dns else 'Add Rule')
        actions=['Route','Route Options','Reject','Predefined'] if dns else ['Route','Route Options','Bypass','Reject','Hijack DNS','Sniff','Resolve']
        for logical, action in itertools.product([False,True],actions):
            toggle(d,'Logical',logical)
            choose(d.locator('.v-select').first,action)
            if logical:
                for mode in ['and','or']:
                    choose(d.locator('.v-combobox').filter(has_text='Mode').first,mode)
                    verify(d,f'{"dns-rule" if dns else "rule"}/{action}/logical/{mode}')
            else:
                verify(d,f'{"dns-rule" if dns else "rule"}/{action}/simple')

    def ruleset():
        d=open_form('rules','Add Ruleset')
        for kind,fmt in itertools.product(['Local','Remote'],['source','binary']):
            choose(d.locator('.v-select').first,kind)
            choose(d.locator('.v-select').nth(1),fmt)
            assert d.get_by_label('URL',exact=True).is_visible()==(kind=='Remote')
            verify(d,f'ruleset/{kind}/{fmt}')

    def protocols(path,filename,enum):
        d=open_form(path)
        source=(root/'src/types'/filename).read_text(encoding='utf-8')
        keys=re.findall(r'^\s*(\w+):\s*[\x27"]',re.search(r'export const '+enum+r'\s*=\s*\{(.*?)\}',source,re.S)[1],re.M)
        assert keys
        for key in keys:
            tabs=d.get_by_role('tab')
            if tabs.count() and tabs.first.get_attribute('aria-selected')!='true':
                tabs.first.click()
                page.wait_for_timeout(150)
            choose(d.locator('.v-select:visible').first,key)
            verify(d,path+'/'+key+'/main')
            if path=='inbounds' and tabs.count()>1 and tabs.nth(1).is_visible():
                tabs.nth(1).click()
                page.wait_for_timeout(150)
                verify(d,path+'/'+key+'/client')
        assert len(keys)=={'inbounds':19,'outbounds':19,'endpoints':6,'services':8}[path],keys

    def dns_types():
        d=open_form('dns','Add Dns Server')
        for name in ['Local','MDNS','Hosts','TCP','UDP','TLS','QUIC','HTTPS','HTTP3','DHCP','FakeIP','Tailscale','Resolved']:
            choose(d.locator('.v-select').first,name)
            verify(d,'dns/'+name)

    def tls():
        d=open_form('tls')
        def options(values):
            d.get_by_role('button',name='TLS Options',exact=True).click()
            m=page.locator('.v-menu.v-overlay--active').last
            m.wait_for()
            for label,value in values.items():
                toggle(m,label,value)
            page.keyboard.press('Escape')
            page.wait_for_timeout(100)
        # All server TLS version pairs supported by the form (including invalid ordering:
        # the same existing validation behavior is retained).
        options({'Minimum Version':True,'Maximum Version':True})
        for low,high in itertools.product(['1.0','1.1','1.2','1.3'],repeat=2):
            sels=d.locator('.v-select:visible')
            choose(sels.filter(has_text='Minimum Version').first,low)
            choose(sels.filter(has_text='Maximum Version').first,high)
            verify(d,f'tls/version/{low}/{high}')
        for material in ['Use Path','Use Text']:
            d.get_by_role('button',name=material,exact=True).first.click()
            for store,ktls in itertools.product([False,True],repeat=2):
                options({'Root Store':store,'Kernel TLS':ktls})
                verify(d,f'tls/{material}/store={store}/ktls={ktls}')
        d.get_by_role('button',name='Reality',exact=True).click()
        for value in [False,True]:
            options({'Max Time Difference':value})
            verify(d,f'tls/reality/max-time={value}')

    def bulk_edit():
        go('clients')
        page.get_by_role('button',name='Tools',exact=True).click()
        page.locator('.v-menu.v-overlay--active').last.get_by_text('Edit Bulk',exact=True).click()
        d=dialog()
        scope=d.locator('.v-card-subtitle').filter(has_text=re.compile('^Clients$')).locator('xpath=ancestor::div[contains(concat(" ",normalize-space(@class)," ")," v-card ")][1]').last
        for action,target in itertools.product(['Change Limits','Add Inbounds','Remove Inbounds','Assign nodes','Remove Nodes','Delete bulk'],['None','All','Group','Clients']):
            choose(d.locator('.v-select').first,action)
            choose(scope.locator('.v-select').first,'None')
            if target!='None':choose(scope.locator('.v-select').first,target)
            save=d.get_by_role('button',name='Save',exact=True)
            assert save.is_enabled()==(target=='All'),(action,target)
            verify(d,f'bulk-edit/{action}/{target}/empty')
            if target in ['Group','Clients']:
                choose(scope.locator('.v-select').nth(1),'fixture' if target=='Group' else 'fixture-client')
                page.keyboard.press('Escape')
                assert save.is_enabled()
                verify(d,f'bulk-edit/{action}/{target}/selected')

    test('client-periods',client)
    test('bulk-client-periods',lambda:client(True))
    test('bulk-action-target',bulk_edit)
    test('rules',rules)
    test('dns-rules',lambda:rules(True))
    test('rulesets',ruleset)
    for path,filename,enum in [('inbounds','inbounds.ts','InTypes'),('outbounds','outbounds.ts','OutTypes'),('endpoints','endpoints.ts','EpTypes'),('services','services.ts','SrvTypes')]:
        test(path,lambda path=path,filename=filename,enum=enum:protocols(path,filename,enum))
    test('dns-types',dns_types)
    test('tls-combinations',tls)
    ctx.close()

try:
    with sync_playwright() as pw:
        browser=launch(pw)
        for width,height in [(390,844),(1440,1000)]:
            run(browser,width,height)
        browser.close()
finally:
    server.shutdown()
    report={'passed':results,'failures':failures,'page_errors':errors}
    (out/'modal-matrix.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print('REPORT',json.dumps({'passed':len(results),'failures':failures,'page_errors':errors}),flush=True)
assert results and not failures and not errors
if not os.environ.get('SUI_MATRIX_ONLY'):
    assert len(results)==2*(4+4+36+21+12+4+33+19+6+8+13+26), len(results)
