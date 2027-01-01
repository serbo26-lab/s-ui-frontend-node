# Backup compatibility

[English](backup-compatibility.md) | [Русский](backup-compatibility.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Moving to the fork](#moving-to-the-fork)
1. [Full backup and rollback](#full-backup-and-rollback)
1. [Exporting to original S-UI](#exporting-to-original-s-ui)
1. [WARP-AWG](#warp-awg)
<!-- /contents -->

## Moving to the fork

Back up the original panel and external TLS files. Test **Restore** with the original
SQLite backup in an isolated installation first. The restored settings determine the
login address and administrator account. Check client IDs, local assignments, counters,
subscriptions and TLS before switching traffic. Keep only one active panel for each
managed deployment. If a certificate is missing, check the reported address and repair
the TLS paths before exposing the service.

## Full backup and rollback

Use the full ZIP option in Backup to move the fork. The archive contains `panel.db`
and a versioned `manifest.json` with SHA-256 checksums. It includes `node-provision.key`
when the key is present. A standalone SQLite file does not carry this key. Keep a
private copy of the matching key and back up external files separately.

If a checksum or key fails validation, retain the current database and obtain a fresh
matching archive. For a rollback restore the previous program files, database, matching
node key and external files together. Recheck login and the applied state of each node.
See [backend recovery limits](https://github.com/serbo26-lab/s-ui-node/blob/main/docs/backup-compatibility.md).

## Exporting to original S-UI

Backup includes a separate **Export for S-UI** action. It requests a compatibility report
from the backend and downloads an original **S-UI 1.7.2** SQLite backup only after review.
Extension data are listed as omitted; unsupported configuration blocks export. Referenced
certificate/key files require separate transfer.

The original SQLite/full ZIP backup and Restore actions remain unchanged. Restore replaces
the database and can change the panel's access address. A node-only client remains a client
without local inbound assignments in original S-UI. Node management and IP control do not
transfer to the original panel.

The export component and its six language files live under `src/features/backup`. Existing
panel terminology is reused through linked translations. The backend owns projection,
validation and snapshot consistency; the frontend does not rewrite configuration,
credentials or subscriptions.

Before exporting, review the client IDs that will lose node assignments and have no enabled local inbound. The report lists up to 100 IDs and counts any additional affected clients. An assignment can be lost even if the client is currently disabled. External links can still exist. Review the report again if the affected set changes.

## WARP-AWG

Normal fork backups include [WARP-AWG](warp.md) profiles, assignments, chains and sensitive device credentials. Export for original S-UI omits these tables. Excluding clients also excludes their WARP assignments and credentials.
