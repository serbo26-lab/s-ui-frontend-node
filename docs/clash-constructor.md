# Clash constructor

Settings → Clash keeps the existing fields, generation switches and YAML Editor.
Constructor opens a separate draft. Close discards the draft; Apply copies it
back to the settings form. Save in Settings persists it through the existing API.
The constructor adds no settings keys and performs no automatic migration.

Routing rules open first as a compact ordered table with search, editing,
selection and import. Proxy groups are the second main tab. Client parameters,
DNS, rule providers, additional YAML proxies and other settings are available
from Client configuration; validation has its own toolbar action. Rule tools
contain presets and sub-rule list management. These are one document and one
draft, without separate basic/advanced copies.

Forms label selection methods, source types and rule matchers in the panel's
six languages. Untranslated technical fields keep their YAML names without
repeating the name in parentheses. Field suggestions
follow the current entity. Group member suggestions exclude known self/cyclic
references; provider selections list providers, not groups. Existing fields,
unknown names and raw YAML remain editable without silent deletion.

Groups use one creation/edit form with a name, selection method and membership.
New groups include all generated subscription and additional YAML proxies instead
of defaulting to DIRECT. Explicit members can also reference other groups;
providers are selected separately. Member order remains editable. Automatic
selection methods expose their check URL and interval in seconds; changing the
method fills only missing check settings. The name filter is next to the
subscription source; exclusions and other fields are under additional settings.
Existing values, comments and unknown fields are retained;
unsupported group types keep the generic editor. Choose the saved group as a
rule target to route traffic through it.

Groups belong to the shared subscription template. Creation needs no client
selection or connection lookup: subscription proxies are included when S-UI
generates each client's configuration. Groups and routing actions have separate
pickers; named additional proxies appear when present in the template. An ordered
list controls the explicit options without regrouping or losing unknown references.
The separate subscription preview remains available for inspecting one client.

Protocol exclusions contain network adapter types only. Service and group adapter
exclusions have a separate control over the same YAML field. Editing either keeps
the other category, ordering and existing spelling. Additional proxies likewise
separate network protocols from service outbounds. GLOBAL is a group, not a
connection or routing action; implicit GLOBAL cannot be a configured group member.

Filters support literal name text or a regular expression. Positive filter applies
to automatic/provider sources, while exclusion filters apply to the expanded
members. Explicit additions and their ordering are retained.

Behavior settings include the initial selection for manual groups, the proxy
used when a group is empty, client visibility, UDP and an icon. Check settings
include interval and timeout with units, expected HTTP status, failure count,
background checking and latency tolerance. These controls do not insert default
values when opened. Initial selections participate in reference updates when
a group or proxy is renamed. Unknown or differently typed extensions retain
the generic editor under Other fields. The initial selection follows the
catalog revision's separate `SelectorOption`. Load-balance also supports
`hash-key: in-user`, except with round-robin. Neither adds a server API.

Save in a rule or nested settings form updates the constructor draft. Apply to
settings copies that draft to the parent form; the existing Settings Save is
still the only operation that persists it.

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

Subscription settings opens a separate dialog for application parameters, DNS,
rule providers, additional proxies and advanced fields. These values belong to
the Clash/Mihomo subscription, not the panel or node server configuration. Its
changes remain in the same constructor draft. Subscription preview selects an
enabled client and generates its complete subscription from that draft. Actual
group membership remains there; approximate sample-name and dependency panels
have been removed from the group list.

Select all rules and Select matching rules display the affected count. Paste
rule list accepts complete rule lines, previews the number to add after exact
deduplication and inserts before MATCH without replacing existing rules. A full
YAML template still uses Edit YAML. More actions contains common-rule insertion
and nested rule lists.

Overlap diagnostics are warnings, not proofs that a rule can never run. Mihomo
can continue after PASS (including known PASS-only groups) or an unsupported UDP
target. Runtime group choices, external rule-set contents, application overrides
and other client cores are not executed by the static checker.

Optional local geodata lookup uses administrator-installed files on the backend;
see its `docs/clash-preview.md`. No downloads or DNS requests are performed by
that lookup. Other profiles and unavailable data require manual metadata and
are reported as unknown. NODES and the shared themes use the same component;
labels and diagnostic templates support all six panel languages.

The field review corrects Trojan transports to TCP/WS/gRPC and includes VMess
MKCP/KCP/Mekya. Optional sniffing override-destination is boolean; url-test
tolerance is uint16 milliseconds. Numeric inputs respect integer width and visual
precision, and list/dictionary controls retain decoder element types. Removed or
nonpublic fields are not suggested; existing YAML is preserved by the generic/raw
editors. The catalog is source-based, not a guarantee of application/platform or
server connectivity compatibility. These changes do not replace sing-box on the
panel or nodes.
