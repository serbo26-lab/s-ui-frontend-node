"""Exercise the built panel with an in-memory API. No HTTP requests leave Chromium."""
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import json
import re
import time

from playwright.sync_api import sync_playwright, expect
from layout_fixture import populated_layout, with_chain_targets
from layout_checks import panel_layout

DIST = Path("dist").resolve()
BASE = "https://panel.test/app/"
SETTINGS = dict(webPort="8080", subPort="8081", webPath="/app/", subPath="/feed/",
                subUpdates="12", sessionMaxAge="0", trafficAge="30", statsBucketSeconds="60",
                timeLocation="UTC", webDomain="admin.test", subDomain="sub.test",
                webKeyFile="/old/key.pem", webCertFile="/old/chain.pem", subKeyFile="", subCertFile="",
                warpChains="[]", subClashExt="", subJsonExt="", subCustomHeaders="",
                subClashNoDefGrp="true", subClashSharedChecks='{"enabled":true,"interval":60,"timeout":5000}')
CLIENT = dict(id=1, name="Synthetic", enable=True, editRevision="1", inbounds=[], links=[],
              config={}, group="", nodes=[], warp_profiles=[1], volume=0, up=0, down=0, expiry=0)
ZONE = dict(id="fixture", name="zone.test")
PROFILE = dict(id=1, name="Test zone", zones=[ZONE])


def intercept(route, layout=False, chain_mode=None):
    req = route.request
    if not req.url.startswith(BASE):
        catalog = re.fullmatch(r".*/happ-geo/(Loyalsoldier|RunetFreedom)-(geosite|geoip)\.json", urlsplit(req.url).path)
        if layout and catalog and req.method == "GET":
            provider, kind = catalog.groups()
            names = ["sample", "extra"] if provider == "RunetFreedom" else ["sample"]
            return route.fulfill(json=dict(source=provider, kind=kind, names=names),
                                 headers={"Access-Control-Allow-Origin": "*"})
        return route.abort()
    path = urlsplit(req.url).path.removeprefix("/app/")
    if path.startswith("api/"):
        now = int(time.time())
        data = {
            "settings": SETTINGS,
            "clash/checks": dict(status="shared", before=12, after=7, recovery=True),
            "node-resources": dict(dnsprofiles=[PROFILE], zones=[], domains=[], certificates=[]),
            "panel-certificates": [dict(Domain=ZONE["name"], Cert="/fixture/fullchain.pem",
                                        Key="/fixture/key.pem", Auto=True, Attempt=0,
                                        Issued=now-60, Expires=now+864000, Next=now+500000)],
            "warp/profiles": dict(profiles=[dict(id=i, tag=f"Fixture {i}", options=dict(
                server="long-gateway-name.test", port=2408, mtu=1280)) for i in range(1, 5)],
                                  supports_initial_packets=True, supports_i1_modes=True, servers=["gateway.test"],
                                  i1_generators=["dns_edns0", "stun_priority", "stun_fingerprint", "sip_options"],
                                  defaults=dict(server="gateway.test", port=2408, mtu=1280, initial=True,
                                                clash_recovery=False, noise=True, jc=12, jmin=24, jmax=1250,
                                                i2="<b 0x0102030405060708>", i3="<b 0x3e3f404142434445>",
                                                i4="<b 0x7b7c7d7e7f808182>", i5="<b 0xb8b9babbbcbdbebf>",
                                                timings=True, ranges={"rekey-timeout": "6-9"},
                                                extensions=True, disable_cookies=True, random_trailers=False)),
            "antiabuse/settings": dict(groups=[], default_limit=0),
            "antiabuse/groups": [],
            "load": dict(config={}, clients=[CLIENT]),
            "clients": dict(clients=[CLIENT]),
            "inbounds": dict(inbounds=[dict(id=1, tag="Local", users=[])]),
            "nodes": dict(nodes=[], nodetemplates=[], nodeinbounds=[]),
        }
        if layout:
            data = populated_layout(data, SETTINGS, CLIENT, now)
            if chain_mode:
                data = with_chain_targets(data, chain_mode)
            if path == "api/shadowrocketPreview" and "checkTemplate" in parse_qs(req.post_data or ""):
                data["shadowrocketPreview"] = dict(line=0)
            if path == "api/load" and parse_qs(urlsplit(req.url).query).get("changeStamp") == ["fixture"]:
                data["load"] = dict(maintenance=True, onlines={})
        return route.fulfill(json=dict(success=True, msg="", obj=data.get(path[4:], {})))
    asset = (DIST / path).resolve() if path.startswith("assets/") else DIST / "index.html"
    if not asset.is_relative_to(DIST) or not asset.is_file():
        return route.abort()
    route.fulfill(path=asset)


