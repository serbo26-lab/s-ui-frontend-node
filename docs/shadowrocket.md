# Shadowrocket subscriptions and rule editor

[English](shadowrocket.md) | [Русский](shadowrocket.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Prepare a shared template](#topic-1)
1. [Assign a WARP-AWG relay to VLESS](#topic-2)
1. [Limit published connections](#publication-limits)
1. [Give the client access](#topic-3)
<!-- /contents -->

Shadowrocket publishing is off by default. It requires a matching backend. The panel prepares an
experimental YAML server list and a separate remote `.conf`. Check each import, refresh and
connection on the intended app version before relying on it. Opening the app only requests an
import.

<a id="shared-template"></a>

<a id="topic-1"></a>

## Prepare a shared template

1. In **Settings**, set the public subscription URL for your reverse proxy, including the
   external port and base path. For a direct listener use its subscription domain or fill in the
   public IP under **Shadowrocket Subscription**. Use HTTPS with a matching certificate. The
   preview masks the client token.
2. Open **Shadowrocket Subscription** next to Clash and enable publishing. Start with an empty
   editor, paste text or import a UTF-8 `.conf` (up to 512 KiB). All eligible clients get this
   template. Keep personal credentials, private proxy definitions, scripts and privileged URLs
   out of it.
3. Switch between the editor, visual editor and preview. Search or filter **Rules**. Use the row
   actions to insert above, edit, duplicate, move or remove. Check the proposed lines before
   bulk insertion. The rule and group fields and editable .conf line update each other instantly. Put specific matches before broader ones and the fallback `FINAL` last.
4. Choose DNS, bypass and route options under **General**. Clearing an optional value removes
   the directive. An explicit `false` remains a setting. Check group membership and policy
   references. A named proxy may be absent from another client's list. Built-in `PROXY` is the
   candidate for the selected server without copying credentials. Verify the actual selection on
   device.
5. Choose **Check** and follow the line numbers. Errors block applying a changed template. Warnings include
   possible overlaps, unknown fields and unresolved names. Unknown blocks stay in the document.
   Review them as text. The editor does not run scripts, evaluate regexes, fetch rule sets or
   simulate the device.
6. Review any `update-url` in `[General]`. Delivery substitutes the recipient's rules address
   for that value alone. Remove the directive to omit it. A duplicate or empty directive blocks
   applying the draft. The original source is retained in the draft and file export. External
   references elsewhere remain visible to recipients.
7. Use undo/redo as needed. Closing a modified draft asks for confirmation before discarding
   changes. **Apply** copies a changed draft and chain assignments into Settings and is disabled when unchanged. **Save** persists the settings. Reopen to
   check the stored source. On a conflict, export your draft, reload the current settings and
   reconcile the edits.

<a id="warp-awg-relay"></a>

<a id="topic-2"></a>

## Assign a WARP-AWG relay to VLESS

The **Chains** tab in the constructor appears when the backend supports
`subShadowrocketChains`. This feature is experimental. Assigning a relay does not grant a WARP
registration. The shared `.conf` and Clash assignments remain independent. Both lists start empty.

- **Nodes for all clients** and the local inbound field apply to every client using the chosen
  target. Existing assignments keep this scope.
- **WARP-only groups only** appears when the backend provides `subShadowrocketWarpOnlyChains`.
  Select a node here to require a relay only for clients whose group is marked WARP-only on that
  node. A manual assignment does not override this restriction. Ordinary groups on the same node
  keep their existing direct entries.
- A node can appear only once across both fields and all profiles. To change scope, clear the old
  selection, select the node in the new field and save both edits together. Removing a binding
  does not lift the WARP-only restriction. Without a matching binding, these clients receive no
  entry for the node.

1. Choose a WARP profile with AmneziaWG and UDP enabled. Select one or more local VLESS
   inbounds, managed nodes with an active VLESS inbound, or both. The **All** control selects
   the available targets in that field. Each target can belong to just one profile. To move it,
   clear its previous selection first.
2. Review the impact before saving. For the selected clients this covers **every inbound on
   that node**. Only VLESS over WebSocket without TLS for TCP is eligible for publication
   through the relay. The other connections on a selected node are omitted. The
   panel omits the dependent connection when no usable relay is available. It does not publish a
   direct copy of the selected target.
3. Save settings. Check the client’s assignments and published WARP registrations. Each eligible
   registration can produce a separate VLESS entry that references its relay using
   `dialer-proxy`. The expected path goes through WARP-AWG to VLESS. Verify both hops
   independently after refreshing the server list.
4. Saved dependencies remain visible if a target or profile becomes unavailable. You can keep an
   existing assignment while editing other targets. New and reassigned targets require an
   available destination and an eligible profile. Remove those assignments explicitly if
   appropriate and save before deleting the profile or target. Removing a common dependency can
   make an ordinary client's connection direct again. A client may retain a previous list after an
   unsuccessful or empty update. Revoke access on the server when required.

**Before connecting.** Open the group after each update or restart. Even if the highlighted name
is unchanged, check the selected VLESS (EXIT) address, port and link to the intended WARP-AWG
relay (HOP). In the YAML, `dialer-proxy` must match that HOP’s full published name. If the EXIT
is missing or the link is unclear, stop and check the assignment and registration. The WIREGUARD
indicator alone cannot establish the route.

**First update from an older version.** All previously generated experimental EXIT names change
once. The old generator could give an independent server a name used by an EXIT in a previous
list. The panel cannot see which names the app cached. Ordinary independent names without
reserved suffixes stay unchanged. If the selected name disappears, Shadowrocket may select an
independent server or just HOP. Keep the VPN off until you have manually selected the
intended EXIT and checked its address, port and relay.

Independent entries retain their order and can precede the pair. EXIT appears before its HOP.
After migration, renaming only HOP updates the reference and preserves the EXIT name.

In isolated tests of the previous output, the app retained earlier entries after failures and
could change the actual route under the same selected name. See the observations and required
verification scenarios in the
[backend guide](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/shadowrocket.md#device-compatibility).
The current output with new EXIT names still needs device testing.

The user can still select HOP alone. A successful response is possible through HOP alone. Where
both hops are mandatory, restrict the relay’s outbound access to the intended EXIT, enforce
access at EXIT and verify the request independently on both servers.

If the saved list is malformed, the editor blocks changes to chains to preserve dependencies.
Check for duplicate fields and ensure IDs are positive integers. Other settings and Clash
assignments can still be saved separately.

<a id="publication-limits"></a>

## Limit published connections

In subscription settings, open **Publication limits**. The panel shows this collapsed section
when the backend supplies a versioned `subShadowrocketFilter` setting. Limits start off,
independently of publishing. The same list applies to all clients. It can only narrow existing
assignments. It does not change Clash, Happ, sing-box, quotas or account credentials.

1. Click **Apply** in the constructor, then choose a client. Preview combines the client's saved
   assignments with the draft rules, chains and filter. You can check the template before
   selecting a client. With limits enabled, an unsupported directive blocks saving and the panel
   shows its line number. Use static `select` groups in this mode.
   Narrow the candidate list by source, protocol, transport, TLS and role.
   Search for an endpoint, SNI or ID. These controls help you find rows and do not change the
   subscription.
2. Select **Add** for each verified combination. The panel keeps the entire server-issued row,
   including the source ID, endpoint, role and a signature of effective connection parameters.
   The connection signature is available on hover. A new endpoint, a different
   transport or changed TLS parameters require a fresh approval. Node and local inbound IDs
   are separate. A row is useful only to clients who have that assignment.
3. For a chain, approve both the EXIT and its matching HOP. A used HOP remains visible and
   selectable. The standalone role can publish a WARP profile independently. It cannot replace
   approval for HOP. A missing dependency excludes the EXIT without a direct fallback.
4. Review the counts and exclusion details. Remote subscriptions can change the total.
   **Load source** requests only the chosen assigned subscription once. It contacts that
   provider. Ordinary previews and edits do not fetch feeds. Approve only the required
   returned rows. Changes to the source URI or the selected connection may require approval
   again. No provider URI is stored in this list.
5. Turn the limit on and check another client before saving. An enabled empty list permits
   nothing. The general **Save** action applies the draft to all clients. If another editor
   changed the setting, reload and reconcile the draft. Unknown or damaged policies are
   blocked from editing. You can still disable publishing separately.

Disabling the limit requires confirmation and keeps the approved rows. Existing WARP-only
restrictions and mandatory relay assignments still apply. The two personal URLs stay the same.
Previously downloaded entries may remain cached after an unsuccessful or empty update.
Before reverting to a backend without this feature, disable Shadowrocket publishing.

<a id="client-access"></a>

<a id="topic-3"></a>

## Give the client access

Open the **Shadowrocket** tab in the saved client card. Each compact row contains an address:
the installation page, the YAML connection list or the `.conf` rules. Actions beside it copy the
address or open its QR code. In the dedicated QR dialog, select the same tab and click the QR
code or its copy button. If clipboard access fails or the address is too long for a QR, a
manual-copy field appears. Check eligible connections in the filter preview; external sources are loaded when the list is requested.

The installation page requires
[Quick subscription import](subscriptions.md#quick-subscription-import) to be enabled globally
and for Shadowrocket. When the page is unavailable, give the client the server and rules URLs
privately. In Shadowrocket, paste the first into **Subscribe** and add the second as a remote
configuration. A missing rules URL requires a saved template.

When available, send the personal installation page through a private channel. Anyone with it
can read the connection list. Do not put links or QR images in tickets or public logs.

1. Choose **Add subscription**, inspect the server list in Shadowrocket and return. If the
   action is unavailable, copy the servers URL and add it as a subscription.
2. Confirm you checked the list. Choose **Add configuration** or copy the rules URL into the
   remote configuration importer. Inspect the active configuration and global routing before
   selecting the new file. No action on the page initiates a VPN switch or verifies success.
3. Refresh the two objects separately. After an assignment change only the server list should
   change. After a rule edit refresh the remote configuration at the same address. Check the
   other object, the selected server and global routing after each step.

If rules are missing, save a non-empty template. For an access error check publishing, client
status, quota, expiration, URL, certificate and proxy path. A rename requires new links. Check
the device's network and DNS if refresh fails with the selected proxy. The panel adds no bypass
routes. Unsupported options are reported in the client tab. AWG field retention and actual
routing require device tests.

See also [other subscription formats](subscriptions.md).
