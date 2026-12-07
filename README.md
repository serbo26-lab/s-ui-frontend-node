# s-ui-frontend-node

[English](README.md) | [Русский](README.ru.md)

The frontend for [s-ui-node](https://github.com/serbo26-lab/s-ui-node), an
independent fork of S-UI with remote nodes and optional IP control. It extends
the original S-UI interface and uses the matching fork backend.

## Differences from S-UI Frontend

- **Nodes:** node cards, SSH setup and fingerprint confirmation, server recovery,
  explicit agent updates, removal and operation status.
- **Inbound templates and TLS:** reusable node inbounds, per-node settings,
  TLS/REALITY, DNS profiles, domains and certificate status.
- **Clients:** separate node assignments, node links and QR codes, node traffic
  charts, combined traffic quotas and Last online.
- **IP control:** global settings, group limits, individual client overrides,
  active IP counts and activity history. Works with local inbounds and nodes;
  disabled by default.
- **Separate modules:** Nodes and IP control components, state and translations
  are kept in their own feature directories.
- **NODES theme:** optional responsive layout, compact navigation and a browser
  color palette. Used by default for fresh profiles; saved theme choices remain.
  Light, Dark and System remain available.
- **Fork identity:** the original S/box symbol with a Nodes wordmark, no donation
  shortcut, and update notifications linked to this fork's backend releases.

## Installation

## Updating

## Languages

The panel and both added modules support:

- English
- فارسی (Farsi)
- Tiếng Việt (Vietnamese)
- 简体中文 (Simplified Chinese)
- 繁體中文 (Traditional Chinese)
- Русский (Russian)

## Related repositories and documentation

- [Backend](https://github.com/serbo26-lab/s-ui-node)
- [Nodes documentation](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes.md)
- [IP control documentation](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/ip-control.md)
- [Clash visual editor](docs/clash-visual.md)
- [Theme integration](docs/themes.md)
- [Fork update behavior](docs/fork-updates.md)

## Planned

- Support choosing Xray as an optional proxy core alongside sing-box.

## Original projects and license

S-UI and its frontend were created by [alireza0](https://github.com/alireza0),
with contributions from the community:

- [Original S-UI Frontend](https://github.com/alireza0/s-ui-frontend)
- [Original S-UI](https://github.com/alireza0/s-ui)

This fork is developed independently. Licensed under [GNU GPL v3](LICENSE).
