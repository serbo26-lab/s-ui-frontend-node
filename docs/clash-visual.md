# Clash/Mihomo visual editor

[English](clash-visual.md) | [Русский](clash-visual.ru.md)

This editor belongs to the Clash/Mihomo YAML subscription settings. Ordinary link
subscriptions and sing-box JSON use their own settings; see [client
subscriptions](subscriptions.md). It edits client configuration, not server or node
settings.

Open **Settings → Clash → Constructor** to edit the subscription template. Rules, proxy
groups and DNS share one YAML document. The original YAML editor remains available. Applying
a draft updates the settings form; **Save** persists it. Closing a changed draft asks before
discarding it.

The editor supports adding, editing, duplicating, moving and removing rules and groups, and
adding or editing DNS. A small YAML editor exposes the selected item. Unsupported structures
remain accessible through the full YAML editor. Existing comments and untouched fields are
retained where visual edits can be made safely; anchors and merged fields can require direct
YAML editing.

**Check** reports definite structural errors, broken references, dependency cycles
and conservative rule-order warnings. It does not execute Mihomo, resolve geodata,
or establish that a configuration works on every client. References to dynamically
generated connections may only be checked in the actual subscription.

The backend still generates a client-specific subscription from this template. Default
groups, the `all` switch and server-side `filter` expansion keep their existing behavior.
DNS policy mappings may be reordered by backend serialization. The editor warns about these
constraints; it does not change subscription generation.

The feature and its six-language text are contained in `src/features/clashVisual`.
Integration uses one dialog in Settings and one entry button in the Clash form.

## WARP-AWG

**Chains** links [WARP-AWG profiles](warp.md) to nodes. These selections share the draft and Save actions but are stored outside the YAML template. The backend filters WARP and chains from automatic groups when generating the subscription.
