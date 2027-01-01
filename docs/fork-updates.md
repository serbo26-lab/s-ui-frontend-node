# Update the panel and web interface

[English](fork-updates.md) | [Русский](fork-updates.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

The panel binary includes the web interface. To update both, install a new panel package. You can [build the frontend separately](../CONTRIBUTING.md) for development.

## Check for a release

The panel checks [releases of this fork](https://github.com/serbo26-lab/s-ui-node/releases). The dialog uses `api/checkUpdate` to compare the latest published version with the installed version and identify the installation method. If the check fails or the fork has no stable release, the dialog offers no update. Preview builds and upstream S-UI releases are outside this channel.

## Install the update

1. Save a [full backup](backup-compatibility.md) and the previous package.
2. On a supported systemd installation, choose **Update now**. The panel downloads the archive, checks the published checksums and restarts. A missing manifest or checksum mismatch stops the update. For manual installations and Docker, follow the instructions for that installation method.
3. Reload the page, sign in and check the installed version and a test subscription. [Update node agents](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/nodes-maintenance.md) separately when needed.

If startup or migration fails, inspect the service log. Before retrying, verify that the previous binary, database and access settings are back in place. See [recovery steps](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/operations.md#topic-4) and [version changes](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/fork-updates.md).
