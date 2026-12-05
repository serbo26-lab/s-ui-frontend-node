# Clash constructor

Settings → Clash keeps the existing fields, generation switches and YAML Editor.
Constructor opens a separate draft. Close discards the draft; Apply copies it
back to the settings form. Save in Settings persists it through the existing API.
The constructor adds no settings keys and performs no automatic migration.

The module is in `src/features/clash/`. It edits the existing `subClashExt` YAML
and three generation flags. Its general, group, rule, provider, DNS, proxy and
advanced forms share the same document. Ordered rules, comments, unknown keys
and untouched anchors remain in the YAML. Bulk edits form one undo step.
Known references are updated when names change, including composite DNS
rule-set references; opaque extensions remain the administrator's responsibility.

The standard Editor is independent of visual parsing. Invalid or unsupported
visual input remains available there. Recursive aliases, inherited merge values,
unsafe integer precision and oversized visual documents cannot be modified
through unsafe visual paths. These restrictions do not rewrite stored YAML.

Validation and simulation are advisory. Unknown providers, unavailable packet
metadata, unsupported matchers and client overrides can prevent a definite
answer. The field catalog follows Mihomo source at
`0455d0d28c4526937380505153e65a843d8612e8`; client applications and versions may
support different options. A catalog entry does not add a protocol to the panel
or its node core. Raw YAML remains available for additional options.

Generated preview requires the matching backend. It uses the enabled client's
ordinary subscription sources and draft flags, without saving settings. Existing
external subscription links belonging to that client may be fetched through
the standard generator. URLs and provider paths merely contained in the draft
YAML are not fetched. Closing or changing the draft clears the displayed preview.
Generated YAML can contain client credentials; it stays inside the authenticated
dialog and is copied only by the explicit copy action.

Optional local geodata lookup uses administrator-installed files on the backend;
see its `docs/clash-preview.md`. No downloads or DNS requests are performed by
that lookup. Other profiles and unavailable data require manual metadata and
are reported as unknown. NODES and the shared themes use the same component;
labels and diagnostic templates support all six panel languages.
