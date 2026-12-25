"""Exercise the built panel with an in-memory API. No HTTP requests leave Chromium."""
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import time

from playwright.sync_api import sync_playwright, expect

DIST = Path("dist").resolve()
BASE = "https://panel.test/app/"
SETTINGS = dict(webPort="8080", subPort="8081", webPath="/app/", subPath="/feed/",
                subUpdates="12", sessionMaxAge="0", trafficAge="30", statsBucketSeconds="60",
                timeLocation="UTC", webDomain="admin.test", subDomain="sub.test",
                webKeyFile="/old/key.pem", webCertFile="/old/chain.pem", subKeyFile="", subCertFile="",
                warpChains="[]", subClashExt="", subJsonExt="", subCustomHeaders="")
CLIENT = dict(id=1, name="Synthetic", enable=True, editRevision="1", inbounds=[], links=[],
              config={}, group="", nodes=[], warp_profiles=[1], volume=0, up=0, down=0, expiry=0)
ZONE = dict(id="fixture", name="zone.test")
PROFILE = dict(id=1, name="Test zone", zones=[ZONE])


def intercept(route, layout=False):
    req = route.request
    if not req.url.startswith(BASE):
        return route.abort()
    path = urlsplit(req.url).path.removeprefix("/app/")
    if path.startswith("api/"):
        now = int(time.time())
        data = {
            "settings": SETTINGS,
            "node-resources": dict(dnsprofiles=[PROFILE], zones=[], domains=[], certificates=[]),
            "panel-certificates": [dict(Domain=ZONE["name"], Cert="/fixture/fullchain.pem",
                                        Key="/fixture/key.pem", Auto=True, Attempt=0,
                                        Issued=now-60, Expires=now+864000, Next=now+500000)],
            "warp/profiles": dict(profiles=[dict(id=i, tag=f"Fixture {i}", options=dict(
                server="long-gateway-name.test", port=2408, mtu=1280)) for i in range(1, 5)],
                                  defaults={}, servers=[]),
            "antiabuse/settings": dict(groups=[], default_limit=0),
            "antiabuse/groups": [],
            "load": dict(config={}, clients=[CLIENT]),
            "clients": dict(clients=[CLIENT]),
            "inbounds": dict(inbounds=[dict(id=1, tag="Local", users=[])]),
            "nodes": dict(nodes=[], nodetemplates=[], nodeinbounds=[]),
        }
        if layout:
            names = [f"Fixture {i}" + ("-" + "long-name-" * 8 if i % 2 == 0 else "") for i in range(1, 7)]
            clients = [dict(CLIENT, id=i, name=name, desc="Long description " * i,
                            group="fixture-group-" + "x" * i, createdAt=now, onlineAt=now,
                            volume=107374182400, up=1024, down=2048)
                       for i, name in enumerate(names, 1)]
            nodes = [dict(id=i, name=name, enable=True, address="2001:db8:0:1:abcd:9876:1234:5678",
                          linkaddress=f"node-{i}.example.test", template_id=0, desired_revision=1,
                          applied_revision=1, last_seen=now, assignment_mode="node", agent_protocol=2,
                          template_target_version=1, groups=[], warp_only_groups=[])
                     for i, name in enumerate(names, 1)]
            data.update({
                "load": dict(config={}, clients=clients),
                "clients": dict(clients=clients),
                "nodes": dict(nodes=nodes, nodeinbounds=[], nodetemplates=[
                    dict(id=i, name=name, config={}, version=1, schema_version=2,
                         kind="inbound", scope="shared", protocol="vless")
                    for i, name in enumerate(names, 1)]),
                "status": dict(cpu=50, mem=dict(current=100, total=1000),
                               dsk=dict(current=200, total=1000), swp=dict(current=0, total=0),
                               net=dict(recv=1234, sent=2345, precv=0, psent=0),
                               dio=dict(read=0, write=0),
                               sys=dict(hostName="host-" + "x" * 60, cpuType="Fixture", cpuCount=128,
                                        ipv4=["192.0.2.1"], ipv6=["2001:db8::1"], appVersion="1.7.0", bootTime=now),
                               sbd=dict(running=False, maintenance=True,
                                        stats=dict(Alloc=1024, NumGoroutine=10, Uptime=1000))),
            })
        return route.fulfill(json=dict(success=True, msg="", obj=data.get(path[4:], {})))
    asset = (DIST / path).resolve() if path.startswith("assets/") else DIST / "index.html"
    if not asset.is_relative_to(DIST) or not asset.is_file():
        return route.abort()
    route.fulfill(path=asset)