def shared_checks(page):
    configure = page.get_by_test_id("clash-check-settings")
    dialog = page.get_by_test_id("clash-check-dialog")
    apply = dialog.get_by_role("button", name="Apply", exact=True)
    save = page.get_by_role("button", name="Save", exact=True)
    configure.click()
    dialog.get_by_role("combobox").click()
    page.get_by_role("option", name="Synthetic", exact=True).click()
    result = dialog.get_by_text("12 → 7", exact=True)
    expect(result).to_be_visible()
    expect(dialog.get_by_text("Proxies and chains share checks.", exact=False)).to_be_visible()
    timeout = dialog.get_by_label("Timeout (ms)", exact=True)
    timeout.fill("60000")
    expect(apply).to_be_disabled()
    expect(result).not_to_be_visible()
    timeout.fill("4000")
    expect(apply).to_be_enabled()
    dialog.get_by_role("button", name="Cancel", exact=True).click()
    expect(dialog).not_to_be_visible()
    expect(save).to_be_disabled()
    configure.click()
    expect(timeout).to_have_value("5000")
    timeout.fill("4000")
    apply.click()
    expect(save).to_be_enabled()
    configure.click()
    expect(timeout).to_have_value("4000")
    expect(dialog.get_by_role("combobox")).not_to_be_visible()
    timeout.fill("5000")
    apply.click()
    expect(dialog).not_to_be_visible()
    expect(save).to_be_disabled()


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
    tabs.last.click()
    main = page.locator("main")
    main.get_by_test_id("clash-options").click()
    options = page.get_by_test_id("clash-options-list")
    for label in ("mixed-port", "external-controller", "log-level", "DNS", "TUN", "rules"):
        expect(options.get_by_text(label, exact=True)).to_be_visible()
    tun = options.get_by_text("TUN", exact=True)
    tun.click()
    expect(main.get_by_text("TUN", exact=True)).to_be_visible()
    tun.click()
    expect(main.get_by_text("TUN", exact=True)).to_be_visible()
    page.get_by_test_id("clash-remove-section").click()
    expect(main.get_by_text("TUN", exact=True)).not_to_be_visible()
    page.keyboard.press("Escape")
    expect(options).not_to_be_visible()
    if locale != "en":
        return
    shared_checks(page)
    tabs.first.click()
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


