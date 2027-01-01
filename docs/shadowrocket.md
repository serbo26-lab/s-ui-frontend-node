# Shadowrocket subscriptions and rule editor

[English](shadowrocket.md) | [Русский](shadowrocket.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Prepare a shared template](#topic-1)
1. [Assign a WARP-AWG relay to VLESS](#topic-2)
1. [Personal WireGuard and AmneziaWG](#personal-wg)
1. [Limit published connections](#publication-limits)
1. [Give the client access](#topic-3)
<!-- /contents -->

Publish a server list first. Add routing rules only if the client needs them. Each client gets a personal YAML link and, when rules are available, a second link for the `.conf` file. Both URLs are private, even with a shared template.

| Task | Where to start |
| --- | --- |
| Add one client’s own tunnel | [Personal WireGuard and AmneziaWG](#personal-wg) |
| Route VLESS through WARP | [Chains](#topic-2) |
| Check which entries a client will see | [Client preview](#publication-limits) |
| Send the links | [Installation and QR codes](import.md#shadowrocket) |

Publishing is off by default. Support is experimental. Test the actual connection and refresh in the app version your clients use.

<a id="shared-template"></a>

<a id="topic-1"></a>

## Prepare a shared template

1. In **Settings**, configure the public subscription address. Behind a reverse proxy, enter
   the full HTTPS URL, including the external port and base path. For direct access, use the
   subscription domain or enter the public IP under **Shadowrocket Subscription**. The
   certificate must cover that domain or IP.
2. Open **Shadowrocket Subscription** and enable publishing. Choose **Visual editor** to build
   rules or **Editor** to paste a configuration. You can also import a UTF-8 `.conf` file up
   to 512 KiB. Every eligible client can read the template, including external links.
   Keep credentials, private proxy definitions, scripts and privileged URLs out of it.
3. In **Rules**, put specific matches before broader ones and place `FINAL` last. Search or
   filter the list to find a rule. The row controls let you insert above it, edit, duplicate,
   move or delete it. Review the proposed lines before inserting several rules at once.
   When you edit a rule or group, the form and the `.conf` line update each other.
4. In **General**, set DNS, routing and bypass options. Clear an optional field to remove the
   directive. Setting it to `false` keeps the directive. A server named in a group or rule
   must be available to each client who uses it. If you use `PROXY` for the selected server,
   check which server the app actually chooses.
5. Click **Check** and select a line number to review a problem. Errors prevent you from
   applying changes to the template. Warnings flag possible overlaps, unknown fields and
   unresolved names. Edit unrecognized sections as text. The editor preserves them without
   running scripts, evaluating regular expressions or fetching rule sets.
6. Open **Preview** to see how `update-url` in `[General]` will look with a placeholder for
   the client token. At download time the panel replaces just that value with the client's
   rules URL. Delete the line to omit it. Duplicate or empty values block the change.
   Exporting a file keeps the original template.
7. **Apply** transfers your edits to Settings. Click **Save** there to publish them.
   **Apply** stays disabled until you change something. Undo and redo cover rules and chain
   assignments. If you close a modified draft, the editor asks before discarding it. If
   another administrator saved changes, export your text, reload Settings and compare both
   versions. Review chain assignments separately.

<a id="warp-awg-relay"></a>

<a id="topic-2"></a>

## Assign a WARP-AWG relay to VLESS

Open **Visual editor → Chains**. The tab appears when the backend supports Shadowrocket
chains. The panel stores these assignments separately from the rules file and Clash chains.
A client needs access to the VLESS server and a published registration for the chosen WARP
profile. Assigning a chain grants neither.

1. Choose a WARP profile with AmneziaWG and UDP enabled. Select one or more local VLESS
   inbounds, managed nodes with an active VLESS inbound, or both. The select-all button acts
   on the available entries in its field.
2. Choose which clients need the relay. Local inbounds and **Nodes for all** apply to every
   client assigned to them. **WARP-only nodes** applies only to groups marked WARP-only on
   the selected node. Other groups keep direct access. A manual assignment cannot override
   a group's WARP-only setting.
3. Click **Apply**, then **Save**. Refresh the server list and select the VLESS entry marked
   `[EXIT …]`. Each eligible registration can produce its own entry. In YAML, its
   `dialer-proxy` must match the full name of the WARP-AWG relay (HOP).

A node selection covers **all its inbounds**. The chain supports TCP over VLESS with
WebSocket and no TLS. The panel omits incompatible entries and any exit without a usable
relay. It never adds a direct alternative for that assignment.

Each target can belong to one profile. To move a node, clear its old selection and assign it
in the new field before saving. Removing a chain can restore direct access for ordinary
groups. WARP-only groups lose that node from the list until you assign a suitable chain.

If a profile or target goes offline, the editor keeps its existing assignment. You can still
edit other rows. New assignments require an available target and a compatible profile.
Remove a binding before deleting either item. If the stored list is malformed, chain editing
is blocked. Check for duplicate fields and nonpositive or noninteger IDs. Other settings and
Clash chains can still be saved.

### Check the route after an update

On the first refresh after upgrading from the older naming scheme, generated EXIT names
change. Shadowrocket may select a different server or the relay alone. Before connecting,
check the selected entry's full name, address, port and relay. Repeat after a refresh or
restart. If the choice changed, select the intended EXIT again.

Independent entries may appear first. Each EXIT precedes its HOP. Renaming the relay alone
updates `dialer-proxy` and preserves the EXIT name. A WIREGUARD indicator can also appear
when only the relay is in use. If both hops are required, enforce the route on the servers
and verify traffic at both ends. See the
[device tests and naming changes](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/shadowrocket.md#device-compatibility).
The current naming scheme still needs verification on the device.

<a id="personal-wg"></a>

## Personal WireGuard and AmneziaWG

1. Open a saved client and choose **Shadowrocket → Personal WG / AWG → Add**.
   Use HTTPS for the panel and subscriptions. Enter a unique name and choose the
   client's UTF-8 file (up to 64 KiB). Keep this file and keys out of shared rules.
2. Select **Save profile**. Profile changes take effect immediately, independently of
   **Save** on the client card. Each file creates one direct connection for this client's
   Shadowrocket YAML only. It does not create a peer, WARP registration or relay.
3. Check the endpoint, addresses, routes, DNS, MTU, PSK status and options on the card.
   Keys stay hidden. **Rename** keeps the saved configuration. **Replace file** replaces
   all values, including credentials. If another admin edited the profile, reopen the card.
4. Click [Configure limits](#publication-limits) and select the same client in **Client preview**. Match the profile
   number, endpoint and direct role. With limits on, approve the new row after importing,
   renaming or changing parameters, including keys. After saving, refresh the server list
   in Shadowrocket. A rules update does not download the new profile.

**Client file.** Use one `[Interface]` followed by one `[Peer]`. Enter each setting once
and separate list items with commas. The importer refuses missing or empty required
values, extra peers, unknown options and commands such as `PostUp`.

| Section | Required | Optional |
| --- | --- | --- |
| Interface | Client `PrivateKey`, `Address` with one IPv4 /32, one IPv6 /128 or both | `DNS` (IP addresses), `MTU` (576–9000, minimum 1280 with IPv6), `UDP`, `RemoteDNSResolve` (requires DNS when enabled) |
| Peer | Peer `PublicKey`, `Endpoint` (host and port, IPv6 in brackets), explicit `AllowedIPs` as canonical network prefixes | `PresharedKey`, `PersistentKeepalive` (0–65535 seconds, 0 or off disables it) |

Provide an interface address for each family used by DNS and AllowedIPs. The importer
adds no default routes. If required, set `Reserved` once in either section as three
decimal bytes. Omit unused keys, including PSK.

**Experimental AWG options.** The interface accepts `Jc`, `Jmin` and `Jmax` together
(or `Jc=0` alone), `I1` in the literal form `<b 0x…>`, and individual settings from
the panel's 3.x groups. The latter include `RandomTrailers`, `DisableCookies` and
six settings that accept a value or range (`n` or `n-m`). These are `ContentPaddingAddition`, `RekeyAfterTime`,
`RekeyTimeout`, `RejectAfterTime`, `KeepaliveTimeout` and `MaxHandshakeAttempts`.
These groups emit `version: 3`. An explicit `Version=3` is accepted only with a 3.x
option. The AWG timeout is independent of WireGuard's persistent keepalive.
Verify behavior on the device and peer. These fields do not establish full support for
a particular AWG version. Files requiring S/H, I2–I5 or HeaderProtectionKey are refused.
Keep all required options in the original file.

**Removal and backup.** Delete removes the profile from future downloads. For existing
copies, revoke the key on the peer. Keep the matching state key with a protected panel
backup. Compatibility exports omit personal profiles. Before downgrading, disable publishing
and remove references to personal profiles from rules and all `personal.*` permissions
using the current version. Older builds reject the saved filter even when it is off.
Restore the previous binary together with its matching database and state key.

<a id="publication-limits"></a>

## Limit published connections

In **Settings → Shadowrocket Subscription**, the **Limit Shadowrocket subscriptions** switch
turns the filter on or off. Click **Configure limits** to edit the list or preview a client.
The **Shared list** applies to all clients. It can only narrow the connections
already assigned to each client. The filter is off by default. You can prepare the list
while it is off. Other subscription formats, credentials and quotas stay unchanged.

1. If you edited rules or chains, apply those changes first. Open **Client preview** and
   search by name, ID, group or remark. The **Subscription** column shows what this client
   would receive with the current draft. **Shared list** shows which connections you have
   approved across the panel. A connection can be included without being listed when
   limits are off.
2. Click **Add to list** to approve a connection. Use **Shared list** to review approvals
   or remove one. Both tabs have a search field and **Filters** for source, protocol,
   transport, TLS and role. Searching and filtering only change the view.
   Hover over a row to see its signature. If the endpoint, transport, TLS settings or
   panel signing key changes, check the connection and approve it again.
3. For a chain, approve both the VLESS exit and its WARP relay. Allowing WARP as a standalone
   connection does not authorize its use as a relay. Without an approved relay the exit is
   omitted. The relay remains selectable in the app.
4. For an external subscription, **Load source** contacts that provider once. Review the
   returned connections and add the ones you need. The panel stores a source identifier in
   the list of approvals. A change of URL requires new approvals. Ordinary previews do not
   fetch external subscriptions, so the final count can differ.
5. Click **Apply**. On the settings page, turn on **Limit Shadowrocket subscriptions**.
   Open **Configure limits** again to preview a few clients with the filter on.
   Close the dialog and click **Save** on the settings page. An empty list with limits
   on blocks all Shadowrocket downloads.

With limits on, use static `select` groups. The panel checks the template even before you
choose a client. If it flags a line, correct it in the editor and apply the change again.
For example, a `fallback` or `url-test` group cannot be saved with limits on. Check named
servers in the client preview, since assignments vary.

Turning off the filter requires confirmation. The approvals remain saved, and WARP-only
restrictions and required chains still apply. Reload Settings after a conflict. If the
filter is damaged or uses an unknown version, you can still disable publishing. Disable it
before downgrading to a backend without filter support.

<a id="client-access"></a>

<a id="topic-3"></a>

## Give the client access

Open **Shadowrocket** in the saved client card. Copy the installation page, server list
or rules URL, or open its QR code. In the separate QR dialog, choose the same tab and
click the code or its copy button. If clipboard access fails or the address is too long for
a QR code, use the manual copy field. Share links and codes privately.

The installation page requires [Quick subscription import](subscriptions.md#quick-subscription-import)
to be on globally and for Shadowrocket. If the page is off, import the server list URL as
a subscription and the rules URL as a remote configuration.

1. Under **Add subscription**, click **Open Shadowrocket**. Check the imported list in the
   app and return to the page. If the app did not open, use **Copy link**.
2. If rules are available, tick **I checked the server list**. Under **Add configuration**,
   open Shadowrocket or copy the rules link. In the app, check the selected file and the
   global routing mode. The page cannot confirm the import or switch on the VPN.
3. Refresh the server list after changing assignments. Refresh the remote configuration
   after editing rules. Check the selected server and routing after either change.

If the rules link is missing, save a nonempty template. If a client cannot download the
list, check publication, account status, quota, expiry, public URL, certificate and proxy
path. A rename requires new links. For refresh failures on a connected device, check DNS and
access to the subscription host through the selected proxy. The panel adds no bypass rules.

If a link is missing, check the warning on the client card. For individual exclusions,
use the filter preview. Test any AWG options flagged on the card in the app.
An unsuccessful or empty refresh can leave an older list on the device. Revoke access on
the server when necessary.

See also [other subscription formats](subscriptions.md).