def settings(page, locale, labels):
    page.goto(BASE + "settings")
    tabs = page.locator("main").get_by_role("tab")
    expect(tabs.first).to_have_text(labels["title"])
    tabs.first.click()
    expect(page.get_by_text(labels["usage"], exact=True)).to_be_visible()
    expect(page.get_by_text("Test zone", exact=True).first).to_be_visible()
    expect(page.get_by_text(labels["other"], exact=True)).to_be_visible()
    expect(page.get_by_text(labels["empty"], exact=True)).to_be_visible()
    page.get_by_text(labels["paths"], exact=True).click()
    expect(page.locator("main .v-expansion-panel-text input").first).to_have_value("/fixture/key.pem")
    if locale != "en":
        return
    apply = page.get_by_role("button", name="Apply", exact=True)
    replace = page.get_by_role("button", name=labels["change"], exact=True)
    expect(replace).to_be_enabled()
    apply.click()
    undo = page.get_by_role("button", name=labels["undo"], exact=True)
    expect(page.get_by_text(labels["pending"], exact=True)).to_be_visible()
    undo.click()
    expect(apply).to_be_enabled()
    page.once("dialog", lambda prompt: prompt.dismiss())
    replace.click()
    tabs.nth(1).click()
    key = page.get_by_label("SSL Key Path", exact=True).first
    expect(key).to_have_value("/old/key.pem")
    tabs.first.click()
    expect(page.get_by_text(labels["usage"], exact=True)).to_be_visible()
    page.once("dialog", lambda prompt: prompt.accept())
    replace.click()
    tabs.nth(1).click()
    expect(key).to_have_value("/fixture/key.pem")
    expect(page.get_by_label("Domain", exact=True).first).to_have_value("admin.test")
    tabs.nth(2).click()
    expect(page.get_by_label("SSL Key Path", exact=True).last).to_have_value("")
    tabs.last.click()
    page.get_by_text("Constructor", exact=True).first.click()
    dialog = page.locator(".v-dialog.v-overlay--active").last
    dialog.get_by_text("Chains", exact=True).click()
    expect(dialog.get_by_text("Fixture 1", exact=True).first).to_be_visible()


def dialogs(page):
    dialog = page.locator(".v-dialog.v-overlay--active").last
    page.goto(BASE + "nodes")
    page.get_by_role("button", name="Add node", exact=True).first.click()
    expect(dialog).to_contain_text("SSH port")
    page.clock.install()
    page.goto(BASE + "clients")
    page.get_by_text("Add", exact=True).first.click()
    expect(dialog).to_contain_text("WARP-AWG")
    name = dialog.get_by_label("Name", exact=True).first
    name.fill("fixture")
    with page.expect_response("**/api/load*"):
        page.clock.fast_forward(11000)
    expect(name).to_have_value("fixture")
    dialog.get_by_text("Warp", exact=True).first.click()
    dialog.get_by_text("Basics", exact=True).first.click()
    expect(name).to_have_value("fixture")
    page.keyboard.press("Escape")
    expect(dialog).not_to_be_visible()
    page.get_by_role("button", name="Edit", exact=True).first.click()
    expect(name).to_have_value("Synthetic")
    expect(dialog).to_contain_text("Fixture 1")
    page.keyboard.press("Escape")
    expect(dialog).not_to_be_visible()
    for action in ("Add Bulk", "Edit Bulk"):
        page.get_by_role("button", name="Tools").first.click()
        page.get_by_text(action, exact=True).first.click()
        bulk = page.get_by_role("dialog").filter(has_text=action)
        expect(bulk).to_be_visible()
        if action == "Edit Bulk":
            bulk.locator(".v-select").first.click()
            page.get_by_role("option", name="Assign WARP profiles", exact=True).click()
        expect(bulk).to_contain_text("WARP-AWG")
        # Vuetify gives Escape to the topmost overlay until the menu finishes leaving.
        expect(page.locator(".v-menu .v-overlay__content:visible")).to_have_count(0)
        close = bulk.get_by_role("button", name="Close", exact=True)
        close.focus()
        expect(close).to_be_focused()
        close.press("Escape")
        expect(bulk, f"{action} stayed open after Escape").not_to_be_visible()
        expect(dialog).not_to_be_visible()