def quick_rules(page):
    page.goto(BASE + "settings")
    page.locator("main").get_by_role("tab").last.click()
    panel = page.locator("main .clash-settings")
    editor = panel.get_by_role("button", name="Editor", exact=True)
    text = page.locator(".code-editor textarea:not([readonly])").first
    dialog = page.get_by_role("dialog").last
    editor.click()
    text.fill("rules:\n  - GEOIP,Private,REJECT # first\n  - GEOIP,Private,REJECT # second\n  - MATCH,Proxy\n")
    dialog.get_by_role("button", name="Save", exact=True).click()
    expect(text).not_to_be_visible()
    panel.locator(".clash-rules-toggle").click()
    chips = panel.locator(".clash-rules-list .v-chip")
    expect(chips).to_have_count(2)
    chips.first.locator(".v-chip__close").click()
    expect(chips).to_have_count(1)
    editor.click()
    expect(text).to_have_value("rules:\n  - GEOIP,Private,REJECT # second\n  - MATCH,Proxy\n")
    cycle = "proxy-groups: [{name: A, proxies: [B]}, {name: B, proxies: [A]}]\nrules: ['MATCH,A']"
    text.fill(cycle)
    dialog.get_by_role("button", name="Save", exact=True).click()
    expect(page.get_by_text("Group dependency cycle: A → B → A", exact=False).first).to_be_visible()
    expect(text).to_have_value(cycle)
    dialog.get_by_role("button", name="Close", exact=True).click()
    editor.click()
    expect(text).to_have_value("rules:\n  - GEOIP,Private,REJECT # second\n  - MATCH,Proxy\n")

    # A preset on the first page must survive deleting the same rule on the last.
    rows = [f"  - DOMAIN,r{i}.example.test,REJECT" for i in range(81)]
    rows[0], rows[-1] = "  - GEOIP,Private,REJECT # keep", "  - GEOIP,Private,REJECT # remove"
    rows[40] = "  - DST-PORT,/80,DIRECT"
    text.fill("rules:\n" + "\n".join(rows) + "\n  - MATCH,Proxy\n")
    dialog.get_by_role("button", name="Save", exact=True).click()
    expect(text).not_to_be_visible()
    expect(chips).to_have_count(40)
    pager = panel.locator(".v-pagination")
    pager.get_by_text("3", exact=True).click()
    expect(chips).to_have_count(1)
    chips.first.locator(".v-chip__close").click()
    expect(chips).to_have_count(40)
    expect(chips.first).to_contain_text("DST-PORT,/80,DIRECT")
    editor.click()
    expect(text).to_have_value("rules:\n" + "\n".join(rows[:-1]) + "\n  - MATCH,Proxy\n")
    dialog.get_by_role("button", name="Close", exact=True).click()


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
    recovery = dialog.get_by_label("WARP recovery in Clash", exact=True)
    expect(recovery).not_to_be_checked()
    dialog.get_by_text("WARP recovery in Clash", exact=True).click()
    expect(dialog).to_contain_text("Preset")
    packets = [dialog.get_by_label(f"I{i}", exact=True) for i in range(2, 6)]
    preset = dialog.locator(".v-select").filter(has_text="Preset").first
    expect(preset).to_contain_text("Default")
    expect(packets[0]).to_have_value("<b 0x0102030405060708>")
    preset.click()
    page.get_by_role("option", name="Alternative", exact=True).click()
    for field in packets:
        expect(field).to_have_value("")
    preset.click()
    page.get_by_role("option", name="Default", exact=True).click()
    expect(packets[0]).to_have_value("<b 0x0102030405060708>")
    expect(packets[3]).to_have_value("<b 0xb8b9babbbcbdbebf>")
    expect(recovery).to_be_checked()
    for width in (390, 1280):
        page.set_viewport_size(dict(width=width, height=850))
        page.wait_for_function("document.querySelector('.v-dialog .v-card-text').scrollWidth <= document.querySelector('.v-dialog .v-card-text').clientWidth + 1")
    i1 = dialog.locator(".v-select").filter(has_text="I1").first
    expect(i1).to_contain_text("Standard QUIC")
    i1.click()
    page.get_by_role("option", name="DNS", exact=True).click()
    dialog.get_by_label("I1 domain", exact=True).fill("lab.example")
    expect(dialog).to_contain_text("QTYPE")
    expect(preset).to_contain_text("Default")
    expect(packets[0]).to_have_value("<b 0x0102030405060708>")
    check_generators(page, dialog, i1, packets)
    i1.click()
    page.get_by_role("option", name="Manual", exact=True).click()
    manual = dialog.get_by_label("I1 expression", exact=True).first
    manual.fill("<b 0x><r 2>")
    expect(dialog).to_contain_text("Check the tags")
    manual.fill("<b 0x0102><r 8>")
    expect(dialog).not_to_contain_text("Check the tags")
    packets[0].fill("<r 0>")
    expect(dialog).to_contain_text("I2 requires one packet")
    packets[0].fill("<r 8>")
    expect(dialog).not_to_contain_text("I2 requires one packet")


