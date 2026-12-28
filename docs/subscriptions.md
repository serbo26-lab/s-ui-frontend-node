# Client subscriptions in the interface

[English](subscriptions.md) | [Русский](subscriptions.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

[Shadowrocket server list and separate routing rules](shadowrocket.md)

The client QR dialog provides the general subscription URL, sing-box JSON, Clash/Mihomo
YAML, application import codes and individual connection links. Happ-compatible output is
available through its application import code. Choose the output supported by the receiving
application. The backend supplies that client's eligible local and node connections for the
selected format.

See the backend guide for [subscription formats and URL
selection](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/subscriptions.md),
including automatic User-Agent selection, explicit formats, Base64 and Happ.

The QR dialog encodes the client name as one URL path segment. A name containing
`/` or equal to `.` or `..` cannot identify a subscription safely. Check the subscription
base URL and the client name if the dialog reports a problem. Individual links remain
on the Links tab. A name change also changes the subscription URL.

Both the client editor and the QR dialog show enabled local connections in the same
order, followed by confirmed node connections. External links can be edited in the
client editor. When a client fails to load, use Retry before copying links or saving.

| Output | How to select it | What to check |
| --- | --- | --- |
| Links | General subscription URL with an unrecognized client | Enabled links, plain or Base64 according to Settings |
| sing-box | `?format=json` | JSON outbounds and route rules |
| Clash/Mihomo | `?format=clash` | YAML proxies, groups and rules |
| Shadowrocket | Shadowrocket tab, `?format=shadowrocket` | Experimental YAML and a separate remote `.conf` URL |
| Happ | `?format=happ` | Compatible links with the link encoding setting. SOCKS5 becomes `socks://` and HTTP/HTTPS proxy URLs are omitted. |

The explicit format takes priority over application detection by User-Agent.
Base64 leaves JSON and YAML unchanged. Treat every QR and subscription URL as a secret.

## Subscription settings

- Link subscriptions use the connection settings and link-subscription options.
- sing-box JSON uses its own settings and template.
- Clash/Mihomo YAML uses its own template and the
  [visual editor](clash-visual.md) for rules, proxy groups and DNS.

Opening the sing-box JSON settings leaves the stored text unchanged. When you
edit the form, selectors split legacy mixed site/IP rules and evaluate selected
domains before IP sets. Review the resulting order in the JSON editor before
saving Settings, especially when using custom routing rules.

The constructor's checks inspect the Clash/Mihomo template. They do not execute client cores
or validate another output format. Application import codes wrap subscription URLs; they are
not additional configuration formats.

Assign nodes to the client or its group separately from local inbounds. Only confirmed
eligible node connections are published. Editing a client template does not change
server-side inbound, DNS or routing configuration.

## WARP-AWG

[Client WARP-AWG](warp.md) adds numbered WireGuard proxies and optional node chains to Clash/Mihomo YAML. Direct connections remain available. Automatic groups exclude WARP and its chains.

<a id="quick-subscription-import"></a>

## Quick subscription import

In subscription settings, enable **Quick subscription import**. Select the apps and expand **Download links and launch template**. Clear unused platform fields and save. To show only iOS and macOS, also clear Other versions and any unused regional links. Installed apps can still open without download links.

Turning off import preserves the links and manual subscription copying. If the switch is missing, update the panel server to a version that supports the import catalog.

**Restore default links** resets the download URLs and launch template for one app. It keeps both switches and the other apps’ settings. Review the changes before saving. The launch template is required even if you collapse the section.

Use `happ://add/{url}` for Happ or `clashmi://install-config?url={encoded}` for Clash Mi. To name the Clash Mi profile, append a URL-encoded name, for example `&name=Office%20VPN`. The optional `&overwrite=true` or `&overwrite=false` controls replacement of an existing profile.

### Happ routing

Open **Settings → Happ subscription → Builder**. Name the profile, choose how to handle unmatched traffic and set the rule priority. Enter domains and IPs one at a time or paste multiple lines. To reuse a profile, select **Import JSON** or paste a `happ://routing/add/…` or `happ://routing/onadd/…` link into the editor.

On **GeoSite / GeoIP**, choose a source for each file. **App default** leaves the choice to Happ. Select **Loyalsoldier** or **RunetFreedom** to use the project's current GitHub build, or enter your own HTTPS URL. You can use different sources for the two files. Changing a source leaves the rules intact.

To check the rules, use the download button beside a GitHub source and open the downloaded `.dat` file under **Read categories**. For a custom URL, open the matching file from your device. The browser reads files up to 128 MiB locally. It suggests categories and flags missing ones until you change the source or close the builder. A match confirms the category name only. The entries can differ between sources.

Select **Apply**, turn on publication on the import page and save settings. Check that quick import is enabled for Happ. Add the subscription in Happ first, then return to the page and select **Add and activate rules**. A profile with the same name will be replaced. If the rules change, install the profile again and reconnect.

### Shadowrocket

Choose **Shadowrocket** alongside Clash Mi and Happ in **Quick subscription import**. Its
installation page also requires publishing under **Shadowrocket Subscription**. If quick import
is off globally or for Shadowrocket, the enabled publication still supplies the server list and
rules. The bot continues to support Clash Mi and Happ.

Choose **Direct URL** or the **Encoded URL**. The second method wraps the full subscription URL
in standard Base64 and passes the name in `remarks`. Neither option encodes the YAML body. Test
both on the target device. A third option is to paste the original server URL in **Subscribe**.
Import the rules URL separately.

Set HTTPS download links for the platforms you offer. The iOS, macOS, US and KZ fields use App
Store links by default. Keep placeholders, markup and credentials out of these links. Restoring
Shadowrocket defaults preserves its switch and other apps. On an older two-app catalog, server
defaults supply the initial Shadowrocket fields without rewriting the existing entries. An older
backend that supplies no Shadowrocket settings will still show two apps.
