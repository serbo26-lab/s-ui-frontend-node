# Fork updates

[English](fork-updates.md) | [Русский](fork-updates.ru.md)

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

Until a compatible release is published in the fork, development builds do not constitute an
available release. Release names and versions are decided separately. Updating the panel
does not automatically update remote agents; agent updates remain an explicit administrator
action.

The fork UI uses the S-UI Nodes wordmark and has no donation shortcut. Original project and
author credits remain in both README languages and the license.
