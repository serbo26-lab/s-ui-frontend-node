# s-ui-frontend-node

[English](README.md) | [Русский](README.ru.md)

The frontend for [s-ui-node](https://github.com/serbo26-lab/s-ui-node), an independent fork
of S-UI. It manages local inbounds, remote nodes, clients, subscriptions and optional IP
control using the matching fork backend. The current base is S-UI 1.6.11. The panel and
agents use sing-box 1.14.9. The backend pins the UI revision in its `frontend`
submodule. Use the agent that matches the panel's management protocol v2 and
[check agent compatibility](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/node-agent.md)
before updating a remote node.

## Differences from S-UI Frontend

- Nodes: node cards, SSH setup and fingerprint confirmation, server recovery,
  explicit agent updates with rollback, removal and operation status.
- Templates, domains and TLS: reusable node inbounds, per-node overrides,
  TLS/REALITY, DNS profiles, domains and certificate status. The override editor
  checks the node domain against the installed IP to prevent a REALITY
  handshake from targeting its own listener. A separate TLS port is allowed.
- Node configuration: a JSON editor for node inbounds, DNS, routing and
  outbounds, with a separate read-only runtime view; IPv4 address pools and
  rotation; optional node website settings.
- Clients: direct and group node assignments, local and node connection links
  and QR codes, node traffic charts, combined quotas and Last online.
- Subscriptions: link subscriptions with optional Base64 encoding, sing-box
  JSON, Clash/Mihomo YAML and Happ-compatible links. The client QR dialog offers subscription formats
  and application import codes; the backend generates each client's connections.
- Clash/Mihomo editor: visual rules, proxy groups and DNS in the Clash YAML
  template. The standard YAML editor and separate sing-box JSON settings remain.
- [Client WARP-AWG](docs/warp.md) adds profiles, per-client registrations and
  optional node chains to Clash/Mihomo. The effective IP limit controls how
  many successful registrations are published, even with IP enforcement off.
- IP control: global settings, group limits, client overrides, active IP
  counts and activity history. Works with local inbounds and nodes; disabled
  by default.
- Backups: full fork backup/restore and a separate reviewed export for
  original S-UI 1.6.11.
- NODES theme: responsive layout, compact navigation, tile and table views for clients, and
  a browser color palette. Fresh profiles use NODES by default. Existing theme
  preferences are preserved; Light, Dark and System remain available.
- Separate modules: Nodes, IP control, WARP-AWG, backup export, the theme and the
  Clash/Mihomo editor keep their feature code in dedicated directories.
- Fork identity: the original S/box symbol with a Nodes wordmark, no donation
  shortcut, and update notifications for this fork's backend releases.

## Subscriptions

Choose the output supported by the client's application: connection links, sing-box JSON,
Clash/Mihomo YAML, or Happ-compatible links. Each output combines the client's eligible
local and node connections, subject to format and protocol support in that application.

The client QR dialog provides subscription URLs, application import codes and individual
links. Link subscriptions, sing-box JSON and Clash/Mihomo YAML have separate settings. The
visual constructor edits the Clash/Mihomo YAML template. See
[subscriptions](docs/subscriptions.md).

## Development status

The first independent release is in preparation. Its name, version and distribution
instructions have not been finalized. Development builds are not published releases.

## Installation

The [backend](https://github.com/serbo26-lab/s-ui-node) embeds the frontend. For a test
build, use its pinned `frontend` submodule and follow the
[backend build guide](https://github.com/serbo26-lab/s-ui-node/blob/main/CONTRIBUTING.md).
Building these assets requires Node.js 26 and the committed npm lockfile. See
[frontend development](CONTRIBUTING.md) to work on the UI separately.

On Linux, verify the installed panel and its login page before importing a database.
Use a separate test environment to rehearse [migration and restore](docs/backup-compatibility.md).
Test builds are identified by their source commits. The backend repository maintains the
[installation and update guidance](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/fork-updates.md).

## Updating

Make a [full backup](docs/backup-compatibility.md) before updating the panel. Install
the matching backend and UI together. The [update dialog](docs/fork-updates.md)
uses this fork's backend releases. Remote agent updates are a separate action on
each node.

If the panel is behind a reverse proxy, review **Trusted Proxies** in Settings.
The default trusts only loopback addresses. Enter the proxy IP addresses or CIDR
ranges separated by commas, save and restart the panel. An empty value disables
trust in forwarded headers. This setting is independent of client IP limits.

## Operating the panel

1. [Create or recover a node](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes-quickstart.md).
   Each inbound template defines one inbound. Confirm the SSH host key independently.
   Choose DNS and TLS settings, apply the selected templates and check **Status**.
   A failed setup can be retried after correcting the reported cause.
2. Assign nodes directly or through groups. Local inbounds are selected separately.
   Confirm the enabled connections in **Links**. Check traffic, quota and Last online
   on the client card. Use the reset action only when you intend to move the current
   counters into the lifetime totals.
3. For ongoing changes see the [node interface](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes-interface.md),
   [DNS and certificates](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/node-resources.md),
   [IP rotation](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/node-addresses.md)
   and [website](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes-website.md).
   Check applied status after editing a node's JSON. The runtime view is read-only.

### Concurrent edits

A change in another tab or through APIV2 can invalidate a client form. The panel
rejects the stale edit or deletion, refreshes the list and keeps an open draft
available to copy. Reopen the client, check the current access and quota, then
reapply only the intended changes. A conflict in a bulk operation cancels the
entire batch. Reopen the bulk form to review its targets. Traffic and last
online updates alone do not invalidate a draft.

Basics, Rules, DNS and TLS certificate providers each edit a local copy of the
base configuration. A background refresh cannot replace the draft or silently
save it from another screen. If the stored configuration changes, copy any
fields you need before choosing **Discard draft and reload**. Leaving a screen
discards its unsaved draft. Reload browser tabs after updating the panel so
the client forms and backend use the same revision checks.

On the TLS page, a configuration conflict cancels a pending provider deletion.
You can still copy unsaved values from the provider editor. Discarding the
draft closes the editor. Select the provider again before editing, duplicating
or deleting it. If a TLS profile starts using the provider, the panel cancels
the pending deletion, even when the provider list stays the same.

Settings sends only the fields you change. With a panel that supports
`settingsBase`, two administrators can save different fields independently.
A concurrent change to any submitted field blocks the whole save and keeps
your draft open. Copy the values you need before choosing **Discard draft
and reload**. Older panels accept changes without checking field revisions.
Upgrade both components and reload any open tabs to enable this protection.
Behind a reverse proxy, set the public Panel URI before changing the listener
so the browser can find the panel after a restart.

Bulk client creation accepts 1 to 100 clients per request. Closing a form while
a request is in progress leaves the submitted operation running. Check the
list before trying again.

For bulk outbound imports, keep the dialog open until the results arrive.
Closing it stops the remaining submissions. **Add URLTest** requires a
matching panel version. The group is only submitted after each member has
been confirmed. A matching tag already on the panel cannot substitute for
a failed import. Resolve tag conflicts, then save again in the same dialog
to retry unsuccessful rows. If a response was lost, check the panel first.
A saved row without confirmation or an edited member requires manual review.
Reimport with unused tags or create the group manually after checking each
member.

If an inbound cannot be loaded, choose **Retry** in the editor or close it
and refresh the list. Saving, cloning and toggling require a successful read
of the selected inbound. If the panel replaces a list of inbounds, outbounds,
endpoints, services or TLS profiles, it clears the pending delete confirmation.
Review the updated list and select the item again.

For inbounds, outbounds, endpoints and services the panel checks the selected
ID and tag together on deletion. If the item disappeared or another item
took its tag, the panel cancels the deletion and requests the current list.
Changes that keep both the ID and tag do not trigger this check. Update the
backend and frontend together and reload open tabs. Older backends reject
`deleteIfCurrent`, and the updated UI never retries by tag alone. TLS
profiles still use their ID.

Traffic charts and live sessions show the latest request for the open
window. Closing a client's connections clears the list even when an older
refresh is still in flight. If a log request fails, use **Refresh** to retry.
Wait for key generation or link conversion to finish before editing those
fields. Closing the form discards the pending result.

In Rules and DNS, a delete confirmation stays with the selected card when
you move it with the arrows or drag it. Replacing the list or reloading a draft
clears the confirmation. Select the card again before deleting it.

## Languages

The panel and added modules support English, فارسی (Farsi), Tiếng Việt (Vietnamese), 简体中文
(Simplified Chinese), 繁體中文 (Traditional Chinese), and Русский (Russian).

## Related repositories and documentation

- [Backend](https://github.com/serbo26-lab/s-ui-node)
- [Subscriptions](docs/subscriptions.md)
- [Client WARP-AWG](docs/warp.md)
- [Nodes](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes.md)
- [Node setup](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes-quickstart.md)
- [IP control](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/ip-control.md)
- [Backup compatibility](docs/backup-compatibility.md)
- [Clash/Mihomo visual editor](docs/clash-visual.md)
- [Themes and client layouts](docs/themes.md)
- [Reference screenshots](screenshots.md)
- [Fork updates](docs/fork-updates.md)
- [Contributing](CONTRIBUTING.md)

## Original projects and license

S-UI and its frontend were created by [alireza0](https://github.com/alireza0), with
contributions from the community:

- [Original S-UI Frontend](https://github.com/alireza0/s-ui-frontend)
- [Original S-UI](https://github.com/alireza0/s-ui)

This fork is developed independently. Licensed under [GNU GPL v3](LICENSE).
