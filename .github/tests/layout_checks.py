"""Geometry and usability checks of populated panel pages and real dialogs.

Inspect layout, not a screenshot hash. Scrollable tables, tab strips and editor
surfaces may deliberately scroll, while ordinary cards and controls must fit.
"""
import json
import re

from playwright.sync_api import expect

WIDTHS = (320, 390, 768, 959, 960, 1440)
DIALOG_WIDTHS = (390, 768, 1440)
DESKTOP = dict(width=1440, height=900)
DIALOG = ".v-dialog.v-overlay--active .v-overlay__content"

GEOMETRY = """root => {
  const box = e => e.getBoundingClientRect();
  const shown = e => e.getClientRects().length && box(e).width > 0 && box(e).height > 0
    && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden=true]');
  const name = e => (e.getAttribute('aria-label') || e.querySelector('.v-card-title')?.textContent ||
    e.textContent || e.className || e.tagName).trim().slice(0, 60);
  const items = [...root.querySelectorAll('.v-card,.nodes-fact-tile,.client-roster tbody>tr.v-data-table__tr,'
    + '.nodes-basic-tiles>.v-expansion-panel,.nodes-http-tiles tbody>tr.v-data-table__tr')].filter(shown);
  const controls = [...root.querySelectorAll('.v-field,.v-selection-control,button.v-btn')].filter(shown);
  const deliberateScroll = e => {
    for(let p=e.parentElement; p && p!==root; p=p.parentElement) {
      if(p.matches('.v-slide-group__container,.v-table__wrapper,.v-field,.v-textarea,.v-list')) return true;
      if(['auto','scroll'].includes(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 2) return true;
    }
    return false;
  };
  const relevant = controls.filter(e => !deliberateScroll(e));
  const failures = [];
  const intersects = (a,b) => Math.min(a.right,b.right)-Math.max(a.left,b.left) > 3
    && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top) > 3;
  // A scrollable dialog body can extend behind a fixed footer in DOM
  // coordinates. Compare only the actual painted portion within clip boxes.
  const paintedBox = e => {
    const b = box(e);
    const rect = {left:b.left,right:b.right,top:b.top,bottom:b.bottom};
    for(let p=e.parentElement; p && p!==root; p=p.parentElement) {
      const css=getComputedStyle(p), clip=box(p);
      if (['auto','scroll','hidden','clip'].includes(css.overflowY)) {
        rect.top=Math.max(rect.top,clip.top); rect.bottom=Math.min(rect.bottom,clip.bottom);
      }
    }
    return rect;
  };
  const independent = (a,b) => !a.contains(b) && !b.contains(a);
  for (const [i,a] of items.entries()) {
    for (const b of items.slice(i+1)) {
      if(independent(a,b) && intersects(paintedBox(a),paintedBox(b))) failures.push('cards overlap: '+name(a)+' / '+name(b));
    }
  }
  for(const [i,a] of relevant.entries()) {
    const b = box(a), card = a.closest('.v-card,.v-expansion-panel');
    const limit = box(card && root.contains(card) ? card : root);
    if(b.left<limit.left-4 || b.right>limit.right+4) failures.push('control outside container: '+name(a));
    for(const c of relevant.slice(i+1)) {
      if(independent(a,c) && intersects(paintedBox(a),paintedBox(c))) failures.push('controls overlap: '+name(a)+' / '+name(c));
    }
  }
  return {cards:items.length, controls:controls.length, errors:failures.slice(0,12)};
}"""


def check_geometry(page, label, root, widths, min_cards=0, min_controls=1):
    page.mouse.move(page.viewport_size["width"] - 2, 1)
    for width in widths:
        page.set_viewport_size(dict(width=width, height=850))
        page.evaluate("document.fonts.ready")
        page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        expect(root).to_be_visible()
        outcome = root.evaluate(GEOMETRY)
        assert outcome["cards"] >= min_cards and outcome["controls"] >= min_controls, (label, width, outcome)
        assert not outcome["errors"], (label, width, outcome["errors"])
        page.wait_for_function("document.documentElement.scrollWidth <= innerWidth + 1", timeout=2500)
    print(label, "OK", flush=True)


