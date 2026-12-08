# Client subscriptions in the interface

The client QR dialog offers the ordinary subscription, sing-box JSON,
Clash/Mihomo YAML, application import codes and individual connection links.
Use the format supported by the receiving application. Local and assigned node
connections are supplied by the backend for that format.

See the backend guide for [formats and URL selection](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/subscriptions.md)
or [the Russian guide](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/subscriptions.ru.md),
including automatic User-Agent selection, explicit formats, Base64 and Happ.

Subscription settings remain separate:

- Ordinary links use the connection and link-subscription settings.
- sing-box JSON uses its own settings/template.
- Clash/Mihomo YAML uses its own settings/template and the
  [visual editor](clash-visual.md) for rules, proxy groups and DNS.

The constructor's checks inspect the Clash/Mihomo template. They do not execute
client cores or validate another subscription format. A generated subscription
and an application's import QR code are different: the import code wraps the
subscription address for that application.

Assign nodes to the client or its group separately from local inbounds.
Only confirmed eligible node connections are published. Editing a client template
does not change server-side inbound, DNS or routing configuration.
