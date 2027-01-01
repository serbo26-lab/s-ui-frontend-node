# Client subscriptions in the interface

[English](subscriptions.md) | [Русский](subscriptions.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Subscription settings](#subscription-settings)
1. [WARP-AWG](#warp-awg)
1. [Quick subscription import](#quick-subscription-import)
<!-- /contents -->

[Import a subscription or scan its QR code](import.md) · [Shadowrocket servers and rules](shadowrocket.md)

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

### Shared proxy checks

If several `url-test` or `fallback` groups check the same proxies, open **Settings → Clash Subscription** and turn on **Shared proxy checks**. Leave it off for clients without Mihomo inline provider support. Use custom groups with the default groups disabled. The initial interval is 60 seconds and the timeout is 5000 ms. Both values must be positive integers. The interval can be at most one day and the timeout must be shorter than the interval.

Choose **Configure** beside the switch to edit the schedule. On a phone, tap the gear icon. Select **Apply** and then **Save** on the settings page. Open **Configure** again and select a client to compare the estimated number of checks per cycle. The preview uses saved data and skips clients with remote subscriptions. One check may open several connections. Manual tests, retries and idle groups can change the actual totals.

The panel puts eligible proxies and chains in the `Shared` inline provider only if they already receive checks and both the check count and the scheduled rate decrease. Automatic groups sharing a check must agree on the URL, expected status and `lazy` setting. The panel keeps the original checks if the template supplies providers or static proxies, a rule needs a proxy by name, or it cannot preserve the order of group members.

With [WARP recovery](warp.md#warp-recovery-in-clash) enabled, a chain keeps its original WARP group as the first hop. Only the chain goes into `Shared`. Each automatic group that also lists the WARP connection itself still checks that entry on its own schedule. The preview counts those checks on both sides of the comparison. The recovery pair's internal probes are outside this estimate.

The shared interval and timeout apply to the generated profile. The template and subscription URL stay intact. To restore the original schedule, turn the option off, save and refresh the subscription in the app.

## WARP-AWG

[Client WARP-AWG](warp.md) adds numbered WireGuard proxies and optional node chains to Clash/Mihomo YAML. The default Auto group skips WARP and its chains. Custom groups can include them. A WARP-only policy hides the direct route.

<a id="quick-subscription-import"></a>

## Quick subscription import

In subscription settings, enable **Quick subscription import**. Select the apps and expand **Download links and launch template**. Clear unused platform fields and save. To show only iOS and macOS, also clear Other versions and any unused regional links. Installed apps can still open without download links.

Turning off import preserves the links and manual subscription copying. If the switch is missing, update the panel server to a version that supports the import catalog.

**Restore default links** resets the download URLs and launch template for one app. It keeps both switches and the other apps’ settings. Review the changes before saving. The launch template is required even if you collapse the section.

Use `happ://add/{url}` for Happ or `clashmi://install-config?url={encoded}` for Clash Mi. To name the Clash Mi profile, append a URL-encoded name, for example `&name=Office%20VPN`. The optional `&overwrite=true` or `&overwrite=false` controls replacement of an existing profile.

### Happ routing

Use `full:cdn.example.test` for one exact host and `domain:example.test` for the domain and its subdomains. Both entries belong in the domain list.

Open **Settings → Happ subscription → Builder**. Name the profile, choose how to handle unmatched traffic and set the rule priority. Enter domains and IPs one at a time or paste multiple lines. To reuse a profile, select **Import JSON** or paste a `happ://routing/add/…` or `happ://routing/onadd/…` link into the editor.

On **GeoSite / GeoIP**, choose a source for each file. **App default** leaves the URL out of the profile and uses Loyalsoldier for suggestions. Choose **RunetFreedom** for categories such as `geosite:ru-blocked`. Changing a source preserves your rules.

Start typing in a domain or IP field to search the selected lists. The browser reads category names from the [happ-geo branch](https://github.com/serbo26-lab/s-ui-frontend-node/tree/happ-geo) and caches them for 12 hours. If GitHub is unavailable, the builder can use a saved list up to seven days old. You can always type and save rules manually. A warning about a missing category does not prevent saving.

For **Custom URL**, enter a direct HTTPS link. To get suggestions, open the matching `.dat` file from your device (up to 128 MiB). The browser reads it locally. Only Happ downloads the database from the URL in the profile.

Select **Apply**, turn on publication on the import page and save settings. Check that quick import is enabled for Happ. Add the subscription in Happ first, then return to the page and select **Add and activate rules**. A profile with the same name will be replaced. If the rules change, install the profile again and reconnect.

### Shadowrocket

Choose **Shadowrocket** alongside Clash Mi and Happ in **Quick subscription import**. Its
installation page also requires publishing under **Shadowrocket Subscription**. If quick import
is off globally or for Shadowrocket, the enabled publication still supplies the server list and
rules. See [Import a subscription](import.md) for QR codes and the order in which to add servers and rules.

Choose **Direct URL** or the **Encoded URL**. The second method wraps the full subscription URL
in standard Base64 and passes the name in `remarks`. Neither option encodes the YAML body. Test
both on the target device. A third option is to paste the original server URL in **Subscribe**.
Import the rules URL separately.

Set HTTPS download links for the platforms you offer. The iOS, macOS, US and KZ fields use App
Store links by default. Keep placeholders, markup and credentials out of these links. Restoring
Shadowrocket defaults preserves its switch and other apps. On an older two-app catalog, server
defaults supply the initial Shadowrocket fields without rewriting the existing entries. An older
backend that supplies no Shadowrocket settings will still show two apps.
