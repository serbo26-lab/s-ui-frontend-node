"""Playwright regression for an isolated, disposable panel on loopback.

Call exercise(page, admin, saved) with an authenticated English-language
Playwright page, a trailing-slash panel URL and the preloaded synthetic
template (LF). Enable Shadowrocket and seed one synthetic client first.
The test edits the saved template and never navigates to a subscription.
"""
from urllib.parse import urlsplit


def exercise(page, admin, saved):
    if urlsplit(admin).hostname != "127.0.0.1" or not admin.endswith("/"):
        raise ValueError("Use a disposable loopback panel")
    for marker in ("IP-CIDR,2001:db8:", "IP-CIDR,192.0.2.", "RULE-SET,https://",
                   "DOMAIN-SET,https://", "FINAL,PROXY"):
        assert marker in saved, marker
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.add_init_script("Object.defineProperty(URL, 'canParse', {value: undefined})")
    find = page.get_by_test_id

    def reopen(expected):
        page.goto(admin + "settings")
        assert page.evaluate("typeof URL.canParse === 'undefined'")
        page.get_by_role("button", name="Save", exact=True).first.wait_for(state="visible")
        find("sr-tab").click()
        find("sr-edit").click()
        assert find("sr-source").input_value() == expected
        find("sr-tab-rules").click()
        search = page.locator(".filter-row input").first
        for prefix in ("IP-CIDR,2001:db8:", "IP-CIDR,192.0.2.", "RULE-SET,", "DOMAIN-SET,"):
            search.fill(prefix)
            line = next(i for i, row in enumerate(expected.splitlines(), 1) if row.startswith(prefix))
            find(f"sr-rule-edit-{line}").wait_for(state="visible")
        if page.viewport_size["width"] >= 1200:
            row = page.locator(".entries tbody tr").first
            buttons = row.locator(".entry-actions button")
            boxes = [button.bounding_box() for button in buttons.all()]
            assert boxes and all(box and box["width"] == 32 and box["height"] == 32 for box in boxes)
            assert len({box["y"] for box in boxes}) == 1
        find("sr-tab-text").click()
        metrics = page.locator(".document-editor").evaluate(
            "(e) => [...e.children].map(x => ({top: x.getBoundingClientRect().top, "
            "margin: getComputedStyle(x).marginTop, padding: getComputedStyle(x).paddingTop, "
            "line: getComputedStyle(x).lineHeight}))"
        )
        assert metrics[0] == metrics[1]

    def check_qr():
        page.goto(admin + "clients")
        page.locator(".mdi-qrcode").first.click()
        with page.expect_response(lambda r: urlsplit(r.url).path.endswith("/api/shadowrocket/links")) as response:
            find("sr-qr-tab").click()
        links = response.value.json()["obj"]
        for kind in ("servers", "rules", "install"):
            find("sr-qr-" + kind).wait_for(state="visible")
            assert find("sr-copy-" + kind).is_visible()
        if page.viewport_size["width"] > 400:
            assert find("sr-qr-servers").bounding_box()["width"] == 300
        assert find("sr-url-servers").count() == 0
        page.goto(admin + "clients")
        page.locator(".mdi-pencil").first.click()
        find("sr-client-tab").click()
        for kind in ("servers", "rules", "install"):
            assert find("sr-url-" + kind).locator("input").input_value() == links[kind]
            assert find("sr-show-qr-" + kind).is_visible()

    try:
        reopen(saved)
        edited = saved.replace("FINAL,PROXY", "FINAL,DIRECT", 1)
        find("sr-source").fill(edited)
        find("sr-apply").click()
        with page.expect_response("**/api/save") as response:
            page.get_by_role("button", name="Save", exact=True).first.click()
        assert response.value.json()["success"]
        reopen(edited)
        check_qr()
    finally:
        assert not errors, errors[:3]
    return edited


def exercise_install(page, address):
    """Use a seeded loopback page with two steps and visible download links."""
    url = urlsplit(address)
    if url.hostname != "127.0.0.1" or url.scheme not in ("http", "https"):
        raise ValueError("Use a disposable loopback installation page")
    page.goto(address)
    page.locator("aside a").first.wait_for(state="visible")
    actions = page.locator("article .open")
    assert actions.count() == 2 and actions.last.is_disabled()
    checkbox = page.locator("#checked")
    checkbox.check()
    assert actions.last.is_enabled()
    checkbox.uncheck()
    assert actions.last.is_disabled()