def check_generators(page, dialog, i1, packets):
    def choose(field, value):
        field.evaluate("(element) => element.scrollIntoView({block: 'center'})")
        field.click()
        page.get_by_role("option", name=value, exact=True).click()

    def select(label, value):
        choose(dialog.locator(".v-select").filter(has_text=label).first, value)

    expect(dialog.locator(".v-select").filter(has_text="Format").first).to_contain_text("EDNS0")
    select("Format", "DNS")
    select("Format", "EDNS0")
    udp = dialog.get_by_label("UDP payload size (OPT)", exact=True)
    expect(udp).to_have_value("1232")
    expect(dialog.get_by_label("I1 domain", exact=True)).to_have_value("lab.example")
    udp.fill("511")
    dialog.get_by_label("I1 domain", exact=True).fill("dns.example")
    expect(dialog.locator(".v-input--error")).to_have_count(1)
    udp.fill("1232")
    expect(dialog.locator(".v-input--error")).to_have_count(0)
    choose(i1, "STUN")
    expect(dialog.locator(".v-select").filter(has_text="Attribute").first).to_contain_text("None")
    expect(packets[3]).to_have_value("<b 0xb8b9babbbcbdbebf>")
    select("Attribute", "PRIORITY")
    for field in packets:
        expect(field).to_have_value("")
    expect(dialog.get_by_label("Priority", exact=True)).to_have_value("1862270975")
    select("Attribute", "None")
    expect(packets[0]).to_have_value("<b 0x0102030405060708>")
    select("Attribute", "FINGERPRINT")
    expect(packets[0]).to_have_value("")
    expect(dialog).to_contain_text("checksum")
    choose(i1, "SIP OPTIONS")
    expect(packets[3]).to_have_value("<b 0xb8b9babbbcbdbebf>")
    expect(dialog).to_contain_text("290 B")
    dialog.get_by_label("Sender host (Via)", exact=True).fill("a.test")
    expect(dialog).to_contain_text("251 B")
    dialog.get_by_label("Port (Via)", exact=True).fill("5080")
    select("Additional packets", "Random bytes")
    dialog.get_by_role("button", name="Preview", exact=True).click()
    expect(packets[0]).to_be_hidden()
    expect(dialog.get_by_text("<b 0x0102030405060708>", exact=True)).to_be_visible()
    expect(dialog.get_by_role("button", name="Save", exact=True)).to_be_disabled()
    toggle = dialog.get_by_text("AWG 2.0", exact=True)
    toggle.click()
    expect(dialog.get_by_role("button", name="Apply", exact=True)).to_be_hidden()
    toggle.click()
    expect(dialog.get_by_role("button", name="Save", exact=True)).to_be_disabled()
    dialog.get_by_role("button", name="Apply", exact=True).click()
    expect(packets[3]).to_have_value("<r 8>")
    dialog.get_by_role("button", name="Undo", exact=True).click()
    expect(packets[3]).to_have_value("<b 0xb8b9babbbcbdbebf>")
    select("Additional packets", "Disabled")
    dialog.get_by_role("button", name="Cancel", exact=True).click()
    expect(packets[0]).to_have_value("<b 0x0102030405060708>")
    # Restore just the packets without changing I1 or the noise settings.
    dialog.get_by_role("button", name="16 / 40 / 70", exact=True).click()
    packets[0].fill("<r 7>")
    select("Additional packets", "Default I2–I5")
    expect(packets[0]).to_have_value("<b 0x0102030405060708>")
    expect(dialog.get_by_label("Jc", exact=True)).to_have_value("16")
    dialog.get_by_role("button", name="Undo", exact=True).click()
    expect(packets[0]).to_have_value("<r 7>")
    select("Additional packets", "Default I2–I5")
    dialog.get_by_role("button", name="12 / 24 / 1250", exact=True).click()
    expect(dialog.get_by_label("Port (Via)", exact=True)).to_have_value("5080")
    expect(dialog.locator(".v-select").filter(has_text="Preset").first).to_contain_text("Default")


def assert_separate_cards(page, cards, widths):
    page.mouse.move(page.viewport_size["width"] - 2, 1)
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
        quick_rules(page)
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
        for theme in ("nodes", "light"):
            panel_layout(chromium, theme, BASE, intercept, assert_separate_cards)
        chromium.close()
