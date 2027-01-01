# Concurrent changes and recovery

[English](editing.md) | [Русский](editing.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Save a draft](#save-a-draft)
1. [Change panel settings](#change-panel-settings)
1. [Add clients and import outbounds in bulk](#add-clients-and-import-outbounds-in-bulk)
1. [Check references before removing an object](#check-references-before-removing-an-object)
1. [Apply routing and DNS changes](#apply-routing-and-dns-changes)
1. [Clone an inbound or create an OpenVPN server](#clone-an-inbound-or-create-an-openvpn-server)
<!-- /contents -->

A change in another tab or through APIV2 can invalidate a client form. The panel
rejects the stale edit or deletion, refreshes the list and keeps an open draft
available to copy. Reopen the client, check the current access and quota, then
reapply only the intended changes. A conflict in a bulk operation cancels the
entire batch. Reopen the bulk form to review its targets. Traffic and last
online updates alone do not invalidate a draft.

## Save a draft

Basics, Rules, DNS and TLS certificate providers each edit a local copy of the
base configuration. A background refresh cannot replace the draft or silently
save it from another screen. If the stored configuration changes, copy any
fields you need before choosing **Discard draft and reload**. Leaving a screen
discards its unsaved draft. Reload browser tabs after updating the panel so
the client forms and backend use the same revision checks.

In Rules and DNS, use **Save** below the configuration fields. The options menu
in DNS lets you add a query timeout or enable optimistic caching. To use
optimistic caching, leave both the cache and record expiry enabled.

In forms with a **JSON** button, saving the JSON updates the open form. Check
the result and save the form to apply it. The editor keeps the record ID and
revision. Change the protocol in the form where the type is locked.

On the TLS page, a configuration conflict cancels a pending provider deletion.
You can still copy unsaved values from the provider editor. Discarding the
draft closes the editor. Select the provider again before editing, duplicating
or deleting it. If a TLS profile starts using the provider, the panel cancels
the pending deletion, even when the provider list stays the same.

## Change panel settings

Settings sends only the fields you change. With a panel that supports
`settingsBase`, two administrators can save different fields independently.
A concurrent change to any submitted field blocks the whole save and keeps
your draft open. Copy the values you need before choosing **Discard draft
and reload**. Older panels accept changes without checking field revisions.
Upgrade both components and reload any open tabs to enable this protection.
Behind a reverse proxy, set the public Panel URI before changing the listener
so the browser can find the panel after a restart.

## Add clients and import outbounds in bulk

Bulk client creation accepts 1 to 100 clients per request. Closing a form while
a request is in progress leaves the submitted operation running. Check the
list before trying again.

For bulk outbound imports, keep the dialog open until the results arrive.
Closing it stops the remaining submissions. **Add URLTest** requires a
matching panel version. The group is only submitted after each member has
been confirmed. A matching tag already on the panel cannot substitute for
a failed import. Resolve tag conflicts, then save again in the same dialog
to retry unsuccessful rows. If a response was lost, check the panel first.
A saved row without confirmation or an edited member requires manual review.
Reimport with unused tags or create the group manually after checking each
member.

## Check references before removing an object

If an inbound cannot be loaded, choose **Retry** in the editor or close it
and refresh the list. Saving, cloning and toggling require a successful read
of the selected inbound. If the panel replaces a list of inbounds, outbounds,
endpoints, services or TLS profiles, it clears the pending delete confirmation.
Review the updated list and select the item again.

For inbounds, outbounds, endpoints and services the panel checks the selected
ID and tag together on deletion. If the item disappeared or another item
took its tag, the panel cancels the deletion and requests the current list.
Changes that keep both the ID and tag do not trigger this check. Update the
backend and frontend together and reload open tabs. Older backends reject
`deleteIfCurrent`, and the updated UI never retries by tag alone. TLS
profiles still use their ID.

Traffic charts and live sessions show the latest request for the open
window. Closing a client's connections clears the list even when an older
refresh is still in flight. If a log request fails, use **Refresh** to retry.
Wait for key generation or link conversion to finish before editing those
fields. Closing the form discards the pending result.

## Apply routing and DNS changes

Since version 1.7.0, route rules, DNS rules and DNS servers are separate records.
Saving a row, moving it with the arrows or dragging it writes immediately.
A confirmation follows an unchanged row when the order changes. If its
contents change, review the new row before deleting it. A rule name labels
the entry in the panel only. A stale save or reorder is refused. Reopen
the updated row before retrying.

In 1.7.1 the switch in each row turns the rule on or off immediately.
A disabled rule keeps its position in the table. The panel omits it from the
sing-box configuration and retains its references to other objects.

Changes to rule sets also take effect immediately. Importing rules sends
the associated rule sets and the optional final outbound in the same update.
Check **Replace** carefully before confirming. Other base settings stay in
your local draft until you press **Save** on the page. A conflict leaves
the draft available for review. Reload old tabs after updating both the
panel and the interface.

## Clone an inbound or create an OpenVPN server

Cloned inbounds start disabled. Check each published port, assign clients,
then enable the new inbound. When importing WireGuard or OpenVPN endpoints,
review skipped directives and check file paths on the intended host.
Use the separate AWG profile editor for AWG options. Import only trusted files.
Treat exported OpenVPN credentials
and QR codes as private. Keep a backup before clearing the changes log.
In Settings you can disable logging or specify the number of days to retain.
Zero days disables automatic expiry.

For a new OpenVPN server choose an unused subnet on the target host.
Check its routes and existing tunnel ranges before entering the server's
address and CIDR prefix. The form cannot inspect the host. Enter at least
one address and at most one per IP family. For TLS the IPv4 pool must use
/16 through /29, with a host address inside the subnet. The network and
broadcast addresses are reserved. A warning indicates an IPv6 pool without
a spare client address. The same checks apply before importing server JSON.
Static-key mode uses local prefixes without a TLS client pool.

Check the result in the [interface guide](interface.md). For an uncertain outcome use [troubleshooting](troubleshooting.md).