def routing_draft(page, screen):
    active = page.locator(DIALOG).last
    def save_source(name):
        page.get_by_test_id("clash-source-name").locator("input").fill(name)
        page.get_by_test_id("clash-source-save").click()
        expect(page.get_by_test_id("clash-source-dialog")).not_to_be_visible()
    def add_rule(line):
        page.get_by_test_id("clash-item-add").click()
        field = active.get_by_label("YAML", exact=True)
        field.fill(line)
        active.get_by_role("button", name="Добавить", exact=True).click()
        expect(field).not_to_be_visible()

    page.get_by_test_id("clash-rule-sets").click()
    page.get_by_test_id("clash-item-add").click()
    screen("inline-rule-set", active, DIALOG_WIDTHS, cards=1)
    page.get_by_test_id("clash-payload").locator("textarea:not([readonly])").first.fill("+.example.test")
    save_source("Local")
    expect(active.get_by_text("Local", exact=True)).to_be_visible()
    active.get_by_role("tab").first.click()
    page.get_by_test_id("clash-addTable").click()
    save_source("LAN")
    screen("sub-rules", active, DIALOG_WIDTHS, cards=1)
    add_rule("RULE-SET,Local,DIRECT")
    page.get_by_test_id("clash-renameTable").click()
    save_source("Office")
    active.get_by_text("Office", exact=True).first.click()
    page.get_by_role("option", name="Основные правила", exact=True).click()
    add_rule("SUB-RULE,(NETWORK,TCP),Office")
    active.get_by_role("button", name="Применить", exact=True).last.click()
    expect(active).not_to_be_visible()


