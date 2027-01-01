# Client WARP-AWG

[English](warp.md) | [Русский](warp.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Create a profile](#topic-1)
1. [Assign devices](#topic-2)
1. [Revoke or replace a registration](#revoke)
1. [Chain panel inbounds and nodes](#topic-3)
1. [Backups and compatibility](#topic-4)
<!-- /contents -->

The panel adds standalone WARP tunnels and chains to a client’s Clash subscription. Mihomo opens the tunnels on the client device. To use one, [create a profile](#topic-1), [assign it to a client](#topic-2) and refresh the subscription.

To reach a panel inbound or a node through WARP, [configure a chain](#topic-3). For Shadowrocket, use its [separate publishing settings](shadowrocket.md).

<a id="topic-1"></a>

## Create a profile

Open **Endpoints → Add AWG**, enter a unique tag and save. Ordinary **Add** still creates
server endpoints. An AWG profile is a client template. Saving it neither registers a
device nor starts a server tunnel. It cannot be selected as a server route.

- The default is `engage.cloudflareclient.com:2408`. The form also accepts its Consumer
  address `162.159.192.1` on port 2408. Manual entry follows the same list. Cloudflare's
  [firewall documentation](https://developers.cloudflare.com/cloudflare-one/team-and-resources/devices/cloudflare-one-client/deployment/firewall/)
  distinguishes Consumer WARP from Cloudflare One. Other ranges and fallback ports
  have not been verified for Consumer WireGuard.
- IPv6 and UDP start enabled. The MTU defaults to 1280 and accepts 1280–9000 with IPv6
  or 576–9000 without it. Turning IPv6 off omits the IPv6 address, route and DNS entries
  while retaining the registration.
- New profiles enable Persistent Keepalive (25 seconds) and Refresh server IP
  (30 seconds). Each interval accepts 1–65535 seconds. Turning a switch off
  omits its WireGuard parameter. Existing profiles keep their settings.
- For a server hostname, Mihomo checks DNS on the next new connection after
  the interval expires. Only a changed address updates the endpoint. Fixed IP
  addresses omit `refresh-server-ip-interval`. This setting does not track the
  client’s IP or force a reconnect.
- New profiles start with remote DNS resolution enabled. **Custom** contains
  Google's IPv4 resolvers, `8.8.8.8, 8.8.4.4`. IPv6 stays enabled for the tunnel.
  To use Google's IPv6 resolvers as well, choose **Google**. You can also select
  Cloudflare or Quad9, or enter your own comma-separated addresses. Remote
  resolution requires at least one usable address. Changing I1 leaves the DNS
  list alone. These settings apply to each WireGuard proxy. Global Clash DNS
  policy remains independent.

New profiles start with standard QUIC. Switching presets preserves I1.
In AWG 3.1,
`disable-cookies` is on and `random-trailers` is off.

| Preset | Jc / Jmin / Jmax | I2–I5 for Clash | AWG 3.0 |
| --- | --- | --- | --- |
| Default (new profiles) | 12 / 24 / 1250 | Four distinct 8-byte packets | Default ranges |
| Alternative | 6 / 10 / 50 | Empty | Default ranges |
| Minimal | 6 / 10 / 50 | Empty | Off |

Choose **Custom** to edit the current values. Changing the preset leaves the
server, port, MTU, DNS, IPv6, UDP, keepalive and client registrations intact.
The editor matches the active AWG settings to a preset when you open a profile
or edit a field. If none matches, it shows **Custom**. You can edit all fields
regardless of the selected preset.

| Set | Fields |
| --- | --- |
| AWG 1.0 | Enter Jc, Jmin and Jmax or choose **12 / 24 / 1250**, **6 / 10 / 50** or **16 / 40 / 70**. Jmin must be at most Jmax. Large counts or sizes can exhaust client resources. |
| AWG 2.0 | Choose I1 and optionally add I2–I5 for Clash. |
| AWG 3.0 | Edit padding, rekey time, rekey timeout, rejection time, keepalive timeout and handshake attempts. Defaults in that order are 27-97, 116-131, 6-9, 171-196, 9-16 and 18-26. Enter nonnegative integer ranges in ascending order without spaces. |
| AWG 3.1 | Toggle `random-trailers` and `disable-cookies` independently. Turning both off disables this set. |

After you change a range in AWG 3.0 or a switch in AWG 3.1, the restore button
beside the section name resets just that section. Turning AWG 3.0 off and back
on keeps your edits, including ranges you left blank.

The last two sets use `version: 3`. With every set disabled the output is plain
WireGuard. A compatible core and peer are required. For example, an ordinary WireGuard
peer may discard a handshake with a random trailer. Profile edits apply on subscription
refresh and reuse the saved keys.

### WARP recovery in Clash

If WARP stops responding after a network change, try **WARP recovery in Clash**
in the AWG profile. Save the profile and refresh the subscription in Mihomo.
This experimental option is off by default. It applies to every client assigned
the profile, including connections that use WARP as a hop.

Each published registration keeps its name. Mihomo gets two copies of the
same connection in a hidden `fallback` group. They use the same key, endpoint
and AWG settings. The panel does not register a second device. While the group
is active, Mihomo checks the primary through WARP every 3 seconds against
`https://1.1.1.1/cdn-cgi/trace` with a 2.4-second timeout. The reserve has
no periodic check. Probes use data and can increase battery use.

If both paths fail, Mihomo can check them again after two connection
failures within 15.5 seconds. This window counts failures. Recovery may
take longer, especially if the application retries infrequently or goes idle.

Only new connections can switch. Retry an interrupted transfer. Both paths
can fail if the endpoint itself is unreachable.

You can keep [shared proxy checks](subscriptions.md#shared-proxy-checks) on.
Compatible groups share the checks for ordinary proxies and chains through WARP.
The recovery pair keeps its own schedule. If you also list WARP directly in
several automatic groups, each group still checks that entry.

The panel applies `exclude-type` to each group before it wraps WARP in a
recovery pair. Excluding `WireGuard` hides the WARP entry in that group only.
Chains through it can still use both paths. Excluding `Fallback` hides the
template's fallback groups and leaves eligible WARP entries available.

A WARP entry used as `empty-fallback` stays a single proxy because Mihomo
requires an individual proxy for that field.

Turn the option off and refresh to restore the original layout. Shadowrocket,
other subscription formats and the panel's own WARP endpoint are unaffected.

### Initial packets for Clash

In a WARP-AWG profile, turn on **AWG 2.0** and choose **I1**. Mihomo sends
these packets to the WARP endpoint before the WireGuard handshake. Names
and ports inside the packets do not change the endpoint, DNS resolvers or
registrations. The client does not place a call or contact a separate SIP server.

A new profile starts with standard QUIC and four extra packets. The table
shows what the editor fills in when you switch I1 or change the STUN attribute.

| I1 selection | Initial values | I2–I5 |
| --- | --- | --- |
| Standard QUIC | 1250 bytes | Off when switching back to QUIC |
| DNS → EDNS0 | `example.com`, A, UDP payload size 1232 | Default |
| STUN → None | No attributes | Default |
| STUN → PRIORITY | `1862270975` | Off |
| STUN → FINGERPRINT | Transaction ID and checksum saved together | Off |
| SIP OPTIONS | `example.com`, Via `client.example.test:5060`, automatic IDs | Default |

Opening a profile preserves its saved settings. Switching formats leaves
custom I2–I5 expressions and pending previews intact. Each format keeps
your edits while the dialog is open. DNS starts with EDNS0 if the panel
supports it. You can still select plain DNS. QUIC with a custom domain
starts with `example.com` when no name is saved.

Choose **Additional packets → Default I2–I5** to fill all four fields with
the same packets as the Default preset. This leaves I1 and the other AWG
settings alone. **Undo** brings back the previous values until you edit a
packet. Alternative and Minimal still start with I2–I5 empty.

To generate your own packets, select fixed or random bytes and set the count
and size. **Preview** compares I2–I5 with their current values. Reducing the
count clears the remaining slots when you apply the change. **Cancel** drops
the preview. **Apply** updates the form and **Undo** restores the previous
values. Save the profile when ready. The next time you open it, you can
edit each expression directly. To remove all four packets, select **Disabled**
and confirm **Clear I2–I5**.

| I1 | What the client sends |
| --- | --- |
| Standard QUIC | The same 1250-byte QUIC Initial on every send. |
| QUIC with custom domain | Enter a host name for SNI. The panel creates the packet on save and keeps it until you change the domain or request a new packet. |
| Hybrid QUIC | A 1200-byte imitation with a QUIC header, random connection ID and random payload. It contains no TLS ClientHello. |
| DNS | Choose A or AAAA and enter the domain. The transaction ID changes on each send. EDNS0 adds an OPT record with the advertised UDP response size (512–65535 bytes). |
| STUN | A Binding Request with a fresh transaction ID. Choose no attribute, SOFTWARE (up to 127 characters) or PRIORITY (1–2147483647). |
| STUN with FINGERPRINT | The saved packet has a fixed transaction ID and checksum. **Generate again** replaces both on save. |
| SIP OPTIONS | Enter the destination domain, sender host and port. Use automatic IDs or enter 16 hex digits each for Branch ID, From tag and Call-ID. The saved IDs stay fixed across sends. **Generate again** replaces automatic IDs on save. |
| Random bytes | Set the length. Mihomo generates the bytes on each send. |
| Manual | Enter one line without YAML quotes. For example, `<b 0x00ff><r 8>` starts with two fixed bytes followed by eight random bytes. |

If you switch from custom QUIC to a Clash-only option such as DNS and save,
the panel remembers the QUIC domain and packet. Select **QUIC with custom
domain** again to reuse them. If you turn off AWG 2.0 with an invalid manual
expression, saving keeps the previous I1 and applies your other changes.

The DNS name and STUN SOFTWARE value are visible in the packet. Keep private
data out of these fields. In manual mode you can combine `<b 0x…>`, `<r N>`,
`<rc N>` and `<rd N>` with at most one timestamp `<t>`.

Each packet can contain 1–1350 bytes in total. With AWG 3.0 and both AWG 3.1
options off, each random block is limited to 1000 bytes and I2–I5 must follow
in order without gaps. Enable AWG 3.0 or either AWG 3.1 option (`version: 3`)
to allow gaps and random blocks up to 1350 bytes.

I2–I5 each accept one fixed or random block, such as `<b 0x00ff>` or `<r 8>`.
Leave a field empty to omit that packet. **Default** fills all four fields.
**Alternative** and **Minimal** clear them. Existing profiles keep their
values after an update. If no preset matches, the editor shows **Custom**.

Save the profile and refresh the existing Clash subscription. The settings
apply to all published WireGuard entries for this profile, including chains.
Turning AWG 2.0 off keeps the settings and omits I1–I5 from the subscription.
Shadowrocket gets the previous custom QUIC or standard QUIC when you choose
a Clash-only I1. It never receives I2–I5.

<a id="topic-2"></a>

## Assign devices

In **Clients**, select one or more **Warp** profiles below **Nodes** and save.
Reopen the client and select **Warp** between Config and Links. The tab shows the
fixed count or the current IP limit and its source, along with the status of each registration.
Device details are sensitive. Open them only in a private administrator session.
In the details dialog, **Public Key** belongs to the client and **Peer Public Key**
belongs to the remote peer. Keep this dialog out of issue reports.

Open **Clients → WARP** to choose how many registrations the panel creates
for each client and each assigned profile.

- **Fixed count** accepts a whole number from 1 to 100. The default is 1.
  With a count of 2, a client with two profiles gets four registrations.
  Increasing the count queues only missing registrations. Reducing it hides
  surplus keys from the subscription and keeps them for later reuse.
- **Use the client’s IP limit** follows the client override, then the exact
  group rule, then the panel default. This works even with IP enforcement off.
  Switching to this mode preserves the previous fixed count.
- With a positive limit N, the panel creates missing registrations and publishes the
  first N successful ones by number. Reducing the limit keeps the surplus.
- In IP mode, a limit of zero creates one if needed and publishes every successful registration.
  Clearing an override restores inheritance.
- In fixed mode, **Add WARP** restores a manually removed registration if there
  is room. In IP mode it can add one above the limit. **Retry** retries failed
  slots. Registration runs in the background. After a Cloudflare rate limit, the
  entire registration queue pauses until `Retry-After` expires (one minute when
  absent). The pause survives a panel restart. A failed details request resumes the
  saved device registration. Reopening a subscription never registers a device.
- When the panel reports the end of a queue pause, the WARP tab shows the
  earliest resume time in your local time zone. Older panels may omit this time.
  If a registration result is unknown, check your device list with Cloudflare
  before retrying. A second attempt could create another device.
- If the panel identifies unconfirmed registrations, **Retry** opens a
  confirmation dialog. Check the profile, total retries and number of unknown
  results. **Close** cancels the command. Confirm only after checking Cloudflare.
- Use matching panel and frontend versions and reload older tabs. On **Retry**
  the panel checks the failed registration numbers, attempt revisions (`revision` when present) and unknown-result flags
  against the list reviewed in this tab. If they differ, the panel rejects the
  request and the tab reloads the status. Review the updated list before trying
  again. Older tabs and panels do not provide this check.
- If the status cannot be read, **Add WARP** and **Retry** stay disabled until a
  successful refresh. **Refresh status** only reads the panel. Reopening the tab
  while a command is pending waits for its result before reloading the status.
- Copying a client leaves the keys with the original client. Detaching a profile keeps keys available for reassignment. Deleting a profile removes assignments and chains. Its registrations remain on the client. A new profile with the same name has a different identity.

<a id="revoke"></a>

## Revoke or replace a registration

Open **Clients**, edit the client and select **WARP**. Check the profile and registration number before confirming either action.

- **Revoke** removes the key from future subscriptions and queues its removal at Cloudflare. The slot stays empty. Use **Add WARP** to request another registration.
- **Replace** also requests a new key. The client must be active and the profile assigned. Wait for the new registration to appear, then refresh the subscription in the app.

If you need to invalidate downloaded keys, revoke them before deleting the client. Deletion alone starts no new revocations. Pending requests with a known device ID can finish after deletion.

The panel queues automatic revocation when the client is **both disabled and expired**. Disabling an unexpired client or hitting a traffic quota alone leaves the keys in place. Once access is active again, check the assigned profiles. The panel requests missing registrations up to the current target.
<a id="topic-3"></a>

## Chain panel inbounds and nodes

In **Settings → Clash Subscription → Constructor → Chains**, find the WARP
profile and select panel inbounds, nodes, or both. A local inbound works with the
node list empty. Clear both fields to remove the profile’s chains. Select **Apply**
and save Settings.

The editor shows the assignments above the YAML template. They do not grant
access or change routing rules. A client needs both a published WARP registration
and access to the selected connection. Disabled nodes are skipped.

Each eligible connection keeps its direct entry. Its additional
entry references the standalone tunnel by `dialer-proxy`. UDP-only transports such
as Hysteria2 require UDP on the intermediate profile. With five published registrations
and ten eligible connections the subscription adds five tunnels and fifty chains.
Other subscription formats are unchanged.

Use one number per device for each profile. The same Mihomo instance can select
that number for WARP and several chains at once. Sharing a number across devices
can interrupt sessions. There is no automatic device assignment or synchronized
selection across groups. Anyone with the subscription link can read **all published
private keys** for that client. Share the link only among trusted users.

The generator exposes WARP and its chains for manual selection. It removes them and
selectors leading to them from automatic groups after expanding ALL and filters.
A custom automatic group that would lose every route and has no providers uses
REJECT. A separate client-side test of every proxy can still contact other devices'
tunnels. Avoid global latency sweeps. Inspect the final client subscription after
changing groups or rules.

<a id="topic-4"></a>

## Backups and compatibility

Use the fork's regular [backup](backup-compatibility.md) to preserve profiles,
assignments, device credentials and chains. Protect the file like the panel database.
Export for original S-UI omits these extensions. Device ID, access token and license
key stay out of subscriptions. See [client subscriptions](subscriptions.md) for
format selection and importing a link.
