# Client subscriptions in the interface

[English](subscriptions.md) | [Русский](subscriptions.ru.md)

The client QR dialog provides the general subscription URL, sing-box JSON, Clash/Mihomo
YAML, application import codes and individual connection links. Happ-compatible output is
available through its application import code. Choose the output supported by the receiving
application. The backend supplies that client's eligible local and node connections for the
selected format.

See the backend guide for [subscription formats and URL
selection](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/subscriptions.md),
including automatic User-Agent selection, explicit formats, Base64 and Happ.

## Subscription settings

- Link subscriptions use the connection settings and link-subscription options.
- sing-box JSON uses its own settings and template.
- Clash/Mihomo YAML uses its own template and the
  [visual editor](clash-visual.md) for rules, proxy groups and DNS.

The constructor's checks inspect the Clash/Mihomo template. They do not execute client cores
or validate another output format. Application import codes wrap subscription URLs; they are
not additional configuration formats.

Assign nodes to the client or its group separately from local inbounds. Only confirmed
eligible node connections are published. Editing a client template does not change
server-side inbound, DNS or routing configuration.

## WARP-AWG

[Client WARP-AWG](warp.md) adds numbered WireGuard proxies and optional node chains to Clash/Mihomo YAML. Direct connections remain available. Automatic groups exclude WARP and its chains.
