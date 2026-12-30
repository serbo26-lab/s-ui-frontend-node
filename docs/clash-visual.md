# Clash/Mihomo visual editor

[English](clash-visual.md) | [Русский](clash-visual.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [WARP-AWG](#topic-1)
1. [Build a small template](#topic-2)
1. [Groups and expansion](#topic-3)
1. [Rule and DNS checks](#topic-4)
1. [Save and verify](#topic-5)
<!-- /contents -->

This editor belongs to the Clash/Mihomo YAML subscription settings. Ordinary link
subscriptions and sing-box JSON use their own settings; see [client
subscriptions](subscriptions.md). It edits client configuration, not server or node
settings.

Open **Settings → Clash Subscription → Constructor** to edit the subscription template. Rules, rule sets,
proxy groups and DNS share one YAML document. The original YAML editor remains available. Applying
a draft updates the settings form; **Save** persists it. Closing a changed draft asks before
discarding it.

The editor supports adding, editing, duplicating, moving and removing rules and groups, and
adding or editing DNS. A small YAML editor exposes the selected item. Unsupported structures
remain accessible through the full YAML editor. Existing comments and untouched fields are
retained where visual edits can be made safely; anchors and merged fields can require direct
YAML editing.

The editor always shows the saved template or your draft. [Shared proxy checks](subscriptions.md#shared-proxy-checks) are applied when the panel builds a subscription for a client.

The quick list in **Clash Subscription** shows up to 40 rules per page. Removing
a repeated rule removes only that occurrence. The final `MATCH,Proxy` stays in
the YAML when hidden from this list.

Both YAML editors show the path if a new group reference creates a loop.
Remove one of the links in the path before saving. For example, if A selects B,
B can select an actual proxy instead of pointing back to A.

For `DST-PORT`, `SRC-PORT` and `IN-PORT`, Mihomo ignores empty entries in a
slash-separated list. **Check** warns about `/80`, `80/` and `80//443` without
rewriting them. Write `80` or `80/443` in new rules. The list must contain a
port or range and can have at most 28 entries, including empty ones.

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

<a id="topic-1"></a>

## WARP-AWG

In **Chains**, select local inbounds, nodes, or both for a [WARP-AWG profile](warp.md). The editor lists these assignments above the YAML. Apply the draft and save Settings. The panel adds `dialer-proxy` to eligible connections when it generates a client’s subscription. The default Auto group skips WARP and chains. Custom groups follow their own filters.

<a id="topic-2"></a>

## Build a small template

Keep the previous YAML and all switches, including the chain selection, in a protected backup. Work with a test subscription. Changes to a shared template can affect every client refreshing this format. Open [the constructor](interface.md) and inspect **Other Options** on the settings form before relying on generated groups.

1. In **Groups** add a `select` group called `Example`. Add `DIRECT` and `REJECT` as members. For a routed service choose a tested outbound or generated group instead. Give each group its own name. Avoid a chain of references back to the same group.
2. In **Rules** choose **Add**. Use type `DOMAIN-SUFFIX`, condition `example.test` and target `Example`. Add a final `MATCH` targeting `REJECT`. Move specific exceptions above broad rules. The first matching rule wins. The example deliberately rejects unmatched traffic.
3. In **DNS** add the section if absent. Pick resolvers suitable for the deployment. The following **standalone editing exercise** leaves DNS disabled and uses no external provider. It does not configure a working VPN. Use **Editor** to compare the equivalent YAML.

```yaml
mode: rule
dns:
  enable: false
proxy-groups:
  - name: Example
    type: select
    proxies:
      - DIRECT
      - REJECT
rules:
  - DOMAIN-SUFFIX,example.test,Example
  - MATCH,REJECT
```

<a id="topic-3"></a>

## Groups and expansion

| Choice | Use and consequence |
| --- | --- |
| `select` | The user chooses. Check membership and `default-selected` after renaming |
| `url-test` | Probes members. Configure a permitted URL, interval in seconds, timeout in milliseconds and tolerance. Probing can generate external traffic |
| `fallback` | Member order matters for failover. Check health checks and the first usable route |
| `load-balance` | Review `strategy`, e.g. `round-robin` or `consistent-hashing`, before relying on a stable path |
| `use` and filters | Reference existing providers. Check actual resolved members and exclusions, especially after renaming |
| Default groups | Unless disabled, the backend normally adds `Proxy` and `Auto`. A custom `Auto` suppresses the generated duplicate. Groups of the same name can merge members. Avoid naming collisions |
| `all` and `filter` | Enable **Support 'all'** for case-insensitive expansion of that member. Backend `filter` uses regular expressions against generated proxy names. Check the final membership even if YAML parses |

When the panel numbers connections, `default-selected` follows the first numbered connection if it belongs to the group. Groups that use proxy providers keep their original selection. To start with a different one, enter its exact name, such as `Poland #2`. A choice saved in the app can override this default.

WARP-only output can suppress default groups. Automatic groups must not probe WARP devices through nested selectors. Check for an empty selection or `REJECT` after filtering. See [chain behavior](warp.md).

<a id="topic-4"></a>

## Rule and DNS checks

**Check** validates regular expressions in the template, including nested rules,
group filters and embedded `classical` lists. The panel compiles patterns without
running them. It cannot check entries that the client downloads later. When
you edit a template, only new or changed expressions need to pass this check.

If a YAML anchor supplies several settings, edit it in the YAML editor.
For instance, changing a shared `enable` value can switch both DNS and TUN.
The form leaves the original text intact when it cannot isolate your change.

**Route a list of destinations.** In **Rule sets**, add `Local` with `type: inline`
and `behavior: domain`. Enter one domain per line in `payload`. In **Rules**, add
`RULE-SET,Local,DIRECT` before the final `MATCH`. Use `ipcidr` for networks and
`classical` for conditions such as `DST-PORT,443` without a destination. For a
downloaded list, choose `http`. Mihomo fetches it on the client. A `file` path
also refers to the client. Subscribers can read the URL and headers.

When you switch from `inline` to `http` or `file`, the entries in `payload` stay
visible. Mihomo uses them until the file loads. Clear the field if you want
the set to remain empty while the file is unavailable.

If the final rule is `MATCH,REJECT`, check how Mihomo will reach the list on first
use. The list cannot supply the rule needed to download itself. Allow its host
earlier in the rules or set the provider’s `proxy` to an available route. For
external YAML, put `payload:` on its own line and each entry on a separate line
starting with `  - `. Check the client log after refreshing the subscription.

**Route only some traffic through a list.** Use the plus icon next to **Rule list**
to create `Office`. Add rules to it, switch back to **Main rules** and enter
`SUB-RULE,(NETWORK,TCP),Office`. When renaming a list or set, the editor updates
references in the routing rules. If DNS, TUN, `sniffer` or a listener also uses that name,
update those references together in the YAML editor.

**Check** reports unknown conditions inside `AND`, `OR`, `NOT` and `SUB-RULE`.
It also checks which lists `sniffer` can use. Choose `domain` for `force-domain`
and `skip-domain`, or `ipcidr` for `skip-src-address` and `skip-dst-address`.
With `classical`, each field uses only the entries that match its type.

The compact rules selector inserts new conditions before the first `MATCH`.
It preserves an existing final destination and leaves a list without `MATCH`
as it is. Enabling rules for the first time adds the usual `MATCH,Proxy`.
The DNS and TUN switches keep the other fields. Removing a section from the
options menu asks for confirmation.

On OpenWrt, check which source address and inbound Mihomo sees after redirection.
Process rules apply to the device running the core. `UID` requires Linux or
Android. Check the core bundled with Clash Mi before sharing a profile across
platforms. `IP-ASN` and `SRC-IP-ASN` require an ASN database on the client.

- Match domains, keywords, networks, CIDR ranges, ports or named sets. `RULE-SET` needs a matching provider. `SUB-RULE` needs the corresponding rule list. Build compound conditions with `AND`, `OR` or `NOT`. Use `no-resolve` only on applicable rules when the IP decision should avoid a DNS lookup. Review the rendered YAML after duplicating or moving a condition.
- Use IPs for bootstrap in `default-nameserver`. `nameserver` supplies ordinary answers, `fallback` alternatives and `proxy-server-nameserver` the resolver for proxy hosts. Avoid a dependency on the very proxy being resolved. Review `nameserver-policy` overlap, `enhanced-mode` and fake-IP exclusions for the intended application. A listening resolver must not be exposed unintentionally.
- Choose **Check**. Fix duplicate names, missing targets, cycles, invalid DNS fields and unreachable rules. A dynamic reference warning requires a generated example. If a form cannot represent an anchor, merge or special rule, keep the original and inspect the full YAML. Never replace unsupported structures with an empty list just to clear a warning.

<a id="topic-5"></a>

## Save and verify

Apply the draft, save Settings and reopen it in a fresh tab. Confirm rules, groups, DNS and chains. Download the private `?format=clash` output for a test client. Verify its actual proxy list, rule order and DNS, and validate it with the intended client version in isolation. If another tab changed the template, reload and compare before saving. To roll back, restore the previous YAML, switches and chains together, save again and refresh a test subscription. Already downloaded files stay on devices.
