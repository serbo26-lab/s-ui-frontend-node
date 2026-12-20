# Contributing to s-ui-frontend-node

[English](CONTRIBUTING.md) | [Русский](CONTRIBUTING.ru.md)

<!-- navigation -->
[Overview](README.md) · [All guides](docs/index.md)
<!-- /navigation -->

Submit interface changes to
[s-ui-frontend-node](https://github.com/serbo26-lab/s-ui-frontend-node) and coordinate API
changes with its [backend](https://github.com/serbo26-lab/s-ui-node). Keep feature work
separate from synchronization with the original project.

## Development environment

Use Node.js 26 and the committed npm lockfile, matching CI:

```sh
git clone https://github.com/serbo26-lab/s-ui-frontend-node.git
cd s-ui-frontend-node
npm ci --ignore-scripts
npm run dev
```

Use the matching backend and a separate test profile. The development server's address is
printed in the terminal. Do not use production credentials or nodes in development fixtures.

## Project structure

- `src/features/`: Nodes, IP control, backup export and the Clash/Mihomo editor.
- `src/features/warp/` contains client WARP-AWG profiles and registration dialogs.
- `src/themes/nodes/`: NODES palette, presentation and translations.
- `src/components/`, `src/layouts/`, `src/views/`: shared components, layouts,
  dialogs and pages.
- `src/locales/`: the original six panel languages.
- `src/plugins/`, `src/router/`, `src/store/`, `src/types/`: application services,
  navigation, state and types.

## Code and documentation

Follow Vue 3, TypeScript, EditorConfig and the repository's ESLint configuration. Use
existing panel labels and components. Keep feature code and feature translations in their
own directories, with small shared integration points. Preserve shared themes, unsaved
values, keyboard behavior and Persian RTL.

English Markdown pages use `name.md`; Russian translations use `name.ru.md`. Keep both
complete, put a language selector after each title, and route document links to the reader's
selected language. Preserve commands and technical names. Never commit real credentials,
databases, subscription URLs, server addresses, private domains or client configurations.

## Verification

The frontend CI runs:

```sh
npm run lint -- --max-warnings=0
npm run typecheck
npm test
npm run build
```

The build writes `dist/`. JavaScript and CSS filenames depend on their content.
To compare two local Linux builds, use the same commit, clean dependencies and
identical Node.js and npm versions. In the frontend directory, run the following
after the first build. CI adds `SOURCE.json` separately to record its source pair.

```sh
manifest=$(mktemp)
find dist -type f -print0 | sort -z | xargs -0 sha256sum > "$manifest"
npm run build
find dist -type f -print0 | sort -z | xargs -0 sha256sum | diff -u "$manifest" -
```

Lint does not fix files automatically; use `npm run lint:fix` when needed. Check the
affected UI with the matching backend. Include shared and NODES themes, narrow and wide
layouts, all six languages, nested dialogs and unsaved form state. Static constructor checks
do not replace execution in a client core.

## Pull requests and issues

Create a focused branch from `main` and submit it to this fork's `main`. Keep the title and
description brief and factual, coordinate backend dependencies and address review comments
in the same branch. Do not submit fork-specific changes to the original repository
automatically.

Use [bug reports](.github/ISSUE_TEMPLATE/bug_report.md), [feature
requests](.github/ISSUE_TEMPLATE/feature_request.md) and
[questions](.github/ISSUE_TEMPLATE/question-template.md). Include the frontend and backend
versions and remove access information from logs and screenshots. See the backend's
[security policy](https://github.com/serbo26-lab/s-ui-node/blob/main/SECURITY.md) for
vulnerability reports.
