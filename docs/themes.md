# Themes

[English](themes.md) | [Русский](themes.ru.md)

<!-- navigation -->
[Overview](../README.md) · [All guides](index.md)
<!-- /navigation -->

<!-- contents -->
**Contents**

1. [Integration boundaries](#integration-boundaries)
1. [Palette and summaries](#palette-and-summaries)
1. [Changes and verification](#changes-and-verification)
<!-- /contents -->

NODES is an optional frontend theme. Light, Dark and System keep the shared S-UI layout.
Selecting a theme does not change backend settings or API payloads. Fresh browser profiles
use NODES by default. A saved Light, Dark, System or NODES preference takes priority;
installing or updating the panel does not overwrite that choice.

In NODES, the client toolbar offers Tiles and Rows. Tiles remain the default; the choice is
saved in browser storage under `sui.nodes.clients.view.v1`. Both layouts use the same table,
filters, sorting, pagination and client actions. Rows use the standard column headers with
the NODES palette. The shared themes retain their standard client table and do not show this
theme-specific control.

## Integration boundaries

- `src/composables/useThemeSwitcher.ts` selects the Vuetify theme.
- `src/plugins/vuetify.ts` registers its palette. `src/App.vue` adds
  `data-sui-nodes` to the document only while NODES is active.
- `src/themes/nodes/` owns the palette, translations, presentation components
  and CSS. Every theme selector is scoped by `html[data-sui-nodes]`, including
  dialogs and menus teleported outside their page.
- Shared views retain their models, validation and save handlers. Semantic
  classes and conditional presentation wrappers supply the theme layout.
  `PresentationGroup` leaves children unwrapped in the shared layout;
  `PolicyWorkspace` preserves its configuration/library/rules order there.
- `src/layouts/default/navigation.ts` supplies the same routes to the drawer,
  full NODES navigation and compact dock.
- `src/components/PanelBrand.vue` reuses the original S/box SVG with the Nodes
  wordmark. Classic retains its original symbol colors; NODES colors the mark
  and wordmark with the selected palette. The shared drawer, login, dashboard
  and NODES header use this component.

## Palette and summaries

The six palette colors are stored in the browser under `sui.nodes.palette.v1`. Invalid or
inaccessible stored data falls back to defaults. Changes preview while the editor is open;
Close restores saved colors. A failed save leaves the editor open. State colors and chart
series are derived for the selected background and surface, independently of backend data.

Rule facts and condition summaries are read-only. They must preserve omitted sing-box
defaults and display configured DNS response records without rewriting the underlying rule.
Theme labels live in `messages.ts` for all six panel languages; existing panel labels use
the original translation keys.

## Changes and verification

Use a semantic class when layout depends on a field's meaning. Avoid selectors that infer
that meaning from its current position. Keep new palette, summary and presentation logic in
the theme directory instead of copying a shared form.

The frontend CI checks types, lint, tests and the production build. The theme tests cover
palette validation and contrast, read-only rule facts, cross-file CSS variables and chart
readings during palette/theme changes. Rendered checks must also cover the shared themes,
narrow and wide viewports, Persian RTL, nested dialogs, keyboard focus and unsaved form
values.
