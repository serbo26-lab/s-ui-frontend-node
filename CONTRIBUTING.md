# Contributing to s-ui-frontend-node

This guide covers the independent frontend fork and its matching
[backend](https://github.com/serbo26-lab/s-ui-node). Submit changes to
[serbo26-lab/s-ui-frontend-node](https://github.com/serbo26-lab/s-ui-frontend-node).
Keep feature changes separate from synchronization with the original project.

## Table of Contents

- [Code of Conduct](#code-of-conduct)
- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Code Style](#code-style)
- [Submitting Changes](#submitting-changes)
- [Reporting Issues](#reporting-issues)

## Code of Conduct

Please be respectful and constructive. This project is for personal learning and communication; do not use it for illegal purposes or in production without proper evaluation.

## Getting Started

1. **Fork** the repository on GitHub.
2. **Clone** your fork locally:
   ```bash
   git clone https://github.com/serbo26-lab/s-ui-frontend-node.git
   cd s-ui-frontend-node
   ```
3. Add the upstream remote (optional, for syncing):
   ```bash
   git remote add upstream https://github.com/alireza0/s-ui-frontend.git
   ```

## Development Setup

### Prerequisites

- Node.js 26, matching the CI workflow.
- npm and the committed package-lock.json for reproducible dependencies.

### Install dependencies

```bash
npm ci --ignore-scripts
```

### Run development server

```bash
npm run dev
# or: yarn dev | pnpm dev | bun run dev
```

The app will be available at the URL shown in the terminal (e.g. `http://localhost:5173`).

### Build and lint

```bash
# Type-check and build
npm run build

# Lint and auto-fix
npm run lint
```

Make sure `npm run build` and `npm run lint` pass before submitting a pull request.

## Project Structure

- `src/` – Application source
  - `features/` – Nodes, IP control, backup export and the Clash/Mihomo editor
  - `themes/nodes/` – NODES palette, presentation and translations
  - `components/` – Reusable Vue components (including `protocols/`, `tiles/`, `tls/`, `transports/`)
  - `layouts/` – Layouts (`default/`) and modals (`modals/`)
  - `views/` – Page-level views
  - `locales/` – i18n translations (en, fa, ru, vi, zhcn, zhtw)
  - `plugins/` – Vue plugins and utilities
  - `router/` – Vue Router configuration
  - `store/` – Pinia store and modules
  - `types/` – TypeScript type definitions
  - `styles/` – Global styles (e.g. SCSS)

## Code Style

- **EditorConfig:** The project uses [EditorConfig](https://editorconfig.org). Use 2 spaces for indentation, trim trailing whitespace, and insert a final newline (see `.editorconfig`).
- **ESLint:** We use ESLint with Vue 3 and TypeScript. Run `npm run lint` to check and fix.
- **Vue:** Follow Vue 3 Composition API or Options API consistently within a file. Use TypeScript where it improves clarity.
- **Naming:** Use clear, descriptive names for components, variables, and functions.

## Submitting Changes

1. Create a **branch** from `main` (or the current default branch):
   ```bash
   git checkout -b feature/your-feature-name
   # or: fix/your-bug-description
   ```
2. Make your changes. Keep commits focused and messages clear (e.g. `feat: add X`, `fix: resolve Y`).
3. Run the CI checks:
   ```bash
   npm run lint -- --max-warnings=0
   npm run typecheck
   npm test
   npm run build
   ```
4. **Push** to your fork and open a **Pull Request** against `main` in `serbo26-lab/s-ui-frontend-node`.
5. Describe what you changed and why. Reference any related issues.

## Reporting Issues

- **Bugs:** Use the [Bug report](.github/ISSUE_TEMPLATE/bug_report.md) template. Include steps to reproduce, expected vs actual behavior, and environment (OS, browser, version).
- **Features:** Use the [Feature request](.github/ISSUE_TEMPLATE/feature_request.md) template.
- **Questions:** Use the [Question](.github/ISSUE_TEMPLATE/question-template.md) template.

Search existing issues first to avoid duplicates.

---

Thank you for contributing.
