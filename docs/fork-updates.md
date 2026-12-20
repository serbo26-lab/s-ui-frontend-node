# Fork updates

[English](fork-updates.md) | [Русский](fork-updates.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

The release source is
[serbo26-lab/s-ui-node](https://github.com/serbo26-lab/s-ui-node/releases). The update
dialog displays this repository. Upstream S-UI releases are not updates for this fork.

The backend checks GitHub's latest published release, compares its numeric version with the
installed version, and reports the installation method through `api/checkUpdate`. The
frontend accepts update notifications and release-note links only for this fork. A failed
check or an empty release list does not offer an upstream fallback.

For a supported systemd installation, Update now requests the backend upgrade. The backend
downloads the fork archive, verifies its published checksum, stages the replacement and
restarts the panel. Docker and manual installations retain their corresponding update
instructions. The frontend repository is packaged with the backend; it is not updated
independently in a running panel.

The native web update requires the supported systemd installation and a published
checksum manifest. A missing or mismatched digest stops the update. If startup or
migration fails, inspect the service log and verify that the previous panel, database
and access settings are back before retrying. Keep the installation snapshot private.
For manual recovery see [backup and rollback](backup-compatibility.md) and the
[backend update procedure](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/fork-updates.md).

Until a compatible release is published in the fork, development builds do not constitute an
available release. Release names and versions are decided separately. Updating the panel
does not automatically update remote agents; agent updates remain an explicit administrator
action.

The fork UI uses the S-UI Nodes wordmark and has no donation shortcut. Original project and
author credits remain in both README languages and the license.
