# Modern frontend regression checks

These optional browser tests exercise two independently built versions of the same application. They do not connect to a real panel, mutate a server, or require production credentials. All requests are restricted to a local fixture server, with synthetic responses and synthetic cryptographic material. The deterministic RNG override is confined to the browser test contexts. Existing Vitest and ESLint commands are unchanged.

## Run

Build the candidate with the repository's normal commands (`npm ci`, `npm run build`).
Build the original base commit `574c4eafc4203a438c4d8272f602c29b12150d0d` in a separate checkout with its own locked dependencies. Pass the original checkout directory to the pixel test.

From the candidate checkout:

```sh
python -m pip install -r tests/modern/requirements.txt
python -m playwright install chromium
python tests/modern/modal_matrix.py
python tests/modern/modal_registry.py
python tests/modern/classic_pixels.py --baseline /path/to/original
```

Set `SUI_TEST_CHROME` to an installed Chrome/Chromium executable if desired; use the same browser and fonts for both builds. Set `SUI_TEST_OUTPUT` to choose an output directory (otherwise the OS temporary directory is used). The browser tests write JSON reports and, on visual differences, PNGs.

A failed visual comparison must be inspected. To reproduce the differing scenarios without altering the initial report, use:

```sh
python tests/modern/classic_pixels.py --baseline /path/to/original --replay /path/to/classic-pixels/report.json --samples 4
python tests/modern/classic_pixels.py --baseline /path/to/original --replay /path/to/classic-pixels/report.json --self-control
```

The self-control renders the original build against itself. The replay retains independent capture counts and exact matching pairs. No image masks, perceptual thresholds, or color tolerances are used. A missing frame, unresolvable pixel difference, unstable capture, or browser error fails the strict command. A later successful replay does not erase the first-pass report. Theme menu is intentionally excluded from pixel equality because it contains the new fourth theme entry.

## Coverage

The finite configuration matrix has 186 scenarios at each of 390 and 1440 px, with real UI controls and geometry assertions:

| Domain | Scenarios per width |
|---|---:|
| Client delay start / automatic reset | 4 |
| Bulk add delay start / automatic reset | 4 |
| Six bulk actions x selection mode, empty/selected group or client | 36 |
| Seven routing actions x simple / logical AND / logical OR | 21 |
| Four DNS rule actions x simple / logical AND / logical OR | 12 |
| Local/remote ruleset x source/binary | 4 |
| Inbound types and applicable client tabs | 33 |
| All outbound types | 19 |
| All endpoint types | 6 |
| All service types | 8 |
| All DNS server types | 13 |
| TLS version pairs, material/store/kernel TLS combinations, Reality time difference | 26 |
| Total | 186 |

The registry also exercises all 29 modal components on both widths, verifies focus remains inside the active dialog, and closes with Escape. It asserts the registry against the actual source filenames so a future new modal cannot silently disappear from the test.

This is exhaustive for the explicitly listed finite products, not a proof over every possible free-form string, list, nested configuration, input value, network error or execution sequence. It complements the existing unit tests and previously exercised API-payload and nested-control scenarios. It does not claim exhaustive backend integration or production testing.

## Recorded acceptance

`acceptance-results.json` contains the results on source head `1349afd`, before this test-only commit. The local source tree was verified against its Git blob manifest (243 source files). Build, ESLint, 240 unit tests, 372 finite matrix cases and 58 modal-registry cases passed.

Classic: 248 original/candidate comparisons across 13 authenticated pages, login, seven tab states and ten selected dialogs, Light/Dark/System (both system schemes), 390 and 1440 px. First pass: 235 exact and 13 non-identical frames (1 to 47 changed RGB pixels). All 13 later produced an exact pixel match: 12 on the first independent replay series, the last on a separate replay after an unstable baseline screenshot. Original-vs-original self-control also produced raster differences (2 of 12 cases), demonstrating that the raw screenshot process is not perfectly repeatable. All 248 scenarios have an observed exact match; a single entirely identical 248-frame run is not claimed. The original reports and replay attempts are preserved, including the unstable capture. No production code change was necessary for these tests.