def endpoints(page):
    page.goto(BASE + "endpoints")
    cards = page.locator("main .v-card").filter(has_text="WARP-AWG").filter(
        has=page.locator(".v-card-title", has_text="Fixture"))
    expect(cards).to_have_count(4)
    assert_separate_cards(page, cards, (1280, 768, 390))
    page.get_by_text("Add AWG", exact=True).click()
    dialog = page.locator(".v-dialog.v-overlay--active").last
    expect(dialog).to_contain_text("Persistent Keepalive")
    expect(dialog).to_contain_text("Preset")


def assert_separate_cards(page, cards, widths):
    page.mouse.move(0, 0)
    for width in widths:
        page.set_viewport_size(dict(width=width, height=850))
        page.evaluate("document.fonts.ready")
        page.evaluate("new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        boxes = [card.bounding_box() for card in cards.all()]
        assert boxes, f"No cards at {width}px"
        for i, a in enumerate(boxes):
            assert a and a["width"] > 0 and a["x"] >= -1 and a["x"] + a["width"] <= width + 1, (width, a)
            for b in boxes[:i]:
                assert any(a[k]+a[d] <= b[k]+1 or b[k]+b[d] <= a[k]+1
                           for k, d in (("x", "width"), ("y", "height"))), (width, boxes)
        # Tooltip leave transitions can retain their pre-resize position briefly.
        page.wait_for_function("document.documentElement.scrollWidth <= innerWidth + 1", timeout=2000)


def nodes_layout(browser):
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda route: intercept(route, layout=True) if route.request.method == "GET" else route.abort())
    storage = {"s-ui-auth": "1", "theme": "nodes", "locale": "ru",
               "reloadItems": "g-cpu,g-mem,g-dsk,g-swp,h-cpu,h-mem,h-net,hp-net,h-dio,i-sys,i-sbd"}
    page.add_init_script(f"Object.assign(localStorage, {json.dumps(storage)})")
    widths = (320, 390, 768, 959, 960, 1280, 1920)
    page.goto(BASE)
    cards = page.locator("main .nodes-dashboard-tiles>.v-col>.v-card")
    expect(cards).to_have_count(11)
    assert_separate_cards(page, cards, widths)
    page.goto(BASE + "nodes")
    cards = page.locator("main .nodes-node-field .nodes-node-card")
    expect(cards).to_have_count(6)
    assert_separate_cards(page, cards, widths)
    page.get_by_role("tab", name="Шаблоны входящих").click()
    cards = page.locator("main .nodes-node-collection .nodes-node-card")
    expect(cards).to_have_count(6)
    assert_separate_cards(page, cards, widths)
    page.goto(BASE + "clients")
    cards = page.locator("main .client-roster tbody>tr.v-data-table__tr")
    expect(cards).to_have_count(6)
    assert_separate_cards(page, cards, widths)
    page.locator(".nodes-client-view button").nth(1).click()
    expect(page.locator("main .client-rows tbody>tr.v-data-table__tr")).to_have_count(6)
    page.locator(".nodes-client-view button").first.click()
    expect(cards).to_have_count(6)
    assert_separate_cards(page, cards, (320, 1280))
    assert not errors, errors
    page.close()
    print("Nodes populated layout OK")



def exercise(browser, theme, locale, labels):
    page = browser.new_page(service_workers="block", reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    def isolated(route):
        if route.request.method != "GET":
            errors.append("Unexpected write: " + route.request.method)
            return route.abort()
        return intercept(route)
    page.route("**/*", isolated)
    storage = {"s-ui-auth": "1", "theme": theme, "locale": locale}
    page.add_init_script(f"Object.assign(localStorage, {json.dumps(storage)})")
    settings(page, locale, labels)
    expect(page.locator(".v-application")).to_have_class(re.compile("v-theme--" + theme))
    if locale == "en":
        dialogs(page)
        endpoints(page)
    page.close()
    assert not errors, errors
    print(theme, locale, "OK")


if __name__ == "__main__":
    messages = json.loads(Path("src/features/certificates/messages.json").read_text(encoding="utf8"))
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        for theme in ("nodes", "light"):
            for locale, labels in messages.items():
                exercise(chromium, theme, locale, labels)
        nodes_layout(chromium)
        chromium.close()
