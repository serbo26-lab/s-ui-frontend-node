# Import a subscription in a client app

[English](import.md) | [Русский](import.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

Keep the link and QR code private. Anyone who can read them may be able to download the same credentials. If you have a setup page, open it in a browser on the device where you want to use the subscription.

## Clash Mi and Happ

1. If the app opens automatically, confirm the import. Otherwise use the download link for your platform, install the app, return to the page and press **Open**.
2. If the browser blocks the launch, use **Copy link** and paste the address in the app’s subscription import dialog. On another device, choose **Show QR code** when available and scan it with the app. The code contains the same subscription address.
3. Check that the profile has connections. Refresh it once and test a connection.

**Clash Mi** receives routing rules with the profile. **Happ** can offer a separate set of rules on the setup page. After importing the subscription, return to that page and choose **Add and activate rules**. This replaces a routing profile with the same name. To pick up changed rules, install them again and reconnect.

## Shadowrocket

1. Choose **Add subscription** and check the server list in Shadowrocket.
2. Return to the page and confirm **I checked the server list**. If a configuration is published, use **Add configuration** or its own QR code. Check the active configuration before replacing it.
3. Select the new file in **Config** and set **Global Routing** to **Config**. Refresh the server list and the configuration separately. If no rules are published, you can still use the server list.

## Which link to share

In the client card, choose the app’s setup page to offer installation or the direct subscription URL for an app that is already installed. Use [subscription settings](subscriptions.md#quick-subscription-import) to manage the available pages.

| App | Setup page | Direct subscription |
| --- | --- | --- |
| Clash Mi | `?format=import-clash` | `?format=clash` |
| Happ | `?format=import-happ` | `?format=happ` |
| Shadowrocket | `?format=import-shadowrocket` | `?format=shadowrocket` |

Happ rules are available as `?format=happ-routing` when published with Happ quick import. For [Shadowrocket](shadowrocket.md), use the configuration link issued by the panel. Disabling a setup page leaves the direct subscription available if its format is still enabled.
