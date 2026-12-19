# Changelog

All notable changes to The Medicine Drawer. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

## [1.1.1] - 2026-12-19

### Changed

- Split the interface into `index.html`, `styles.css` and `app.js`, and rewrote the
  script with descriptive names and labelled sections. Behaviour is unchanged.
- Tightened the Content Security Policy: no inline scripts or styles are allowed.
- Screen readers now hear "paused" as part of a paused drawer's name.

### Added

- Playwright test suite covering the cabinet, filters, drafts, numbered steps, Undo and
  accessibility (axe-core, WCAG 2.2 AA, light and dark).
- ESLint, Prettier and EditorConfig, with `npm run check` to run everything.
- GitHub Actions workflow that lints and tests every push.
- MIT licence, this changelog, an accessibility statement and README screenshots.

## [1.1.0] - 2026-12

### Changed

- Redesigned around a single dominant element per view, with fewer containers.
- Set in Inter, bundled with the app so it works offline.

### Added

- Accessibility pass to WCAG 2.2 AA:
  - skip link and visible focus everywhere
  - entries open in a native modal dialog that keeps and returns focus
  - labelled filter groups and form fieldsets, plus an inline error for a missing name
  - contrast of at least 5.6:1 for text and 3.5:1 for controls
  - paused entries say so in text

### Fixed

- Undo couldn't be clicked while an entry was open.
- After Undo, an open entry didn't refresh.

## [1.0.4] - 2026-12

### Added

- The Method box numbers steps as you type, and renumbers when steps are added, removed
  or joined. Steps are stored without numbers.

## [1.0.3] - 2026-12

### Added

- Drafts. Everything typed in the form is saved straight away and is offered back from a
  Drafts row, including after the app is quit midway.

## 1.0.0 – 1.0.2 - 2026-12

### Added

- First releases: a cabinet of drawers for remedies, recipes and practices, with filters
  for kind, what it helps with, season and ingredients; a pantry; dated notes; and backups.
- A searchable, multi-select, alphabetical ingredient filter.

### Changed

- Choosing a kind shows only that kind's drawers.

### Fixed

- Text fields under the window's title bar couldn't be clicked.

[1.1.1]: https://github.com/ruhisakrikar/medicine-drawer/releases/tag/v1.1.1
