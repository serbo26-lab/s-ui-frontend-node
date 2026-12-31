# s-ui-frontend-node

[English](README.md) | [Русский](README.ru.md)

<!-- navigation -->
[All guides](docs/index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Quick start](#topic-1)
1. [Differences from S-UI Frontend](#topic-2)
1. [Subscriptions](#topic-3)
1. [Development status](#topic-4)
1. [Installation](#topic-5)
1. [Updating](#topic-6)
1. [Operating the panel](#topic-7)
1. [Languages](#topic-8)
1. [Related repositories and documentation](#topic-9)
1. [Original projects and license](#topic-10)
<!-- /contents -->

The frontend for [s-ui-node](https://github.com/serbo26-lab/s-ui-node), an independent fork
of S-UI. It manages local inbounds, remote nodes, clients, subscriptions and optional IP
control using the matching fork backend. The current base is S-UI 1.7.2. The panel and
agents use sing-box 1.14.12. The backend pins the UI revision in its `frontend`
submodule. Use the agent that matches the panel's management protocol v2 and
[check agent compatibility](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/node-agent.md)
before updating a remote node.

[First session](docs/interface.md) · [Safe editing](docs/editing.md) · [Clash editor](docs/clash-visual.md) · [Troubleshooting](docs/troubleshooting.md)

<a id="topic-1"></a>

## Quick start

1. For the installed UI use a current browser with JavaScript and private HTTPS access. The [complete installation](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/install.md) uses Debian 13 amd64 and systemd. Use the backend's recorded submodule. No separate frontend service is needed.
2. Follow the [illustrated guide](docs/interface.md) from **Home** to a template, node, client and subscription. For [server settings](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/administration.md) and [upgrade or recovery](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/operations.md) use the matching panel guides.
3. For commercial service use the [Telegram bot](https://github.com/serbo26-lab/s-ui-bot-node/blob/main/README.md) and [subscriber guide](https://github.com/serbo26-lab/s-ui-bot-node/blob/main/docs/customer.md). The bot is operated separately from the browser.
4. To check a local UI build in a clean checkout with Node.js 26, run the following. Read [development](CONTRIBUTING.md) before starting a development server. The `dev` script includes `--host`, so isolate it from public networks.

```sh
npm ci --ignore-scripts
npm run build
```

<a id="topic-2"></a>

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
  original S-UI 1.7.2.
- NODES theme: responsive layout, compact navigation, tile and table views for clients, and
  a browser color palette. Fresh profiles use NODES by default. Existing theme
  preferences are preserved; Light, Dark and System remain available.
- Separate modules: Nodes, IP control, WARP-AWG, backup export, the theme and the
  Clash/Mihomo editor keep their feature code in dedicated directories.
- Fork identity: the original S/box symbol with a Nodes wordmark, no donation
  shortcut, and update notifications for this fork's backend releases.

<a id="topic-3"></a>

## Subscriptions

Choose the output supported by the client's application: connection links, sing-box JSON,
Clash/Mihomo YAML, or Happ-compatible links. Each output combines the client's eligible
local and node connections, subject to format and protocol support in that application.

The client QR dialog provides subscription URLs, application import codes and individual
links. Link subscriptions, sing-box JSON and Clash/Mihomo YAML have separate settings. The
visual constructor edits the Clash/Mihomo YAML template. See
[subscriptions](docs/subscriptions.md).

In the [Happ routing builder](docs/subscriptions.md#happ-routing), route traffic directly,
send it through a proxy or block it by domain or IP address. Search GeoSite and GeoIP
categories or import an existing JSON profile. Clients install the rules separately from
the subscription.

Experimental [Shadowrocket publishing](docs/shadowrocket.md) is off by default. The YAML
server list and signed remote `.conf` rules are delivered separately; verify import and refresh
on the intended device.

<a id="topic-4"></a>

## Development status

No independent GitHub release has been published for this baseline. Preview artifacts can expire. Keep a verified package or rebuild from the recorded pair.

<a id="topic-5"></a>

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

<a id="topic-6"></a>

## Updating

Make a [full backup](docs/backup-compatibility.md) before updating the panel. Install
the matching backend and UI together. The [update dialog](docs/fork-updates.md)
uses this fork's backend releases. Remote agent updates are a separate action on
each node.

If the panel is behind a reverse proxy, review **Trusted Proxies** in Settings.
The default trusts only loopback addresses. Enter the proxy IP addresses or CIDR
ranges separated by commas, save and restart the panel. An empty value disables
trust in forwarded headers. This setting is independent of client IP limits.

<a id="topic-7"></a>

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

On a conflict keep a private copy of the required fields and reload. Check actual state before repeating an operation with a lost response. See [concurrent changes](docs/editing.md) for clients, settings, imports, deletion and charts.

<a id="topic-8"></a>

## Languages

The panel and added modules support English, فارسی (Farsi), Tiếng Việt (Vietnamese), 简体中文
(Simplified Chinese), 繁體中文 (Traditional Chinese), and Русский (Russian).

<a id="topic-9"></a>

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

<a id="topic-10"></a>

## Original projects and license

S-UI and its frontend were created by [alireza0](https://github.com/alireza0), with
contributions from the community:

- [Original S-UI Frontend](https://github.com/alireza0/s-ui-frontend)
- [Original S-UI](https://github.com/alireza0/s-ui)

This fork is developed independently. Licensed under [GNU GPL v3](LICENSE).