def panel_layout(browser, theme, base, intercept, assert_separate_cards):
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    chain_mode = None
    def route_layout(route):
        path = route.request.url.split("?", 1)[0]
        if route.request.method != "GET" and not path.endswith("/api/shadowrocketPreview"):
            return route.abort()
        return intercept(route, layout=True, chain_mode=chain_mode)
    page.route("**/*", route_layout)
    storage = {"s-ui-auth": "1", "theme": theme, "locale": "ru",
               "reloadItems": "g-cpu,g-mem,g-dsk,g-swp,h-cpu,h-mem,h-net,hp-net,h-dio,i-sys,i-sbd"}
    page.add_init_script(f"Object.assign(localStorage, {json.dumps(storage)})")
    main = page.locator("main")
    active = page.locator(DIALOG).last

    def go(path):
        page.set_viewport_size(DESKTOP)
        page.goto(base + path)
        expect(main).to_be_visible()

    def screen(label, root=main, widths=WIDTHS, cards=0, controls=1):
        check_geometry(page, f"{theme}/{label}", root, widths, cards, controls)
        page.set_viewport_size(DESKTOP)

    def open_dialog(label, button, scan_tabs=False, expansion=()):
        page.set_viewport_size(dict(width=390, height=850))
        button.click()
        expect(active).to_be_visible()
        screen(label, active, DIALOG_WIDTHS, cards=1)
        if scan_tabs:
            tabs = active.get_by_role("tab")
            names = [name.strip() for name in tabs.all_text_contents() if name.strip()]
            assert names, label
            for i, name in enumerate(names):
                tabs.nth(i).click()
                screen(label + "/" + name, active, DIALOG_WIDTHS, cards=1)
        for name in expansion:
            active.get_by_role("button", name=name, exact=True).click()
            screen(label + "/" + name, active, DIALOG_WIDTHS, cards=1)
        # Dialog action must be reachable rather than clipped by a card or toolbar.
        page.set_viewport_size(dict(width=390, height=850))
        close = active.get_by_role("button", name="Закрыть", exact=True).last
        if close.count():
            close.click()
        else:
            page.keyboard.press("Escape")
        expect(active).not_to_be_visible()
        page.set_viewport_size(DESKTOP)

    go("")
    cards = main.locator(".nodes-dashboard-tiles>.v-col>.v-card")
    expect(cards).to_have_count(11)
    assert_separate_cards(page, cards, WIDTHS + (1920,))
    screen("dashboard", cards=11)
    go("nodes")
    expect(main.locator(".nodes-node-field .nodes-node-card")).to_have_count(6)
    screen("nodes", cards=6)
    open_dialog("node-add", page.get_by_role("button", name="Добавить ноду", exact=True))
    go("nodes")
    open_dialog("node-workspace", page.get_by_role("button", name="Открыть ноду Fixture 1", exact=True), scan_tabs=True)
    go("nodes")
    for title in ("Шаблоны входящих", "DNS-профили"):
        page.get_by_role("tab", name=title, exact=True).click()
        screen("nodes/" + title, cards=6)
    go("clients")
    if theme == "nodes":
        cards = main.locator(".client-roster tbody>tr.v-data-table__tr")
        expect(cards).to_have_count(6)
        assert_separate_cards(page, cards, WIDTHS + (1920,))
        screen("client-cards", cards=6)
        page.locator(".nodes-client-view button").nth(1).click()
        expect(main.locator(".client-rows tbody>tr.v-data-table__tr")).to_have_count(6)
        screen("client-rows")
        page.locator(".nodes-client-view button").first.click()
        expect(cards).to_have_count(6)
        assert_separate_cards(page, cards, (320, 1440))
    else:
        expect(main.locator("tbody>tr.v-data-table__tr")).to_have_count(6)
        screen("client-rows")
    open_dialog("client-add", page.get_by_role("button", name="Добавить", exact=True).first, scan_tabs=True)
    go("clients")
    open_dialog("client-edit", main.get_by_role("button", name="Редактировать", exact=True).first, scan_tabs=True)
    go("clients")
    # Independent Clash assignments are not a warning on the Shadowrocket links card.
    main.get_by_role("button", name="Редактировать", exact=True).first.click()
    expect(active).to_be_visible()
    active.get_by_test_id("sr-client-tab").click()
    expect(active.get_by_test_id("sr-url-servers")).to_be_visible()
    expect(active.get_by_test_id("sr-link-issues")).to_have_count(0)
    active.get_by_test_id("sr-show-qr-servers").click()
    client_qr = page.locator(DIALOG).last
    expect(client_qr.get_by_test_id("sr-qr-servers")).to_be_visible()
    check_geometry(page, theme + "/shadowrocket-client-qr", client_qr, DIALOG_WIDTHS, min_cards=1)
    client_qr.get_by_label("Закрыть", exact=True).click()
    expect(page.get_by_test_id("sr-qr-servers")).not_to_be_visible()
    active.get_by_role("button", name="Закрыть", exact=True).last.click()
    expect(active).not_to_be_visible()
    go("clients")
    main.get_by_label("QR-код", exact=True).first.click()
    expect(active).to_be_visible()
    active.get_by_test_id("sr-qr-tab").click()
    expect(active.get_by_test_id("sr-qr-servers")).to_be_visible()
    expect(active.get_by_test_id("sr-link-issues")).to_have_count(0)
    check_geometry(page, theme + "/shadowrocket-qr", active, DIALOG_WIDTHS, min_cards=1)
    active.get_by_label("Закрыть", exact=True).click()
    expect(active).not_to_be_visible()
    go("clients")
    open_dialog("ip-control", page.get_by_role("button", name="Контроль IP", exact=True),
                expansion=("Дополнительные настройки", "Журнал"))
    for route, count in (("inbounds",6),("outbounds",6),("services",6),("endpoints",4),
                         ("tls",6),("rules",3),("dns",6),("admins",3)):
        go(route)
        if route in ("rules", "dns"):
            section = main.locator(".rule-table")
            rows = section.locator("tbody tr")
            expect(rows).to_have_count(6 if route == "rules" else 3)
            expect(rows.nth(0).locator("input")).to_be_checked()
            expect(rows.nth(1).locator("input")).not_to_be_checked()
            expect(main.locator(".nodes-library .v-card:visible, .nodes-resolver .v-card:visible")).to_have_count(count)
        else:
            section = main
            expect(main.locator(".nodes-object-grid .v-card:visible").first).to_be_visible()
        screen(route, cards=count)
        edit = section.get_by_role("button", name="Редактировать", exact=True).first
        open_dialog(route + "-edit", edit)
    go("basics")
    panels = main.locator(".v-expansion-panel-title")
    expect(panels.first).to_be_visible()
    for i in range(panels.count()):
        panels.nth(i).click()
        screen("basics/" + str(i))
    go("settings")
    tabs = main.get_by_role("tab")
    names = [t.strip() for t in tabs.all_text_contents() if t.strip()]
    assert len(names) >= 6, names
    for i, title in enumerate(names):
        tabs.nth(i).click()
        screen("settings/" + title)
    go("settings")
    main.get_by_role("tab", name="Happ подписка", exact=True).click()
    main.get_by_role("button", name="Конструктор", exact=True).click()
    active.get_by_role("tab", name="GeoSite / GeoIP").click()
    expect(active.locator("textarea:visible")).to_have_count(0)
    sources = active.locator(".v-select:visible")
    expect(sources).to_have_count(2)
    sources.first.locator(".v-field").click()
    page.get_by_role("option", name="RunetFreedom", exact=True).click()
    expect(active.get_by_role("status").filter(has_text="Категорий: 2")).to_be_visible()
    expect(active.locator("input[type=file][accept='.dat']")).to_have_count(0)
    screen("happ-geo", active, DIALOG_WIDTHS, cards=1)
    active.get_by_role("tab", name="JSON", exact=True).click()
    profile = json.loads(active.locator("textarea").first.input_value())
    assert profile["Geositeurl"].endswith("/russia-blocked-geosite/release/geosite.dat")
    fields = ("DirectSites", "ProxySites", "BlockSites", "DirectIp", "ProxyIp", "BlockIp")
    assert not profile["Geoipurl"] and not any(profile[key] for key in fields)
    active.get_by_role("tab", name="Правила", exact=True).click()
    selector = active.locator(".v-combobox input:visible").first
    selector.fill("extra")
    page.get_by_role("option", name="geosite:extra", exact=True).click()
    page.keyboard.press("Escape")
    active.get_by_role("tab", name="GeoSite / GeoIP").click()
    sources.first.locator(".v-field").click()
    page.get_by_role("option", name="Loyalsoldier", exact=True).click()
    expect(active.get_by_role("alert")).to_contain_text("geosite:extra")
    sources.first.locator(".v-field").click()
    page.get_by_role("option", name="Своя ссылка", exact=True).click()
    expect(active.locator(".v-file-input")).to_have_count(1)
    expect(active.get_by_role("alert")).not_to_be_visible()
    active.get_by_role("tab", name="JSON", exact=True).click()
    assert json.loads(active.locator("textarea").first.input_value())["DirectSites"] == ["geosite:extra"]
    page.once("dialog", lambda prompt: prompt.accept())
    active.get_by_role("button", name="Закрыть", exact=True).last.click()
    expect(active).not_to_be_visible()
    go("settings")
    main.get_by_role("tab", name="Подписка", exact=True).click()
    for app in ("clash", "happ", "shadowrocket"):
        card = page.get_by_test_id("import-" + app)
        expect(card).to_be_visible()
        card.locator(".v-expansion-panel-title").click()
        screen("subscription-import/" + app)
    go("settings")
    main.get_by_role("tab", name="Clash подписка", exact=True).click()
    open_dialog("clash-checks", main.get_by_test_id("clash-check-settings"))
    open_dialog("clash-constructor", main.get_by_role("button", name="Конструктор", exact=True), scan_tabs=True)
    # The same reusable mini editor must remain two-way in Clash.
    go("settings")
    main.get_by_role("tab", name="Clash подписка", exact=True).click()
    main.get_by_role("button", name="Конструктор", exact=True).click()
    active.get_by_role("button", name="Редактировать 1", exact=True).click()
    clash_entry = page.locator(DIALOG).last
    yaml_text = clash_entry.get_by_label("YAML", exact=True)
    expect(yaml_text).to_have_value("DOMAIN-SUFFIX,example.test,Auto")
    yaml_text.fill("DOMAIN,changed.example.test,DIRECT")
    expect(clash_entry.get_by_label("Условие", exact=True)).to_have_value("changed.example.test")
    clash_entry.get_by_role("button", name="Отмена", exact=True).click()
    expect(page.get_by_label("YAML", exact=True)).not_to_be_visible()
    routing_draft(page, screen)
    chain_mode = "populated"
    go("settings")
    page.get_by_test_id("sr-tab").click()
    page.get_by_test_id("sr-build").click()
    expect(active).to_be_visible()
    active.get_by_test_id("sr-tab-chains").click()
    chains = active.get_by_test_id("sr-chains")
    expect(chains.get_by_test_id("sr-chains-profile-1")).to_be_visible()
    expect(chains.get_by_test_id("sr-chains-local-1").locator("input[type=text]")).to_be_enabled()
    expect(chains.get_by_test_id("sr-chains-nodes-1").locator("input[type=text]")).to_be_enabled()
    expect(chains.get_by_test_id("sr-chains-warp-only-1").locator("input[type=text]")).to_be_enabled()
    expect(chains.get_by_test_id("sr-chains-profile-3")).to_be_visible()
    check_geometry(page, theme + "/shadowrocket-chains", chains, WIDTHS + (2048,))
    page.set_viewport_size(dict(width=1440, height=900))
    relative = chains.get_by_test_id("sr-chains-profile-1").evaluate("""row => {
      const tags = row.querySelector('[data-testid^="sr-chain-tag-"]');
      const fields = [...row.querySelectorAll('.v-field')];
      const center = el => {const r = el.getBoundingClientRect();return (r.top+r.bottom)/2};
      return fields.length === 3 && fields.every(f => Math.abs(center(tags)-center(f)) < 15);
    }""")
    assert relative, "WARP profile and its three controls must occupy one desktop row"
    details = chains.get_by_test_id("sr-chain-details")
    expect(details).to_have_attribute("aria-expanded", "false")
    details.click()
    expect(chains.get_by_text("Цепочки поддерживают VLESS", exact=False)).to_be_visible()
    details.click()
    expect(chains.get_by_text("Цепочки поддерживают VLESS", exact=False)).not_to_be_visible()
    # Test the actual live editors, not simply the tab geometry.
    active.get_by_test_id("sr-tab-rules").click()
    active.get_by_test_id("sr-rule-edit-2").click()
    entry = page.locator(DIALOG).last
    mini = entry.get_by_test_id("sr-mini-conf").locator("textarea")
    expect(mini).to_have_value("DOMAIN-SUFFIX,example.test,PROXY")
    entry.get_by_test_id("sr-match").locator("input").fill("changed.example.test")
    expect(mini).to_have_value("DOMAIN-SUFFIX,changed.example.test,PROXY")
    mini.fill("DOMAIN,edited.example.test,DIRECT")
    expect(entry.get_by_test_id("sr-match").locator("input")).to_have_value("edited.example.test")
    mini.fill("invalid")
    expect(entry.get_by_test_id("sr-submit")).to_be_disabled()
    entry.get_by_test_id("sr-restore-mini").click()
    expect(mini).to_have_value("DOMAIN,edited.example.test,DIRECT")
    screen("shadowrocket-rule-edit", entry, DIALOG_WIDTHS, cards=1)
    entry.get_by_test_id("sr-entry-cancel").click()
    expect(page.get_by_test_id("sr-mini-conf")).not_to_be_visible()
    active.get_by_test_id("sr-tab-groups").click()
    active.get_by_test_id("sr-group-edit-5").click()
    entry = page.locator(DIALOG).last
    mini = entry.get_by_test_id("sr-mini-conf").locator("textarea")
    mini.fill("Edited = select,DIRECT,PROXY")
    expect(entry.get_by_test_id("sr-group-name").locator("input")).to_have_value("Edited")
    screen("shadowrocket-group-edit", entry, DIALOG_WIDTHS, cards=1)
    entry.get_by_test_id("sr-entry-cancel").click()
    expect(page.get_by_test_id("sr-mini-conf")).not_to_be_visible()
    active.get_by_test_id("sr-tab-general").click()
    active.get_by_test_id("sr-field-ipv6").click()
    expect(active.get_by_test_id("sr-general-conf").locator("textarea")).to_have_value(
        re.compile(r"ipv6 = true"))
    active.get_by_test_id("sr-cancel").click()
    page.get_by_test_id("sr-confirm").click()
    expect(active).not_to_be_visible()

    screen("shadowrocket-settings", cards=1)
    page.get_by_test_id("sr-filter-toggle").click()
    screen("shadowrocket-filter", active, WIDTHS, cards=1)
    expect(active.get_by_test_id("sr-filter-client")).not_to_be_visible()
    active.get_by_test_id("sr-filter-start").click()
    client = active.get_by_test_id("sr-filter-client")
    client.locator("input").first.fill("Fixture 1")
    page.get_by_role("option", name=re.compile(r"^Fixture 1\b")).click()
    candidates = active.get_by_test_id("sr-filter-candidates")
    expect(candidates).to_be_visible()
    screen("shadowrocket-filter-preview", active, WIDTHS, cards=1)
    active.get_by_test_id("sr-filter-more").click()
    screen("shadowrocket-filter-fields", active, WIDTHS, cards=1)
    candidates.get_by_test_id("sr-filter-add-0").click()
    expect(candidates.get_by_test_id("sr-filter-listed-0")).to_be_visible()
    active.get_by_role("tab").first.click()
    expect(active.get_by_test_id("sr-filter-allow")).to_be_visible()
    screen("shadowrocket-filter-list", active, WIDTHS, cards=1)
    active.get_by_test_id("sr-filter-apply").click()
    expect(active).not_to_be_visible()
    enabled = page.get_by_test_id("sr-filter-enable").locator("input")
    if not enabled.is_checked():
        enabled.click()
    expect(enabled).to_be_checked()
    expect(page.get_by_test_id("sr-template-warning")).not_to_be_visible()
    enabled.click()
    cancel = page.get_by_test_id("sr-filter-cancel-disable")
    expect(cancel).to_be_visible()
    screen("shadowrocket-filter-confirm", page.locator(DIALOG).last, DIALOG_WIDTHS, cards=1)
    cancel.click()
    expect(enabled).to_be_checked()
    enabled.click()
    page.get_by_test_id("sr-filter-confirm-disable").click()
    expect(enabled).not_to_be_checked()
    open_dialog("shadowrocket-constructor", page.get_by_test_id("sr-edit"), scan_tabs=True)
    chain_mode = "sparse"
    go("settings")
    page.get_by_test_id("sr-tab").click()
    page.get_by_test_id("sr-build").click()
    expect(active).to_be_visible()
    active.get_by_test_id("sr-tab-chains").click()
    chains = active.get_by_test_id("sr-chains")
    expect(chains.get_by_test_id("sr-chain-no-nodes")).to_be_visible()
    expect(chains.get_by_test_id("sr-chains-local-1")).to_be_visible()
    expect(chains.get_by_test_id("sr-chains-empty-nodes-1")).to_have_count(0)
    expect(chains.get_by_test_id("sr-chains-empty-warp-only-1")).to_have_count(0)
    expect(chains.get_by_test_id("sr-chains-empty-local-2")).to_be_visible()
    expect(chains.get_by_test_id("sr-chains-nodes-1")).to_have_count(0)
    check_geometry(page, theme + "/shadowrocket-chains-sparse", chains, WIDTHS + (2048,))
    active.get_by_test_id("sr-cancel").click()
    expect(active).not_to_be_visible()
    assert not errors, (theme, errors)
    page.close()
    print(theme, "full layout OK", flush=True)
