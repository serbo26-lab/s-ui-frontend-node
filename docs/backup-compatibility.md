# Backup compatibility

[English](backup-compatibility.md) | [Русский](backup-compatibility.ru.md)

Backup includes a separate **Export for S-UI** action. It requests a compatibility report
from the backend and downloads an original **S-UI 1.6.10** SQLite backup only after review.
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

## WARP-AWG

Normal fork backups include [WARP-AWG](warp.md) profiles, assignments, chains and sensitive device credentials. Export for original S-UI omits these tables. Excluding clients also excludes their WARP assignments and credentials.
