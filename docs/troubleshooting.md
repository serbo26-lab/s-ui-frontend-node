# Browser troubleshooting

[English](troubleshooting.md) | [Русский](troubleshooting.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Open the interface](#open-the-interface)
1. [Save or repeat an action](#save-or-repeat-an-action)
1. [Confirm delivery](#confirm-delivery)
<!-- /contents -->

Use a private session on the verified panel origin. Record time, page, action, software versions and whether the problem affects a second browser. Before reloading, copy only the draft fields needed for comparison to protected storage. Raw browser archives can include credentials, cookies and subscription contents.

## Open the interface

| Symptom | Check | Correct and verify | Stop when |
| --- | --- | --- | --- |
| Empty page or missing controls after update | Check the loaded base path and HTTP status of the HTML and assets. Stale cached files and a mismatched build can produce different screens. | With drafts safe, reopen in a fresh session. Verify the [pinned build](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/install.md), base path and proxy mapping. Confirm the expected controls after login. | Assets point to an unknown origin. |
| **Incorrect username or password.** or lock message | Confirm account, host, keyboard layout and the indicated wait. | Wait before a single retry. Ask the administrator to check the login source. Verify **Admins → Last login**. | Unexpected repeated failures or certificate warning. |
| Sign-in returns to login | Review cookie policy, HTTPS origin, reverse proxy, session age and server restart. | Restore the correct scheme and host, allow first-party cookies and sign in again. Open a second page. | Cookies would have to be exposed or security checks disabled. |
| Home appears empty | Open **Tiles** and review the current browser selection. Distinguish an empty selection from failed data reads. | Enable CPU and Sing-Box information and wait for an update. Check **Logs** if the core is down. | The service is restarting. Use [server diagnostics](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/troubleshooting.md). |

## Save or repeat an action

1. **Configuration changed elsewhere. Copy the draft fields you need before reloading.** Another tab or writer changed the object. Preserve the intended differences, choose **Discard draft and reload**, compare current values and submit only still-needed changes. Confirm by reopening. Stop on a changed identity or unclear scope.
2. **Saved. If the view is out of date, refresh it. No need to save again.** The write succeeded. Use **Refresh data** and compare the record. If the response itself was lost, check the list, job status and change log before any repeat. Never recreate, delete, register or reset merely to refresh. See [concurrent changes](editing.md).
3. **Clash edits disappear.** Check that the selected row was confirmed, the constructor draft applied and Settings saved. Reopen, inspect the [visual editor](clash-visual.md) and validate a newly fetched YAML output. Stop if a template contains constructs the editor cannot safely preserve.
4. **WARP retry changed.** Another tab or worker may have changed a slot. Refresh the client and compare slot numbers, uncertainty and revisions. Use [WARP recovery](warp.md) before approving anything. If a provider response is missing, a repeat can create another device.

## Confirm delivery

An assignment can be visible before delivery to an agent. Compare the client's effective nodes, group rules, expiry, usage and the node's applied state. Refresh the [subscription](subscriptions.md) in a supported explicit format. Verify the new entry privately. If access belongs to another client or the node reports an identity mismatch, stop sharing and involve the administrator. Return to the [first session](interface.md) for a controlled check.
