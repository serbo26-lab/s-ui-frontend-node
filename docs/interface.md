# First session in the panel

[English](interface.md) | [Русский](interface.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Check the system](#topic-1)
1. [Create a reusable connection](#topic-2)
1. [Enroll and verify a node](#topic-3)
1. [Create a client and assign access](#topic-4)
1. [Set IP policy](#topic-5)
1. [Publish the subscription](#topic-6)
1. [Optional WARP-AWG](#topic-7)
<!-- /contents -->

Use the frontend bundled with your [panel build](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/install.md). Confirm the public HTTPS address before signing in. Screenshots show an earlier release of the NODES theme with sample data. On narrow screens, open the menu to reach the same pages. Your browser remembers the [theme](themes.md) and language.

For a local setup, [create an inbound](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/administration.md#topic-3) and [assign it to a client](#topic-4). The node template and enrollment steps apply only to remote servers.

<a id="topic-1"></a>

## Check the system

Open **Home → Tiles**. Enable CPU, memory, disk and Sing-Box information. A fresh dashboard may have no selected tiles. Confirm the core state and review **Logs** if it is down. Check **Settings → Interface** for maintenance before restarting anything. Use **Usage & Counts** to compare activity and **Backup & Restore** to prepare a recovery copy before editing.

![Home with selected resource gauges and core state](../media/guides/dashboard-en.png)

| Task | Where to work | Verify |
| --- | --- | --- |
| Protect the panel | **Admins** for accounts and tokens, **Settings → Interface** for the listener, TLS, paths and proxy trust | New session on the intended HTTPS origin before closing the original |
| Serve local connections | **Inbounds** plus **TLS Settings**, then **Clients** | Listener has a free port, correct certificate and eligible client |
| Select server exits | **Outbounds**, **Endpoints**, **Rules** and **DNS** | Referenced tags exist, order and final route work with a test request |
| Adjust the core | **Basics** and **Services** | Core stays running and the saved value survives reload |
| Deploy remotely | **Nodes** | Separate applied configuration and access status |

For the effects of changing these values see [panel administration](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/administration.md). Leave an independent administrative route available during changes to DNS, listeners and routes.

<a id="topic-2"></a>

## Create a reusable connection

1. Open **Nodes → Inbound templates → Add inbound template**. Choose the protocol, unique tag and enabled state. Under **Server Side**, choose a stable per-node port or an explicit free port. Match TCP or UDP at the firewall. Expand listen options only when you need to change the bind address or socket behavior.
2. Select the transport and TLS that the receiving client supports. Check **Client Side** separately. If the certificate and server name come from the node, supply the matching resources during provisioning. A shared template can affect every linked node. For a single exception edit only that node's override.
3. Save and reopen the template. An empty selection or disabled listener cannot provide a working connection. For the first VLESS example follow [node setup](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/install.md).

![Inbound template editor with server and client tabs](../media/guides/template-en.png)

<a id="topic-3"></a>

## Enroll and verify a node

Under **Nodes → Add node**, enter the display name for subscriptions and the server's IP, SSH port and installer login. Select the template. DNS and certificate inputs appear when the template needs them. Use a verified session and provide the initial password. Choose **Install node** and compare the fingerprint with a trusted console before confirming. Cancel if different. Follow **Status** through the access check. Closing the form does not cancel the job.

![Add node with SSH and template fields before selection](../media/guides/add-node-en.png)

Reopen the card. Check **Server**, **Inbounds** and **Clients**. A saved change can still be waiting for the agent. Wait for application before distributing a link. On failure check the last stage in [node diagnostics](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/troubleshooting.md).

<a id="topic-4"></a>

## Create a client and assign access

1. In **Clients → Add**, set a unique name that is hard to guess, an expiry date and a traffic quota.
2. Select the local inbounds or nodes the client can use. For a local setup, leave the node list empty.
3. To grant a group access to a node, open the node’s **Clients** tab. Add `LabBasic` under **Groups**, confirm and save. Use the same group name on the client card. Future members inherit this node too.
4. Enable and save the client. Reopen the card and check the assignments. Assigning the same node directly and through a group produces one entry. Removing the group leaves direct access in place.

![Client tiles with test quotas, group names and disabled access](../media/guides/clients-en.png)

While **Clients** is open, the panel checks usage and last activity every 10 seconds. The client chart combines local traffic with that client's usage on the nodes. Node traffic normally appears on the chart within a minute of the report. Earlier per-client node history cannot be reconstructed from a node's totals.

In **Settings → Interface**, **Traffic Sample Interval** controls local history (60 seconds by default). **Node Traffic Sample Interval** controls how many seconds of node traffic to group together (600 by default). Save and restart the panel after changing the intervals. These settings leave node polling and quota checks unchanged.

**Edit one client.** If the panel paused access after the quota ran out, change the note, group or node assignment without touching the access switch. The pause still ends on a reset if the term is valid. Switching off deliberately, even by switching on and back off before saving, keeps the client disabled across resets. After a conflicting edit reopen the card and check the new terms.

**Schedule a client.** In the client form and **Add Bulk**, **Delay Start** and **Auto Reset** share **Reset Days**. Enter a positive whole number. A new schedule starts at one day. Switching modes in the same draft keeps the interval. With **Delay Start** alone, the term starts at first traffic and the panel ignores any fixed expiry. With both options on, the interval determines the first traffic reset and the fixed expiry still applies. Reopen older schedules and correct any zero interval before saving.

Group names match exactly. In lists, the empty group uses **None**. The quotes in `"None"` distinguish an actual group with that name. In names with leading, repeated or trailing spaces, each `␠` inside the quotes marks a space. For example, `"Lab␠"` differs from `Lab`. Enter the original name in the form, including its spaces.

### Review the selection before a bulk edit

Open **Tools → Edit Bulk**. The editor takes a snapshot of the client list when it opens. The search box, filters and current page only change what you see.

| Scope | Affected clients |
| --- | --- |
| All | Everyone in that snapshot, including hidden clients and other pages |
| Groups | Members of the selected groups at that time |
| Clients | Only the selected IDs |

Leave activation off to preserve the current status when adding days or traffic. Enable it only if you intend to restore access and the new quota and expiry allow it. Changing assignments alone keeps the access state.

An update in another tab cannot add clients to the snapshot. If the list changes, reopen the editor and review the selection. If the save succeeds but the page fails to refresh, reload it before acting again. Check one client inside the selection and one outside it.

Before using **Delete**, make a backup and [revoke WARP registrations](warp.md#revoke) if needed. Deletion disables the subscription link. Previously downloaded keys may still work.

### Traffic resets and history

A reset in the card affects one client. **Reset All Traffic** and the global schedule cover every client at execution time, even hidden clients and accounts added after the bulk editor opened. The panel adds usage to lifetime totals, then zeroes the counters. Only a quota pause can end automatically while the term is valid. [Check the reason for suspension](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/administration.md#topic-7) before enabling a client.

**Saving zero days of traffic history deletes stored charts for all clients.** To keep the history, cancel the confirmation and enter a positive whole number of days in **Settings → Interface**.

<a id="topic-5"></a>

## Set IP policy

Choose **Clients → IP control**. Set a default, add a group rule and review **Advanced settings**. To limit a group to two addresses, set `LabBasic` to 2, leave the client's individual limit blank, and verify the source shown in the editor. An explicit zero overrides inheritance with unlimited access. The IP rule and the group assignment to a node have independent lifecycles.

![IP control dialog with default, group rules, advanced settings and journal](../media/guides/control-en.png)

Enable enforcement only after checking source addresses, activity and transition windows. A shared public address can cover several devices. During a transition the count may temporarily exceed the limit. Check the [IP policy](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/ip-control.md) and journal before changing the limit.

In the client editor, the information icon next to **Active IPs** means some assigned nodes have not reported. Hover over the count for details. The limit still applies to IPs seen on the other nodes and local connections. A dash means there is no reliable count.

<a id="topic-6"></a>

## Publish the subscription

Follow [Set up HTTPS](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/certificates.md) to issue a certificate or select an existing one. Check which service terminates TLS before changing the paths.

Under **Settings → Subscription** distinguish the bind address and port from the public **Subscription URI**. The screenshot shows an isolated local example. For a public service set the correct domain, default path, certificate, key and HTTPS URI. Review encoding, client info and remark disclosure. Save and restart as required. Verify the actual URL in the QR dialog using a private test client.

![Subscription listener, certificate paths, update time and public URI](../media/guides/subscription-en.png)

Choose the [subscription format](subscriptions.md) supported by the device. Change the **JSON Subscription** or **Clash Subscription** template separately. In the Clash **Constructor** check groups, DNS and ordered rules, apply the draft, then save Settings. Verify the generated output for the client again.

[Check the import page](import.md) on the target device. Refresh the subscription after a change and confirm the expected connections are present.

![Clash constructor showing Rules, Groups, DNS and Chains](../media/guides/constructor-en.png)

<a id="topic-7"></a>

## Optional WARP-AWG

Choose **Endpoints → Add AWG** for a client profile. Enter a unique tag. Review the endpoint, MTU, DNS, UDP and AWG options. Saving the profile alone does not register a device. Assigning it to a client can start external registration. Review the limit and the provider account first. See [WARP-AWG](warp.md) before assigning it and [Clash](clash-visual.md) before adding chains.

![AWG profile before assignment with DNS and transport options](../media/guides/awg-en.png)
